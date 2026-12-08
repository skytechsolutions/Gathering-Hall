ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ;

UPDATE public.bookings
SET hold_expires_at = created_at + INTERVAL '24 hours'
WHERE status = 'HOLD'
  AND hold_expires_at IS NULL;

INSERT INTO public.reference_values (key, value, category, sort_order)
VALUES ('EXPIRED', 'EXPIRED', 'booking_status', 6)
ON CONFLICT (key, category) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_bookings_hold_expires_at
  ON public.bookings(hold_expires_at)
  WHERE status = 'HOLD';

CREATE OR REPLACE FUNCTION public.set_booking_hold_expiration()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'HOLD' THEN
    NEW.hold_expires_at := NOW() + INTERVAL '24 hours';
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'HOLD' AND OLD.status <> 'HOLD' THEN
    NEW.hold_expires_at := COALESCE(NEW.hold_expires_at, NOW() + INTERVAL '24 hours');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_hold_expiration ON public.bookings;
CREATE TRIGGER trg_booking_hold_expiration
BEFORE INSERT OR UPDATE OF status ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.set_booking_hold_expiration();

CREATE OR REPLACE FUNCTION public.release_expired_hold_for_slot()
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

DROP TRIGGER IF EXISTS trg_release_expired_hold_for_slot ON public.bookings;
CREATE TRIGGER trg_release_expired_hold_for_slot
BEFORE INSERT OR UPDATE OF booking_date, shift, status ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.release_expired_hold_for_slot();

CREATE OR REPLACE FUNCTION public.expire_booking_holds()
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

REVOKE ALL ON FUNCTION public.expire_booking_holds() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.release_expired_hold_for_slot() FROM PUBLIC;
