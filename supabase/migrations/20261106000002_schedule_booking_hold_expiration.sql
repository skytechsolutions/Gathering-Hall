CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT public.expire_booking_holds();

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
