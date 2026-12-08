DO $$ BEGIN
  CREATE TYPE "ChecklistTaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS checklist_templates (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "ownerId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tasks JSONB NOT NULL CHECK (jsonb_typeof(tasks) = 'array'),
  "createdById" TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT checklist_templates_ownerId_name_key UNIQUE ("ownerId", name)
);

CREATE INDEX IF NOT EXISTS checklist_templates_ownerId_idx
  ON checklist_templates ("ownerId");

CREATE TABLE IF NOT EXISTS event_checklists (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "bookingId" TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  "appliedTemplateId" TEXT REFERENCES checklist_templates(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS checklist_tasks (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "checklistId" TEXT NOT NULL REFERENCES event_checklists(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 160),
  description TEXT CHECK (description IS NULL OR length(description) <= 2000),
  "assignedStaffId" TEXT REFERENCES users(id) ON DELETE SET NULL,
  "dueDate" DATE,
  status "ChecklistTaskStatus" NOT NULL DEFAULT 'PENDING',
  "completedById" TEXT REFERENCES users(id) ON DELETE SET NULL,
  "completedByName" TEXT,
  "completedAt" TIMESTAMP(3),
  "createdById" TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS checklist_tasks_checklistId_idx
  ON checklist_tasks ("checklistId");
CREATE INDEX IF NOT EXISTS checklist_tasks_assignedStaffId_status_idx
  ON checklist_tasks ("assignedStaffId", status);
CREATE INDEX IF NOT EXISTS checklist_tasks_dueDate_idx
  ON checklist_tasks ("dueDate");

INSERT INTO event_checklists (id, "bookingId", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM bookings
WHERE status = 'CONFIRMED'
  AND "isDeleted" = FALSE
ON CONFLICT ("bookingId") DO NOTHING;
