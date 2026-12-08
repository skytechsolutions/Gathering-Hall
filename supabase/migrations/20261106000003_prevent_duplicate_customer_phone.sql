CREATE OR REPLACE FUNCTION public.normalize_customer_phone(phone TEXT)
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

CREATE OR REPLACE FUNCTION public.prevent_duplicate_customer_phone()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  normalized_phone TEXT;
  existing_customer_id UUID;
BEGIN
  normalized_phone := public.normalize_customer_phone(NEW.phone);
  IF normalized_phone IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
    AND normalized_phone = public.normalize_customer_phone(OLD.phone) THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(normalized_phone));

  SELECT id INTO existing_customer_id
  FROM public.customers
  WHERE public.normalize_customer_phone(phone) = normalized_phone
    AND id IS DISTINCT FROM NEW.id
  LIMIT 1;

  IF existing_customer_id IS NOT NULL THEN
    RAISE EXCEPTION 'A customer with this phone number already exists.'
      USING ERRCODE = '23505', CONSTRAINT = 'customers_phone_normalized_unique';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_customers_unique_phone ON public.customers;
CREATE TRIGGER trg_customers_unique_phone
BEFORE INSERT OR UPDATE OF phone ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_customer_phone();
