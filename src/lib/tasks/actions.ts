"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { isTaskStatus } from "@/lib/tasks/rules";

type TemplateTask = {
  title: string;
  description: string;
  daysBefore: number;
};

async function recordActivity(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  userId: string,
  bookingId: string | null,
  action: string,
  details: Record<string, unknown> = {},
) {
  const { error } = await supabase.from("activity_logs").insert({
    user_id: userId,
    booking_id: bookingId,
    action,
    details,
  });
  if (error) {
    throw new Error(`Checklist change was saved, but activity could not be recorded: ${error.message}`);
  }
}

async function requireConfirmedChecklist(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  checklistId: string,
) {
  const { data: checklist, error } = await supabase
    .from("event_checklists")
    .select("id, booking_id")
    .eq("id", checklistId)
    .maybeSingle();
  if (error) throw new Error(`Could not load event checklist: ${error.message}`);
  if (!checklist) throw new Error("Event checklist not found.");

  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select("id, status")
    .eq("id", checklist.booking_id)
    .maybeSingle();
  if (bookingError) throw new Error(`Could not verify event booking: ${bookingError.message}`);
  if (!booking || booking.status !== "CONFIRMED") {
    throw new Error("Tasks can only be managed for confirmed events.");
  }
  return checklist;
}

function getTaskFields(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const assignedStaffId = String(formData.get("assignedStaffId") ?? "").trim();
  const dueDate = String(formData.get("dueDate") ?? "").trim();

  if (!title || title.length > 160) throw new Error("Task title is required and must be 160 characters or fewer.");
  if (description.length > 2000) throw new Error("Task description must be 2,000 characters or fewer.");
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw new Error("Enter a valid due date.");
  return {
    title,
    description: description || null,
    assigned_staff_id: assignedStaffId || null,
    due_date: dueDate || null,
  };
}

export async function createChecklistTaskAction(checklistId: string, formData: FormData): Promise<void> {
  const user = await requireRole(["ADMIN"]);
  const supabase = await createSupabaseServerClient();
  const checklist = await requireConfirmedChecklist(supabase, checklistId);
  const fields = getTaskFields(formData);

  const { data, error } = await supabase
    .from("checklist_tasks")
    .insert({ ...fields, checklist_id: checklistId, created_by: user.id })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not create task.");

  await recordActivity(supabase, user.id, checklist.booking_id, "CHECKLIST_TASK_CREATED", { taskId: data.id, title: fields.title });
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${checklist.booking_id}`);
  revalidatePath(`/bookings/${checklist.booking_id}`);
}

export async function updateChecklistTaskAction(taskId: string, formData: FormData): Promise<void> {
  const user = await requireRole(["ADMIN"]);
  const checklistId = String(formData.get("checklistId") ?? "");
  if (!checklistId) throw new Error("Checklist is required.");
  const supabase = await createSupabaseServerClient();
  const checklist = await requireConfirmedChecklist(supabase, checklistId);
  const fields = getTaskFields(formData);

  const { data, error } = await supabase
    .from("checklist_tasks")
    .update(fields)
    .eq("id", taskId)
    .eq("checklist_id", checklistId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Task not found.");

  await recordActivity(supabase, user.id, checklist.booking_id, "CHECKLIST_TASK_UPDATED", { taskId, title: fields.title });
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${checklist.booking_id}`);
}

export async function deleteChecklistTaskAction(checklistId: string, taskId: string): Promise<void> {
  const user = await requireRole(["ADMIN"]);
  const supabase = await createSupabaseServerClient();
  const checklist = await requireConfirmedChecklist(supabase, checklistId);

  const { data, error } = await supabase
    .from("checklist_tasks")
    .delete()
    .eq("id", taskId)
    .eq("checklist_id", checklistId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Task not found.");

  await recordActivity(supabase, user.id, checklist.booking_id, "CHECKLIST_TASK_DELETED", { taskId });
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${checklist.booking_id}`);
}

export async function updateAssignedTaskStatusAction(taskId: string, formData: FormData): Promise<void> {
  const user = await requireRole(["ADMIN", "STAFF"]);
  const statusValue = String(formData.get("status") ?? "");
  if (!isTaskStatus(statusValue)) throw new Error("Choose a valid task status.");

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("checklist_tasks")
    .update({ status: statusValue })
    .eq("id", taskId);
  if (user.role === "STAFF") query = query.eq("assigned_staff_id", user.id);

  const { data, error } = await query.select("id, checklist_id").maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Task not found or you are not assigned to it.");

  const { data: checklist, error: checklistError } = await supabase
    .from("event_checklists")
    .select("booking_id")
    .eq("id", data.checklist_id)
    .maybeSingle();
  if (checklistError) throw new Error(checklistError.message);
  if (!checklist) throw new Error("Event checklist not found.");

  await recordActivity(supabase, user.id, checklist.booking_id, "CHECKLIST_TASK_STATUS_UPDATED", { taskId, status: statusValue });
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${checklist.booking_id}`);
}

export async function createChecklistTemplateAction(formData: FormData): Promise<void> {
  const user = await requireRole(["ADMIN"]);
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 120) throw new Error("Template name is required and must be 120 characters or fewer.");

  const tasks: TemplateTask[] = [];
  for (let index = 1; index <= 10; index += 1) {
    const title = String(formData.get(`taskTitle${index}`) ?? "").trim();
    const description = String(formData.get(`taskDescription${index}`) ?? "").trim();
    const daysValue = String(formData.get(`daysBefore${index}`) ?? "").trim();
    if (!title && !description && !daysValue) continue;
    if (!title || title.length > 160) throw new Error(`Template task ${index} needs a title of 160 characters or fewer.`);
    if (description.length > 2000) throw new Error(`Template task ${index} description is too long.`);
    const daysBefore = daysValue === "" ? 0 : Number(daysValue);
    if (!Number.isInteger(daysBefore) || daysBefore < 0 || daysBefore > 365) {
      throw new Error(`Template task ${index} must be due 0 to 365 days before the event.`);
    }
    tasks.push({ title, description, daysBefore });
  }
  if (tasks.length === 0) throw new Error("Add at least one task to the template.");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("checklist_templates")
    .insert({ name, tasks, created_by: user.id })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "23505") throw new Error("A template with this name already exists.");
    throw new Error(error?.message ?? "Could not create checklist template.");
  }

  await recordActivity(supabase, user.id, null, "CHECKLIST_TEMPLATE_CREATED", { templateId: data.id, name });
  revalidatePath("/tasks/templates");
}

export async function deleteChecklistTemplateAction(templateId: string): Promise<void> {
  const user = await requireRole(["ADMIN"]);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("checklist_templates")
    .delete()
    .eq("id", templateId)
    .select("id, name")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Checklist template not found.");

  await recordActivity(supabase, user.id, null, "CHECKLIST_TEMPLATE_DELETED", { templateId, name: data.name });
  revalidatePath("/tasks/templates");
  revalidatePath("/tasks");
}

export async function applyChecklistTemplateAction(checklistId: string, formData: FormData): Promise<void> {
  const user = await requireRole(["ADMIN"]);
  const templateId = String(formData.get("templateId") ?? "");
  if (!templateId) throw new Error("Choose a checklist template.");
  const supabase = await createSupabaseServerClient();
  const checklist = await requireConfirmedChecklist(supabase, checklistId);

  const { data, error } = await supabase.rpc("apply_checklist_template", {
    p_checklist_id: checklistId,
    p_template_id: templateId,
  });
  if (error) throw new Error(`Could not apply checklist template: ${error.message}`);

  await recordActivity(supabase, user.id, checklist.booking_id, "CHECKLIST_TEMPLATE_APPLIED", { templateId, taskCount: data });
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${checklist.booking_id}`);
}
