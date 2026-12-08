-- Chamkani Gathering Hall — core schema + RLS
-- Two roles only: ADMIN, STAFF. Permissions are enforced here (DB level),
-- not just in the application layer.

CREATE TYPE user_role AS ENUM ('ADMIN', 'STAFF');
CREATE TYPE booking_status AS ENUM ('HOLD', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED');
CREATE TYPE booking_shift AS ENUM ('DAY', 'NIGHT');
CREATE TYPE reminder_status AS ENUM ('PENDING', 'SENT', 'FAILED', 'CANCELLED');

-- =========================================================================
-- Tables
-- =========================================================================

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE NOT NULL,
  -- Always populated (Supabase Auth requires an email). For Admin this is
  -- their real address; for Staff it's a synthetic
  -- "<username>@staff.chamkani.internal" address derived from `username`,
  -- since Staff log in with a username, not a real email.
  email TEXT UNIQUE NOT NULL,
  username TEXT,
  full_name TEXT NOT NULL,
  phone TEXT,
  role user_role NOT NULL DEFAULT 'STAFF',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_username_lower ON users (lower(username)) WHERE username IS NOT NULL;

CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT,
  whatsapp_number TEXT,
  address TEXT,
  -- Who referred this customer (a trust/introduction contact common in
  -- hall bookings) — not the customer's own contact.
  reference_name TEXT,
  reference_phone TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS booking_number_seq START 1;

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_number TEXT UNIQUE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  booking_date DATE NOT NULL,
  day_name TEXT NOT NULL DEFAULT '',
  shift booking_shift NOT NULL,
  -- Nullable: a Hold only needs a customer + date, not an event type yet.
  -- Required by the time it's Confirmed — enforced below.
  event_type TEXT,
  status booking_status NOT NULL DEFAULT 'HOLD',
  hold_expires_at TIMESTAMPTZ,
  guest_count INTEGER NOT NULL DEFAULT 0,
  male_waiter_required BOOLEAN NOT NULL DEFAULT FALSE,
  male_waiter_quantity INTEGER NOT NULL DEFAULT 0,
  female_waiter_required BOOLEAN NOT NULL DEFAULT FALSE,
  female_waiter_quantity INTEGER NOT NULL DEFAULT 0,
  dj_required BOOLEAN NOT NULL DEFAULT FALSE,
  stage_required BOOLEAN NOT NULL DEFAULT FALSE,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  advance_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  remaining_amount NUMERIC(12,2) GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  confirmed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT booking_guest_count_check CHECK (guest_count >= 0),
  CONSTRAINT booking_paid_check CHECK (paid_amount >= 0),
  CONSTRAINT booking_advance_check CHECK (advance_amount >= 0),
  CONSTRAINT booking_total_check CHECK (total_amount >= 0),
  CONSTRAINT booking_paid_not_over_total_check CHECK (paid_amount <= total_amount),
  CONSTRAINT booking_male_waiter_qty_check CHECK (
    (male_waiter_required = FALSE AND male_waiter_quantity = 0) OR
    (male_waiter_required = TRUE AND male_waiter_quantity >= 1)
  ),
  CONSTRAINT booking_female_waiter_qty_check CHECK (
    (female_waiter_required = FALSE AND female_waiter_quantity = 0) OR
    (female_waiter_required = TRUE AND female_waiter_quantity >= 1)
  ),
  CONSTRAINT booking_confirmed_requires_event_type CHECK (status <> 'CONFIRMED' OR event_type IS NOT NULL)
);

-- Only one active booking (HOLD or CONFIRMED) may hold a given date/shift
-- at a time. Once a slot is taken — even just tentatively — no second
-- booking can be created for it until the first is cancelled, rejected, or expired.
CREATE UNIQUE INDEX IF NOT EXISTS uq_bookings_active_slot
  ON bookings (booking_date, shift)
  WHERE status IN ('HOLD', 'CONFIRMED');

-- Lookup values (event types, etc). Named reference_values, not
-- "references" — that is a reserved SQL keyword and unsafe to use unquoted.
CREATE TABLE IF NOT EXISTS reference_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  category TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (key, category)
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  actor_name TEXT,
  action TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ NOT NULL,
  status reminder_status NOT NULL DEFAULT 'PENDING',
  message_template TEXT,
  provider_message_id TEXT,
  payload JSONB,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checklist_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  tasks JSONB NOT NULL CHECK (jsonb_typeof(tasks) = 'array'),
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  applied_template_id UUID REFERENCES checklist_templates(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checklist_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checklist_id UUID NOT NULL REFERENCES event_checklists(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  description TEXT,
  assigned_staff_id UUID REFERENCES users(id) ON DELETE SET NULL,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
  completed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  completed_by_name TEXT,
  completed_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_customer_id ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_booking_date ON bookings(booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created_by ON bookings(created_by);
CREATE INDEX IF NOT EXISTS idx_bookings_hold_expires_at ON bookings(hold_expires_at) WHERE status = 'HOLD';
CREATE INDEX IF NOT EXISTS idx_whatsapp_reminders_booking_id ON whatsapp_reminders(booking_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_reminders_status ON whatsapp_reminders(status);
CREATE INDEX IF NOT EXISTS idx_activity_logs_booking_id ON activity_logs(booking_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_created_at ON activity_logs(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_checklist_templates_name_lower ON checklist_templates (lower(name));
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_checklist_id ON checklist_tasks(checklist_id);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_assigned_status ON checklist_tasks(assigned_staff_id, status);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_due_date ON checklist_tasks(due_date) WHERE status <> 'COMPLETED';

-- =========================================================================
-- updated_at triggers
-- =========================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_customers_updated_at
BEFORE UPDATE ON customers
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION normalize_customer_phone(phone TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
PARALLEL SAFE
AS $$
  WITH digits AS (
    SELECT NULLIF(regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g'), '') AS value
  )
  SELECT CASE
    WHEN value LIKE '0092%' THEN substring(value FROM 3)
    WHEN value LIKE '92%' THEN value
    WHEN length(value) = 11 AND value LIKE '0%' THEN '92' || substring(value FROM 2)
    WHEN length(value) = 10 AND value LIKE '3%' THEN '92' || value
    ELSE value
  END
  FROM digits;
$$;

CREATE OR REPLACE FUNCTION prevent_duplicate_customer_phone()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  normalized_phone TEXT;
  existing_customer_id UUID;
BEGIN
  normalized_phone := normalize_customer_phone(NEW.phone);
  IF normalized_phone IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
    AND normalized_phone = normalize_customer_phone(OLD.phone) THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(normalized_phone));

  SELECT id INTO existing_customer_id
  FROM public.customers
  WHERE normalize_customer_phone(phone) = normalized_phone
    AND id IS DISTINCT FROM NEW.id
  LIMIT 1;

  IF existing_customer_id IS NOT NULL THEN
    RAISE EXCEPTION 'A customer with this phone number already exists.'
      USING ERRCODE = '23505', CONSTRAINT = 'customers_phone_normalized_unique';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_customers_unique_phone
BEFORE INSERT OR UPDATE OF phone ON customers
FOR EACH ROW EXECUTE FUNCTION prevent_duplicate_customer_phone();

CREATE TRIGGER trg_bookings_updated_at
BEFORE UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Auto-generate a human-friendly booking number (BK-000001, ...) so the
-- application never has to compute or race on it.
CREATE OR REPLACE FUNCTION generate_booking_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.booking_number IS NULL THEN
    NEW.booking_number := 'BK-' || LPAD(nextval('booking_number_seq')::text, 6, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bookings_number
BEFORE INSERT ON bookings
FOR EACH ROW EXECUTE FUNCTION generate_booking_number();

-- Automatically derive the day name from booking_date. This has to be a
-- trigger rather than a GENERATED column: to_char() is STABLE, not
-- IMMUTABLE (its output can depend on session locale), and Postgres
-- rejects non-immutable expressions in generated columns.
CREATE OR REPLACE FUNCTION set_booking_day_name()
RETURNS TRIGGER AS $$
BEGIN
  NEW.day_name := to_char(NEW.booking_date, 'FMDay');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bookings_day_name
BEFORE INSERT OR UPDATE OF booking_date ON bookings
FOR EACH ROW EXECUTE FUNCTION set_booking_day_name();

CREATE OR REPLACE FUNCTION set_booking_hold_expiration()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'HOLD' THEN
    NEW.hold_expires_at := NOW() + INTERVAL '24 hours';
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'HOLD' AND OLD.status <> 'HOLD' THEN
    NEW.hold_expires_at := COALESCE(NEW.hold_expires_at, NOW() + INTERVAL '24 hours');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_booking_hold_expiration
BEFORE INSERT OR UPDATE OF status ON bookings
FOR EACH ROW EXECUTE FUNCTION set_booking_hold_expiration();

CREATE OR REPLACE FUNCTION ensure_booking_event_checklist()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'CONFIRMED' THEN
    INSERT INTO public.event_checklists (booking_id)
    VALUES (NEW.id)
    ON CONFLICT (booking_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ensure_booking_event_checklist
AFTER INSERT OR UPDATE OF status ON bookings
FOR EACH ROW EXECUTE FUNCTION ensure_booking_event_checklist();

INSERT INTO event_checklists (booking_id)
SELECT id FROM bookings WHERE status = 'CONFIRMED'
ON CONFLICT (booking_id) DO NOTHING;

CREATE OR REPLACE FUNCTION enforce_checklist_task_permissions()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  locked_checklist_id UUID;
  assigned_staff_name TEXT;
  completion_name TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT id INTO locked_checklist_id
    FROM event_checklists
    WHERE id = NEW.checklist_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Event checklist not found.';
    END IF;
  END IF;

  IF NEW.assigned_staff_id IS NOT NULL
    AND (TG_OP = 'INSERT' OR NEW.assigned_staff_id IS DISTINCT FROM OLD.assigned_staff_id) THEN
    SELECT full_name INTO assigned_staff_name
    FROM users
    WHERE id = NEW.assigned_staff_id
      AND role = 'STAFF'
      AND is_active;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Tasks can only be assigned to active Staff accounts.';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND current_app_role() = 'STAFF' AND (
    NEW.id IS DISTINCT FROM OLD.id
    OR NEW.checklist_id IS DISTINCT FROM OLD.checklist_id
    OR NEW.title IS DISTINCT FROM OLD.title
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.assigned_staff_id IS DISTINCT FROM OLD.assigned_staff_id
    OR NEW.due_date IS DISTINCT FROM OLD.due_date
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
    OR NEW.completed_by IS DISTINCT FROM OLD.completed_by
    OR NEW.completed_by_name IS DISTINCT FROM OLD.completed_by_name
    OR NEW.completed_at IS DISTINCT FROM OLD.completed_at
  ) THEN
    RAISE EXCEPTION 'Staff may only change the status of their assigned tasks.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'COMPLETED' THEN
      SELECT full_name INTO completion_name FROM users WHERE id = current_app_user_id();
      NEW.completed_by := current_app_user_id();
      NEW.completed_by_name := completion_name;
      NEW.completed_at := NOW();
    ELSE
      NEW.completed_by := NULL;
      NEW.completed_by_name := NULL;
      NEW.completed_at := NULL;
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'COMPLETED' THEN
      SELECT full_name INTO completion_name FROM users WHERE id = current_app_user_id();
      NEW.completed_by := current_app_user_id();
      NEW.completed_by_name := completion_name;
      NEW.completed_at := NOW();
    ELSE
      NEW.completed_by := NULL;
      NEW.completed_by_name := NULL;
      NEW.completed_at := NULL;
    END IF;
  ELSE
    NEW.completed_by := OLD.completed_by;
    NEW.completed_by_name := OLD.completed_by_name;
    NEW.completed_at := OLD.completed_at;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_checklist_tasks_enforce_permissions
BEFORE INSERT OR UPDATE ON checklist_tasks
FOR EACH ROW EXECUTE FUNCTION enforce_checklist_task_permissions();

CREATE TRIGGER trg_checklist_tasks_updated_at
BEFORE UPDATE ON checklist_tasks
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_event_checklists_updated_at
BEFORE UPDATE ON event_checklists
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION release_expired_hold_for_slot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status IN ('HOLD', 'CONFIRMED') THEN
    UPDATE public.bookings
    SET status = 'EXPIRED'
    WHERE booking_date = NEW.booking_date
      AND shift = NEW.shift
      AND status = 'HOLD'
      AND hold_expires_at <= NOW()
      AND id <> NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_release_expired_hold_for_slot
BEFORE INSERT OR UPDATE OF booking_date, shift, status ON bookings
FOR EACH ROW EXECUTE FUNCTION release_expired_hold_for_slot();

CREATE OR REPLACE FUNCTION expire_booking_holds()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  expired_count INTEGER;
BEGIN
  UPDATE public.bookings
  SET status = 'EXPIRED'
  WHERE status = 'HOLD'
    AND hold_expires_at <= NOW();

  GET DIAGNOSTICS expired_count = ROW_COUNT;
  RETURN expired_count;
END;
$$;

REVOKE ALL ON FUNCTION expire_booking_holds() FROM PUBLIC;
REVOKE ALL ON FUNCTION release_expired_hold_for_slot() FROM PUBLIC;

CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expire-booking-holds') THEN
    PERFORM cron.schedule(
      'expire-booking-holds',
      '* * * * *',
      'SELECT public.expire_booking_holds()'
    );
  END IF;
END;
$$;

-- =========================================================================
-- Role helper functions
--
-- SECURITY DEFINER so the lookup bypasses RLS entirely (no recursion risk
-- from the `users` policies below) and every policy can share one
-- definition of "who is the caller".
-- =========================================================================

CREATE OR REPLACE FUNCTION current_app_role()
RETURNS user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role FROM users WHERE auth_user_id = auth.uid() AND is_active;
$$;

CREATE OR REPLACE FUNCTION current_app_user_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT id FROM users WHERE auth_user_id = auth.uid() AND is_active;
$$;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT current_app_role() = 'ADMIN';
$$;

CREATE OR REPLACE FUNCTION is_app_user()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT current_app_role() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION set_activity_actor_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    SELECT full_name INTO NEW.actor_name FROM users WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_activity_logs_actor_name
BEFORE INSERT ON activity_logs
FOR EACH ROW EXECUTE FUNCTION set_activity_actor_name();

CREATE OR REPLACE FUNCTION prevent_activity_log_mutation()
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
BEFORE UPDATE OR DELETE ON activity_logs
FOR EACH ROW EXECUTE FUNCTION prevent_activity_log_mutation();

REVOKE UPDATE, DELETE ON activity_logs FROM anon, authenticated;
GRANT SELECT, INSERT ON activity_logs TO authenticated;

CREATE OR REPLACE FUNCTION log_booking_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_id UUID := current_app_user_id();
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
        'customer', (SELECT full_name FROM customers WHERE id = OLD.customer_id),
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
    INSERT INTO activity_logs (user_id, booking_id, action, details)
    VALUES (actor_id, OLD.id, event_action, snapshot);
    RETURN OLD;
  END IF;

  updated_values := jsonb_build_object(
    'customer', (SELECT full_name FROM customers WHERE id = NEW.customer_id),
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
    event_action := CASE WHEN NEW.status = 'CONFIRMED' THEN 'BOOKING_CONFIRMED' ELSE 'BOOKING_HOLD_CREATED' END;
    snapshot := jsonb_build_object('bookingNumber', NEW.booking_number, 'previous', NULL, 'updated', updated_values);
  ELSE
    previous_values := jsonb_build_object(
      'customer', (SELECT full_name FROM customers WHERE id = OLD.customer_id),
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

  INSERT INTO activity_logs (user_id, booking_id, action, details)
  VALUES (actor_id, NEW.id, event_action, snapshot);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_bookings_history_insert
AFTER INSERT ON bookings
FOR EACH ROW EXECUTE FUNCTION log_booking_history();

CREATE TRIGGER trg_bookings_history_update
AFTER UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION log_booking_history();

CREATE TRIGGER trg_bookings_history_delete
BEFORE DELETE ON bookings
FOR EACH ROW EXECUTE FUNCTION log_booking_history();

-- =========================================================================
-- Row Level Security
--
-- Staff account creation/deactivation always goes through the
-- service-role key from a server-only admin action (it must call
-- supabase.auth.admin.createUser, which RLS cannot govern), but the
-- policies below still lock down the `users` table for any normal
-- session-bound client, defense in depth.
-- =========================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_templates ENABLE ROW LEVEL SECURITY;

-- ---- users ----

CREATE POLICY "users_select_self_or_admin"
ON users FOR SELECT
USING (auth_user_id = auth.uid() OR is_admin());

CREATE POLICY "users_insert_admin_only"
ON users FOR INSERT
WITH CHECK (is_admin());

CREATE POLICY "users_update_admin_only"
ON users FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "users_delete_admin_only"
ON users FOR DELETE
USING (is_admin());

-- ---- customers ----
-- Both roles can read and create. Only Admin can edit/delete an existing
-- customer record.

CREATE POLICY "customers_select_app_users"
ON customers FOR SELECT
USING (is_app_user());

CREATE POLICY "customers_insert_app_users"
ON customers FOR INSERT
WITH CHECK (is_app_user());

CREATE POLICY "customers_update_admin_only"
ON customers FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "customers_delete_admin_only"
ON customers FOR DELETE
USING (is_admin());

-- ---- bookings ----
-- Both roles can read. Staff may only INSERT a new booking as HOLD,
-- attributed to themselves. Staff can never UPDATE or DELETE a booking
-- once it exists — including their own HOLD entries, cancellations, or
-- confirmed bookings. Only Admin can edit, confirm, cancel, reject, or
-- delete.

CREATE POLICY "bookings_select_app_users"
ON bookings FOR SELECT
USING (is_app_user());

CREATE POLICY "bookings_insert_admin_or_staff_hold"
ON bookings FOR INSERT
WITH CHECK (
  is_admin()
  OR (
    current_app_role() = 'STAFF'
    AND status = 'HOLD'
    AND created_by = current_app_user_id()
    AND confirmed_by IS NULL
  )
);

CREATE POLICY "bookings_update_admin_only"
ON bookings FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "bookings_delete_admin_only"
ON bookings FOR DELETE
USING (is_admin());

-- ---- reference_values ----

CREATE POLICY "reference_values_select_app_users"
ON reference_values FOR SELECT
USING (is_app_user());

CREATE POLICY "reference_values_insert_admin_only"
ON reference_values FOR INSERT
WITH CHECK (is_admin());

CREATE POLICY "reference_values_update_admin_only"
ON reference_values FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "reference_values_delete_admin_only"
ON reference_values FOR DELETE
USING (is_admin());

-- ---- activity_logs ----
-- Any app user can log their own action (used to audit what staff do,
-- since they cannot self-edit records after the fact). Staff can read
-- booking history; Admin can read all audit activity.

CREATE POLICY "activity_logs_select_admin_or_booking_history"
ON activity_logs FOR SELECT
USING (is_admin() OR (is_app_user() AND booking_id IS NOT NULL AND action LIKE 'BOOKING_%'));

CREATE POLICY "activity_logs_insert_app_users"
ON activity_logs FOR INSERT
WITH CHECK (
  is_app_user()
  AND (user_id = current_app_user_id() OR is_admin())
);

-- ---- whatsapp_reminders ----
-- Both roles can view reminder status. Only Admin (or the service-role
-- cron sender, which bypasses RLS) can create/modify reminders.

CREATE POLICY "whatsapp_reminders_select_app_users"
ON whatsapp_reminders FOR SELECT
USING (is_app_user());

CREATE POLICY "whatsapp_reminders_insert_admin_only"
ON whatsapp_reminders FOR INSERT
WITH CHECK (is_admin());

CREATE POLICY "whatsapp_reminders_update_admin_only"
ON whatsapp_reminders FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "whatsapp_reminders_delete_admin_only"
ON whatsapp_reminders FOR DELETE
USING (is_admin());

-- ---- event checklists, tasks, and reusable templates ----

CREATE POLICY "event_checklists_select_admin_or_assigned_staff"
ON event_checklists FOR SELECT
USING (
  is_admin()
  OR EXISTS (
    SELECT 1 FROM checklist_tasks task
    WHERE task.checklist_id = event_checklists.id
      AND task.assigned_staff_id = current_app_user_id()
  )
);

CREATE POLICY "event_checklists_insert_admin_only"
ON event_checklists FOR INSERT
WITH CHECK (is_admin());

CREATE POLICY "event_checklists_update_admin_only"
ON event_checklists FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "event_checklists_delete_admin_only"
ON event_checklists FOR DELETE
USING (is_admin());

CREATE POLICY "checklist_tasks_select_admin_or_assignee"
ON checklist_tasks FOR SELECT
USING (is_admin() OR assigned_staff_id = current_app_user_id());

CREATE POLICY "checklist_tasks_insert_admin_only"
ON checklist_tasks FOR INSERT
WITH CHECK (is_admin());

CREATE POLICY "checklist_tasks_update_admin_or_assignee"
ON checklist_tasks FOR UPDATE
USING (is_admin() OR assigned_staff_id = current_app_user_id())
WITH CHECK (is_admin() OR assigned_staff_id = current_app_user_id());

CREATE POLICY "checklist_tasks_delete_admin_only"
ON checklist_tasks FOR DELETE
USING (is_admin());

CREATE POLICY "checklist_templates_select_admin_only"
ON checklist_templates FOR SELECT
USING (is_admin());

CREATE POLICY "checklist_templates_insert_admin_only"
ON checklist_templates FOR INSERT
WITH CHECK (is_admin() AND created_by = current_app_user_id());

CREATE POLICY "checklist_templates_update_admin_only"
ON checklist_templates FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "checklist_templates_delete_admin_only"
ON checklist_templates FOR DELETE
USING (is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE
ON event_checklists, checklist_tasks, checklist_templates
TO authenticated;

CREATE OR REPLACE FUNCTION apply_checklist_template(
  p_checklist_id UUID,
  p_template_id UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  event_date DATE;
  template_tasks JSONB;
  task_item JSONB;
  task_count INTEGER := 0;
  days_before INTEGER;
  task_title TEXT;
BEGIN
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Only Admin can apply checklist templates.';
  END IF;

  SELECT booking.booking_date INTO event_date
  FROM event_checklists checklist
  JOIN bookings booking ON booking.id = checklist.booking_id
  WHERE checklist.id = p_checklist_id AND booking.status = 'CONFIRMED'
  FOR UPDATE OF checklist;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Confirmed event checklist not found.';
  END IF;
  IF EXISTS (SELECT 1 FROM checklist_tasks WHERE checklist_id = p_checklist_id) THEN
    RAISE EXCEPTION 'A template can only be applied to an empty checklist.';
  END IF;

  SELECT tasks INTO template_tasks FROM checklist_templates WHERE id = p_template_id;
  IF NOT FOUND OR jsonb_typeof(template_tasks) <> 'array' OR jsonb_array_length(template_tasks) = 0 THEN
    RAISE EXCEPTION 'Checklist template is empty or unavailable.';
  END IF;

  FOR task_item IN SELECT value FROM jsonb_array_elements(template_tasks)
  LOOP
    task_title := trim(COALESCE(task_item->>'title', ''));
    days_before := COALESCE(NULLIF(task_item->>'daysBefore', '')::INTEGER, 0);
    IF task_title = '' OR length(task_title) > 160 OR days_before < 0 OR days_before > 365 THEN
      RAISE EXCEPTION 'Checklist template contains an invalid task.';
    END IF;
    INSERT INTO checklist_tasks (checklist_id, title, description, due_date, created_by)
    VALUES (
      p_checklist_id,
      task_title,
      NULLIF(trim(COALESCE(task_item->>'description', '')), ''),
      event_date - days_before,
      current_app_user_id()
    );
    task_count := task_count + 1;
  END LOOP;

  UPDATE event_checklists SET applied_template_id = p_template_id WHERE id = p_checklist_id;
  RETURN task_count;
END;
$$;

REVOKE ALL ON FUNCTION apply_checklist_template(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION apply_checklist_template(UUID, UUID) TO authenticated;

-- =========================================================================
-- Seed lookup values
-- =========================================================================

INSERT INTO reference_values (key, value, category, sort_order)
VALUES
  ('MEHNDI', 'Mehndi', 'event_type', 1),
  ('BARAT', 'Barat', 'event_type', 2),
  ('WALIMA', 'Walima', 'event_type', 3),
  ('KHATM', 'Khatm', 'event_type', 4),
  ('AQEEQA', 'Aqeeqa', 'event_type', 5),
  ('HOLD', 'HOLD', 'booking_status', 1),
  ('CONFIRMED', 'CONFIRMED', 'booking_status', 2),
  ('COMPLETED', 'COMPLETED', 'booking_status', 3),
  ('CANCELLED', 'CANCELLED', 'booking_status', 4),
  ('REJECTED', 'REJECTED', 'booking_status', 5),
  ('EXPIRED', 'EXPIRED', 'booking_status', 6),
  ('DAY', 'DAY', 'shift', 1),
  ('NIGHT', 'NIGHT', 'shift', 2)
ON CONFLICT (key, category) DO NOTHING;
