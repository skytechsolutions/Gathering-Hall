ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS actor_name TEXT;

UPDATE public.activity_logs AS activity
SET actor_name = app_user.full_name
FROM public.users AS app_user
WHERE activity.user_id = app_user.id
  AND activity.actor_name IS NULL;

UPDATE public.activity_logs AS activity
SET details = COALESCE(activity.details, '{}'::JSONB) || jsonb_build_object('bookingNumber', booking.booking_number)
FROM public.bookings AS booking
WHERE activity.booking_id = booking.id
  AND NOT (COALESCE(activity.details, '{}'::JSONB) ? 'bookingNumber');

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
  ON public.activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_created_at
  ON public.activity_logs (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_activity_actor_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    SELECT full_name INTO NEW.actor_name
    FROM public.users
    WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_activity_logs_actor_name
BEFORE INSERT ON public.activity_logs
FOR EACH ROW EXECUTE FUNCTION public.set_activity_actor_name();

CREATE OR REPLACE FUNCTION public.prevent_activity_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
    AND (
      NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.booking_id IS DISTINCT FROM OLD.booking_id
    )
    AND (NEW.user_id IS NULL OR NEW.booking_id IS NULL)
    AND (to_jsonb(NEW) - 'user_id' - 'booking_id') = (to_jsonb(OLD) - 'user_id' - 'booking_id') THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Activity log records are immutable.';
END;
$$;

CREATE TRIGGER trg_activity_logs_immutable
BEFORE UPDATE OR DELETE ON public.activity_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_activity_log_mutation();

REVOKE UPDATE, DELETE ON public.activity_logs FROM anon, authenticated;
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;

DROP POLICY IF EXISTS "activity_logs_select_admin_only" ON public.activity_logs;
CREATE POLICY "activity_logs_select_admin_or_booking_history"
ON public.activity_logs FOR SELECT
USING (
  public.is_admin()
  OR (public.is_app_user() AND booking_id IS NOT NULL AND action LIKE 'BOOKING_%')
);

CREATE OR REPLACE FUNCTION public.log_booking_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_id UUID := public.current_app_user_id();
  event_action TEXT;
  previous_values JSONB;
  updated_values JSONB;
  snapshot JSONB;
BEGIN
  IF TG_OP = 'DELETE' THEN
    event_action := 'BOOKING_DELETED';
    snapshot := jsonb_build_object(
      'bookingNumber', OLD.booking_number,
      'previous', jsonb_build_object(
        'customer', (SELECT full_name FROM public.customers WHERE id = OLD.customer_id),
        'bookingDate', OLD.booking_date,
        'holdExpiresAt', OLD.hold_expires_at,
        'shift', OLD.shift,
        'eventType', OLD.event_type,
        'status', OLD.status,
        'guestCount', OLD.guest_count,
        'maleWaiterRequired', OLD.male_waiter_required,
        'maleWaiterQuantity', OLD.male_waiter_quantity,
        'femaleWaiterRequired', OLD.female_waiter_required,
        'femaleWaiterQuantity', OLD.female_waiter_quantity,
        'djRequired', OLD.dj_required,
        'stageRequired', OLD.stage_required,
        'notes', OLD.notes
      )
    );
    INSERT INTO public.activity_logs (user_id, booking_id, action, details)
    VALUES (actor_id, OLD.id, event_action, snapshot);
    RETURN OLD;
  END IF;

  updated_values := jsonb_build_object(
    'customer', (SELECT full_name FROM public.customers WHERE id = NEW.customer_id),
    'bookingDate', NEW.booking_date,
    'holdExpiresAt', NEW.hold_expires_at,
    'shift', NEW.shift,
    'eventType', NEW.event_type,
    'status', NEW.status,
    'guestCount', NEW.guest_count,
    'maleWaiterRequired', NEW.male_waiter_required,
    'maleWaiterQuantity', NEW.male_waiter_quantity,
    'femaleWaiterRequired', NEW.female_waiter_required,
    'femaleWaiterQuantity', NEW.female_waiter_quantity,
    'djRequired', NEW.dj_required,
    'stageRequired', NEW.stage_required,
    'notes', NEW.notes
  );

  IF TG_OP = 'INSERT' THEN
    event_action := CASE
      WHEN NEW.status = 'CONFIRMED' THEN 'BOOKING_CONFIRMED'
      ELSE 'BOOKING_HOLD_CREATED'
    END;
    snapshot := jsonb_build_object('bookingNumber', NEW.booking_number, 'previous', NULL, 'updated', updated_values);
  ELSE
    previous_values := jsonb_build_object(
      'customer', (SELECT full_name FROM public.customers WHERE id = OLD.customer_id),
      'bookingDate', OLD.booking_date,
      'holdExpiresAt', OLD.hold_expires_at,
      'shift', OLD.shift,
      'eventType', OLD.event_type,
      'status', OLD.status,
      'guestCount', OLD.guest_count,
      'maleWaiterRequired', OLD.male_waiter_required,
      'maleWaiterQuantity', OLD.male_waiter_quantity,
      'femaleWaiterRequired', OLD.female_waiter_required,
      'femaleWaiterQuantity', OLD.female_waiter_quantity,
      'djRequired', OLD.dj_required,
      'stageRequired', OLD.stage_required,
      'notes', OLD.notes
    );

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      event_action := CASE NEW.status
        WHEN 'CONFIRMED' THEN 'BOOKING_CONFIRMED'
        WHEN 'CANCELLED' THEN 'BOOKING_CANCELLED'
        WHEN 'EXPIRED' THEN 'BOOKING_HOLD_EXPIRED'
        WHEN 'REJECTED' THEN 'BOOKING_REJECTED'
        WHEN 'COMPLETED' THEN 'BOOKING_COMPLETED'
        WHEN 'HOLD' THEN 'BOOKING_HOLD_EXTENDED'
        ELSE 'BOOKING_STATUS_CHANGED'
      END;
    ELSIF ROW(
      NEW.customer_id, NEW.booking_date, NEW.shift, NEW.event_type, NEW.guest_count,
      NEW.male_waiter_required, NEW.male_waiter_quantity, NEW.female_waiter_required,
      NEW.female_waiter_quantity, NEW.dj_required, NEW.stage_required, NEW.notes
    ) IS DISTINCT FROM ROW(
      OLD.customer_id, OLD.booking_date, OLD.shift, OLD.event_type, OLD.guest_count,
      OLD.male_waiter_required, OLD.male_waiter_quantity, OLD.female_waiter_required,
      OLD.female_waiter_quantity, OLD.dj_required, OLD.stage_required, OLD.notes
    ) THEN
      event_action := 'BOOKING_EDITED';
    ELSIF NEW.hold_expires_at IS DISTINCT FROM OLD.hold_expires_at THEN
      event_action := 'BOOKING_HOLD_EXTENDED';
    ELSE
      RETURN NEW;
    END IF;

    snapshot := jsonb_build_object(
      'bookingNumber', NEW.booking_number,
      'previous', previous_values,
      'updated', updated_values
    );
  END IF;

  INSERT INTO public.activity_logs (user_id, booking_id, action, details)
  VALUES (actor_id, NEW.id, event_action, snapshot);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_bookings_history_insert
AFTER INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.log_booking_history();

CREATE TRIGGER trg_bookings_history_update
AFTER UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.log_booking_history();

CREATE TRIGGER trg_bookings_history_delete
BEFORE DELETE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.log_booking_history();
