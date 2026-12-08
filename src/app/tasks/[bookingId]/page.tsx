import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/permissions";
import { isTaskOverdue, localDateString, taskStatusLabel, type TaskStatus } from "@/lib/tasks/rules";
import {
  applyChecklistTemplateAction,
  createChecklistTaskAction,
  deleteChecklistTaskAction,
  updateAssignedTaskStatusAction,
  updateChecklistTaskAction,
} from "@/lib/tasks/actions";

type Props = { params: Promise<{ bookingId: string }> };
type StaffRow = { id: string; full_name: string; is_active: boolean };
type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  assigned_staff_id: string | null;
  due_date: string | null;
  status: TaskStatus;
  completed_by_name: string | null;
  completed_at: string | null;
};
type TemplateRow = { id: string; name: string };
type BookingRow = {
  id: string;
  booking_number: string | null;
  booking_date: string;
  shift: "DAY" | "NIGHT";
  event_type: string | null;
  status: string;
  customers: { full_name: string; phone: string | null } | { full_name: string; phone: string | null }[] | null;
};

const cardClass = "rounded-2xl border border-hairline bg-canvas p-4 shadow-sm sm:rounded-3xl sm:p-6";
const inputClass = "w-full rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/10";
const selectClass = "w-full rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/10";

function getCustomer(booking: BookingRow) {
  return Array.isArray(booking.customers) ? booking.customers[0] : booking.customers;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
    .format(new Date(`${date}T00:00:00`));
}

function statusStyle(status: TaskStatus, overdue: boolean) {
  if (overdue) return "bg-error/10 text-error";
  if (status === "COMPLETED") return "bg-success-pale text-success-deep";
  if (status === "IN_PROGRESS") return "bg-accent-blue/10 text-accent-blue";
  return "bg-surface-card text-body";
}

export default async function EventChecklistPage({ params }: Props) {
  const [{ bookingId }, user] = await Promise.all([params, requireRole(["ADMIN", "STAFF"])]);
  const admin = isAdmin(user.role);
  const supabase = await createSupabaseServerClient();
  const { data: bookingData, error: bookingError } = await supabase
    .from("bookings")
    .select("id, booking_number, booking_date, shift, event_type, status, customers(full_name, phone)")
    .eq("id", bookingId)
    .maybeSingle();
  if (bookingError) throw new Error(`Could not load event: ${bookingError.message}`);
  if (!bookingData || bookingData.status !== "CONFIRMED") notFound();
  const booking = bookingData as BookingRow;
  const customer = getCustomer(booking);

  const { data: checklistData, error: checklistError } = await supabase
    .from("event_checklists")
    .select("id, applied_template_id")
    .eq("booking_id", bookingId)
    .maybeSingle();
  if (checklistError) throw new Error(`Could not load event checklist: ${checklistError.message}`);
  if (!checklistData) notFound();

  const { data: taskData, error: taskError } = await supabase
    .from("checklist_tasks")
    .select("id, title, description, assigned_staff_id, due_date, status, completed_by_name, completed_at")
    .eq("checklist_id", checklistData.id)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  if (taskError) throw new Error(`Could not load checklist tasks: ${taskError.message}`);
  const tasks = (taskData ?? []) as TaskRow[];
  const completedCount = tasks.filter((task) => task.status === "COMPLETED").length;
  const progress = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
  const today = localDateString();

  let staff: StaffRow[] = [];
  let templates: TemplateRow[] = [];
  if (admin) {
    const [{ data: staffData, error: staffError }, { data: templateData, error: templateError }] = await Promise.all([
      supabase.from("users").select("id, full_name, is_active").eq("role", "STAFF").order("full_name"),
      supabase.from("checklist_templates").select("id, name").order("name"),
    ]);
    if (staffError) throw new Error(`Could not load staff members: ${staffError.message}`);
    if (templateError) throw new Error(`Could not load checklist templates: ${templateError.message}`);
    staff = (staffData ?? []) as StaffRow[];
    templates = (templateData ?? []) as TemplateRow[];
  }
  const staffById = new Map(staff.map((member) => [member.id, member.full_name]));
  const createTask = createChecklistTaskAction.bind(null, checklistData.id);
  const applyTemplate = applyChecklistTemplateAction.bind(null, checklistData.id);

  return (
    <div className="space-y-6">
      <header>
        <Link href="/tasks" className="text-sm font-semibold text-primary hover:underline">← Back to {admin ? "event checklists" : "my tasks"}</Link>
        <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-mute">{booking.booking_number ?? "Confirmed event"} · {booking.event_type ?? "Event"}</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">{customer?.full_name ?? "Event checklist"}</h1>
            <p className="mt-1 text-sm text-mute">{formatDate(booking.booking_date)} · {booking.shift === "DAY" ? "Day" : "Night"} shift</p>
          </div>
          {admin ? (
            <Link href={`/bookings/${booking.id}`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-hairline bg-canvas px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-card">
              Booking details
            </Link>
          ) : null}
        </div>
      </header>

      <section className={cardClass}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-ink">Event checklist progress</h2>
            <p className="mt-1 text-xs text-mute">{completedCount} of {tasks.length} tasks completed</p>
          </div>
          <span className="text-2xl font-bold text-primary">{progress}%</span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-card">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
        </div>
      </section>

      {admin ? (
        <section className={cardClass}>
          <h2 className="text-lg font-bold text-ink">Add a task</h2>
          <p className="mt-1 text-sm text-mute">Create work for this event and assign it to an active staff member.</p>
          <form action={createTask} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="title" className="mb-1.5 block text-xs font-semibold text-body">Task title</label>
              <input id="title" name="title" required maxLength={160} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="description" className="mb-1.5 block text-xs font-semibold text-body">Description</label>
              <textarea id="description" name="description" rows={3} maxLength={2000} className={inputClass} />
            </div>
            <div>
              <label htmlFor="assignedStaffId" className="mb-1.5 block text-xs font-semibold text-body">Assigned staff</label>
              <select id="assignedStaffId" name="assignedStaffId" defaultValue="" className={selectClass}>
                <option value="">Unassigned</option>
                {staff.map((member) => (
                  <option key={member.id} value={member.id} disabled={!member.is_active}>
                    {member.full_name}{member.is_active ? "" : " (Inactive)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dueDate" className="mb-1.5 block text-xs font-semibold text-body">Due date</label>
              <input id="dueDate" name="dueDate" type="date" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="min-h-11 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-pressed sm:w-auto">
                Add task
              </button>
            </div>
          </form>

          {tasks.length === 0 && templates.length > 0 ? (
            <div className="mt-6 border-t border-hairline pt-5">
              <h3 className="font-semibold text-ink">Or start from a template</h3>
              <form action={applyTemplate} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <label htmlFor="templateId" className="sr-only">Checklist template</label>
                <select id="templateId" name="templateId" required defaultValue="" className={selectClass}>
                  <option value="" disabled>Choose a reusable template</option>
                  {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </select>
                <button type="submit" className="min-h-11 shrink-0 rounded-xl border border-hairline px-4 py-2.5 text-sm font-semibold text-ink hover:bg-surface-card">
                  Apply template
                </button>
              </form>
              <p className="mt-2 text-xs text-mute">Templates can only be applied to an empty event checklist.</p>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-ink">Tasks</h2>
            <p className="mt-1 text-sm text-mute">{admin ? "All tasks for this event." : "Only tasks assigned to you are shown."}</p>
          </div>
          <span className="text-sm font-semibold text-mute">{tasks.length} total</span>
        </div>

        {tasks.length === 0 ? (
          <div className={`${cardClass} border-dashed py-10 text-center`}>
            <p className="font-semibold text-ink">{admin ? "No tasks added yet" : "No tasks assigned to you for this event"}</p>
            {admin ? <p className="mt-1 text-sm text-mute">Add a task above or apply a reusable template.</p> : null}
          </div>
        ) : (
          tasks.map((task) => {
            const overdue = isTaskOverdue(task.due_date, task.status, today);
            return (
              <article key={task.id} className={`${cardClass} ${overdue ? "border-error/30" : ""}`}>
                <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-ink">{task.title}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle(task.status, overdue)}`}>
                        {overdue ? "Overdue" : taskStatusLabel(task.status)}
                      </span>
                    </div>
                    {task.description ? <p className="mt-2 whitespace-pre-wrap text-sm text-body">{task.description}</p> : null}
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
                      <span>{task.due_date ? `Due ${formatDate(task.due_date)}` : "No due date"}</span>
                      {admin ? <span>Assigned to {task.assigned_staff_id ? staffById.get(task.assigned_staff_id) ?? "Inactive staff" : "No one"}</span> : null}
                      {task.completed_by_name && task.completed_at ? (
                        <span>Completed by {task.completed_by_name} · {new Date(task.completed_at).toLocaleString()}</span>
                      ) : null}
                    </div>
                  </div>

                  {admin ? (
                    <div className="grid gap-3 xl:w-[min(100%,36rem)] xl:grid-cols-2">
                      <form action={updateChecklistTaskAction.bind(null, task.id)} className="space-y-2 rounded-xl bg-surface-soft p-3 xl:col-span-2">
                        <input type="hidden" name="checklistId" value={checklistData.id} />
                        <label htmlFor={`title-${task.id}`} className="sr-only">Task title</label>
                        <input id={`title-${task.id}`} name="title" required maxLength={160} defaultValue={task.title} className={inputClass} />
                        <label htmlFor={`description-${task.id}`} className="sr-only">Task description</label>
                        <textarea id={`description-${task.id}`} name="description" rows={2} maxLength={2000} defaultValue={task.description ?? ""} className={inputClass} />
                        <div className="grid gap-2 sm:grid-cols-2">
                          <label className="sr-only" htmlFor={`assignee-${task.id}`}>Assigned staff member</label>
                          <select id={`assignee-${task.id}`} name="assignedStaffId" defaultValue={task.assigned_staff_id ?? ""} className={selectClass}>
                            <option value="">Unassigned</option>
                            {staff.map((member) => (
                              <option key={member.id} value={member.id} disabled={!member.is_active && member.id !== task.assigned_staff_id}>
                                {member.full_name}{member.is_active ? "" : " (Inactive)"}
                              </option>
                            ))}
                          </select>
                          <label className="sr-only" htmlFor={`due-${task.id}`}>Due date</label>
                          <input id={`due-${task.id}`} name="dueDate" type="date" defaultValue={task.due_date ?? ""} className={inputClass} />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <button type="submit" className="min-h-10 rounded-lg bg-ink px-3 text-xs font-semibold text-white hover:bg-charcoal">Save task</button>
                        </div>
                      </form>
                      <form action={deleteChecklistTaskAction.bind(null, checklistData.id, task.id)} className="xl:col-start-1">
                        <button type="submit" className="min-h-10 rounded-lg border border-error/20 px-3 text-xs font-semibold text-error hover:bg-error/5">Delete task</button>
                      </form>
                      <form action={updateAssignedTaskStatusAction.bind(null, task.id)} className="flex items-center gap-2 xl:self-start">
                        <label htmlFor={`status-${task.id}`} className="sr-only">Task status</label>
                        <select id={`status-${task.id}`} name="status" defaultValue={task.status} className={selectClass}>
                          <option value="PENDING">Pending</option>
                          <option value="IN_PROGRESS">In progress</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                        <button type="submit" className="min-h-10 shrink-0 rounded-lg border border-hairline px-3 text-xs font-semibold text-body hover:bg-surface-card">Update status</button>
                      </form>
                    </div>
                  ) : (
                    <form action={updateAssignedTaskStatusAction.bind(null, task.id)} className="flex items-center gap-2">
                      <label htmlFor={`status-${task.id}`} className="sr-only">Task status</label>
                      <select id={`status-${task.id}`} name="status" defaultValue={task.status} className={selectClass}>
                        <option value="PENDING">Pending</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                      <button type="submit" className="min-h-10 rounded-lg bg-ink px-3 text-xs font-semibold text-white hover:bg-charcoal">Save</button>
                    </form>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
