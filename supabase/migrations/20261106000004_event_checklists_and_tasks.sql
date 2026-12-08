CREATE TABLE public.event_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  applied_template_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.checklist_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  tasks JSONB NOT NULL CHECK (jsonb_typeof(tasks) = 'array'),
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_checklist_templates_name_lower
  ON public.checklist_templates (lower(name));

ALTER TABLE public.event_checklists
  ADD CONSTRAINT event_checklists_applied_template_id_fkey
  FOREIGN KEY (applied_template_id) REFERENCES public.checklist_templates(id) ON DELETE SET NULL;

CREATE TABLE public.checklist_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checklist_id UUID NOT NULL REFERENCES public.event_checklists(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  description TEXT,
  assigned_staff_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
  completed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  completed_by_name TEXT,
  completed_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_checklist_tasks_checklist_id ON public.checklist_tasks(checklist_id);
CREATE INDEX idx_checklist_tasks_assigned_status ON public.checklist_tasks(assigned_staff_id, status);
CREATE INDEX idx_checklist_tasks_due_date ON public.checklist_tasks(due_date) WHERE status <> 'COMPLETED';

CREATE OR REPLACE FUNCTION public.ensure_booking_event_checklist()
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
AFTER INSERT OR UPDATE OF status ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.ensure_booking_event_checklist();

INSERT INTO public.event_checklists (booking_id)
SELECT id FROM public.bookings WHERE status = 'CONFIRMED'
ON CONFLICT (booking_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.enforce_checklist_task_permissions()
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
    FROM public.event_checklists
    WHERE id = NEW.checklist_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Event checklist not found.';
    END IF;
  END IF;

  IF NEW.assigned_staff_id IS NOT NULL
    AND (TG_OP = 'INSERT' OR NEW.assigned_staff_id IS DISTINCT FROM OLD.assigned_staff_id) THEN
    SELECT full_name INTO assigned_staff_name
    FROM public.users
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
      SELECT full_name INTO completion_name
      FROM public.users
      WHERE id = current_app_user_id();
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
      SELECT full_name INTO completion_name
      FROM public.users
      WHERE id = current_app_user_id();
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
BEFORE INSERT OR UPDATE ON public.checklist_tasks
FOR EACH ROW EXECUTE FUNCTION public.enforce_checklist_task_permissions();

CREATE TRIGGER trg_checklist_tasks_updated_at
BEFORE UPDATE ON public.checklist_tasks
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_event_checklists_updated_at
BEFORE UPDATE ON public.event_checklists
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.event_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "event_checklists_select_admin_or_assigned_staff"
ON public.event_checklists FOR SELECT
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.checklist_tasks task
    WHERE task.checklist_id = event_checklists.id
      AND task.assigned_staff_id = public.current_app_user_id()
  )
);

CREATE POLICY "event_checklists_insert_admin_only"
ON public.event_checklists FOR INSERT
WITH CHECK (public.is_admin());

CREATE POLICY "event_checklists_update_admin_only"
ON public.event_checklists FOR UPDATE
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "event_checklists_delete_admin_only"
ON public.event_checklists FOR DELETE
USING (public.is_admin());

CREATE POLICY "checklist_tasks_select_admin_or_assignee"
ON public.checklist_tasks FOR SELECT
USING (public.is_admin() OR assigned_staff_id = public.current_app_user_id());

CREATE POLICY "checklist_tasks_insert_admin_only"
ON public.checklist_tasks FOR INSERT
WITH CHECK (public.is_admin());

CREATE POLICY "checklist_tasks_update_admin_or_assignee"
ON public.checklist_tasks FOR UPDATE
USING (public.is_admin() OR assigned_staff_id = public.current_app_user_id())
WITH CHECK (public.is_admin() OR assigned_staff_id = public.current_app_user_id());

CREATE POLICY "checklist_tasks_delete_admin_only"
ON public.checklist_tasks FOR DELETE
USING (public.is_admin());

CREATE POLICY "checklist_templates_select_admin_only"
ON public.checklist_templates FOR SELECT
USING (public.is_admin());

CREATE POLICY "checklist_templates_insert_admin_only"
ON public.checklist_templates FOR INSERT
WITH CHECK (public.is_admin() AND created_by = public.current_app_user_id());

CREATE POLICY "checklist_templates_update_admin_only"
ON public.checklist_templates FOR UPDATE
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "checklist_templates_delete_admin_only"
ON public.checklist_templates FOR DELETE
USING (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.event_checklists, public.checklist_tasks, public.checklist_templates
TO authenticated;

CREATE OR REPLACE FUNCTION public.apply_checklist_template(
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
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only Admin can apply checklist templates.';
  END IF;

  SELECT booking.booking_date INTO event_date
  FROM public.event_checklists checklist
  JOIN public.bookings booking ON booking.id = checklist.booking_id
  WHERE checklist.id = p_checklist_id
    AND booking.status = 'CONFIRMED'
  FOR UPDATE OF checklist;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Confirmed event checklist not found.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.checklist_tasks WHERE checklist_id = p_checklist_id) THEN
    RAISE EXCEPTION 'A template can only be applied to an empty checklist.';
  END IF;

  SELECT tasks INTO template_tasks
  FROM public.checklist_templates
  WHERE id = p_template_id;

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

    INSERT INTO public.checklist_tasks (
      checklist_id, title, description, due_date, created_by
    )
    VALUES (
      p_checklist_id,
      task_title,
      NULLIF(trim(COALESCE(task_item->>'description', '')), ''),
      event_date - days_before,
      public.current_app_user_id()
    );
    task_count := task_count + 1;
  END LOOP;

  UPDATE public.event_checklists
  SET applied_template_id = p_template_id
  WHERE id = p_checklist_id;

  RETURN task_count;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_checklist_template(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_checklist_template(UUID, UUID) TO authenticated;
