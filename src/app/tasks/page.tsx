import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/permissions";
import { isTaskOverdue, localDateString, taskStatusLabel, type TaskStatus } from "@/lib/tasks/rules";
import { updateAssignedTaskStatusAction } from "@/lib/tasks/actions";

type BookingRow = {
  id: string;
  booking_number: string | null;
  booking_date: string;
  shift: "DAY" | "NIGHT";
  event_type: string | null;
  status: string;
  customers: { full_name: string } | { full_name: string }[] | null;
};

type ChecklistRow = { id: string; booking_id: string };
type TaskRow = {
  id: string;
  checklist_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: TaskStatus;
  assigned_staff_id: string | null;
};

const cardClass = "rounded-2xl border border-hairline bg-canvas p-4 shadow-sm sm:rounded-3xl sm:p-5";
const selectClass = "min-h-10 rounded-lg border border-hairline bg-canvas px-3 text-xs font-semibold text-ink";

function getCustomerName(booking: BookingRow) {
  return Array.isArray(booking.customers) ? booking.customers[0]?.full_name : booking.customers?.full_name;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    .format(new Date(`${date}T00:00:00`));
}

export default async function TasksPage() {
  const user = await requireRole(["ADMIN", "STAFF"]);
  const admin = isAdmin(user.role);
  const supabase = await createSupabaseServerClient();
  const today = localDateString();

  if (admin) {
    const { data: bookingsData, error: bookingsError } = await supabase
      .from("bookings")
      .select("id, booking_number, booking_date, shift, event_type, status, customers(full_name)")
      .eq("status", "CONFIRMED")
      .order("booking_date", { ascending: true })
      .order("shift", { ascending: true });
    if (bookingsError) throw new Error(`Could not load confirmed events: ${bookingsError.message}`);

    const bookings = (bookingsData ?? []) as BookingRow[];
    const bookingIds = bookings.map((booking) => booking.id);
    const { data: checklistData, error: checklistError } = bookingIds.length
      ? await supabase.from("event_checklists").select("id, booking_id").in("booking_id", bookingIds)
      : { data: [], error: null };
    if (checklistError) throw new Error(`Could not load event checklists: ${checklistError.message}`);

    const checklists = (checklistData ?? []) as ChecklistRow[];
    if (checklists.length !== bookings.length) {
      throw new Error("One or more confirmed events are missing their checklist. Apply the event checklist migration.");
    }
    const checklistIds = checklists.map((checklist) => checklist.id);
    const { data: taskData, error: taskError } = checklistIds.length
      ? await supabase
          .from("checklist_tasks")
          .select("id, checklist_id, title, description, due_date, status, assigned_staff_id")
          .in("checklist_id", checklistIds)
      : { data: [], error: null };
    if (taskError) throw new Error(`Could not load checklist tasks: ${taskError.message}`);

    const tasks = (taskData ?? []) as TaskRow[];
    const checklistByBooking = new Map(checklists.map((checklist) => [checklist.booking_id, checklist]));
    const tasksByChecklist = new Map<string, TaskRow[]>();
    for (const task of tasks) tasksByChecklist.set(task.checklist_id, [...(tasksByChecklist.get(task.checklist_id) ?? []), task]);

    return (
      <div className="space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-mute">Event operations</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Event checklists</h1>
            <p className="mt-1 text-sm text-mute">Manage event tasks, assignments, and completion progress.</p>
          </div>
          <Link href="/tasks/templates" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-hairline bg-canvas px-4 py-2.5 text-sm font-semibold text-ink hover:bg-surface-card">
            Checklist templates
          </Link>
        </header>

        {bookings.length === 0 ? (
          <div className={`${cardClass} border-dashed py-12 text-center`}>
            <h2 className="font-semibold text-ink">No confirmed events yet</h2>
            <p className="mt-1 text-sm text-mute">A checklist will be created automatically when a booking is confirmed.</p>
          </div>
        ) : (
          <section className="grid gap-3 lg:grid-cols-2">
            {bookings.map((booking) => {
              const checklist = checklistByBooking.get(booking.id);
              if (!checklist) return null;
              const eventTasks = tasksByChecklist.get(checklist.id) ?? [];
              const completed = eventTasks.filter((task) => task.status === "COMPLETED").length;
              const pending = eventTasks.filter((task) => task.status === "PENDING").length;
              const overdue = eventTasks.filter((task) => isTaskOverdue(task.due_date, task.status, today)).length;
              const progress = eventTasks.length ? Math.round((completed / eventTasks.length) * 100) : 0;
              return (
                <article key={booking.id} className={cardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-mute">{booking.booking_number ?? "Confirmed event"}</p>
                      <h2 className="mt-1 truncate text-lg font-bold text-ink">{getCustomerName(booking) ?? "Customer"}</h2>
                      <p className="mt-1 text-sm text-body">
                        {formatDate(booking.booking_date)} · {booking.shift === "DAY" ? "Day" : "Night"}
                      </p>
                      {booking.event_type ? <p className="mt-0.5 text-xs text-mute">{booking.event_type}</p> : null}
                    </div>
                    <Link href={`/tasks/${booking.id}`} className="shrink-0 rounded-lg bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/15">
                      Manage
                    </Link>
                  </div>
                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-body">Checklist progress</span>
                      <span className="font-bold text-ink">{completed}/{eventTasks.length} complete · {progress}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-card">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-surface-card px-2.5 py-1 text-body">{pending} pending</span>
                    {overdue ? <span className="rounded-full bg-error/10 px-2.5 py-1 text-error">{overdue} overdue</span> : null}
                    <span className="rounded-full bg-success-pale px-2.5 py-1 text-success-deep">{completed} completed</span>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  const { data: taskData, error: taskError } = await supabase
    .from("checklist_tasks")
    .select("id, checklist_id, title, description, due_date, status, assigned_staff_id")
    .eq("assigned_staff_id", user.id)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  if (taskError) throw new Error(`Could not load your assigned tasks: ${taskError.message}`);
  const tasks = (taskData ?? []) as TaskRow[];
  const checklistIds = [...new Set(tasks.map((task) => task.checklist_id))];
  const { data: checklistData, error: checklistError } = checklistIds.length
    ? await supabase.from("event_checklists").select("id, booking_id").in("id", checklistIds)
    : { data: [], error: null };
  if (checklistError) throw new Error(`Could not load event details: ${checklistError.message}`);
  const checklists = (checklistData ?? []) as ChecklistRow[];
  const bookingIds = [...new Set(checklists.map((checklist) => checklist.booking_id))];
  const { data: bookingData, error: bookingError } = bookingIds.length
    ? await supabase
        .from("bookings")
        .select("id, booking_number, booking_date, shift, event_type, status, customers(full_name)")
        .in("id", bookingIds)
    : { data: [], error: null };
  if (bookingError) throw new Error(`Could not load assigned task events: ${bookingError.message}`);

  const checklistById = new Map(checklists.map((checklist) => [checklist.id, checklist]));
  const bookingById = new Map(((bookingData ?? []) as BookingRow[]).map((booking) => [booking.id, booking]));
  const overdueCount = tasks.filter((task) => isTaskOverdue(task.due_date, task.status, today)).length;
  const pendingCount = tasks.filter((task) => task.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-mute">Your work</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">My assigned tasks</h1>
        <p className="mt-1 text-sm text-mute">Update the status of tasks assigned to you.</p>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div className={cardClass}>
          <p className="text-xs font-semibold uppercase tracking-wide text-mute">Pending</p>
          <p className="mt-1 text-2xl font-bold text-ink">{pendingCount}</p>
        </div>
        <div className={`${cardClass} ${overdueCount ? "border-error/30" : ""}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-mute">Overdue</p>
          <p className={`mt-1 text-2xl font-bold ${overdueCount ? "text-error" : "text-ink"}`}>{overdueCount}</p>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className={`${cardClass} border-dashed py-12 text-center`}>
          <h2 className="font-semibold text-ink">No tasks assigned</h2>
          <p className="mt-1 text-sm text-mute">Tasks assigned to you will appear here.</p>
        </div>
      ) : (
        <section className="space-y-3">
          {tasks.map((task) => {
            const checklist = checklistById.get(task.checklist_id);
            const booking = checklist ? bookingById.get(checklist.booking_id) : undefined;
            if (!booking || !checklist) return null;
            const overdue = isTaskOverdue(task.due_date, task.status, today);
            return (
              <article key={task.id} className={cardClass}>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <Link href={`/tasks/${booking.id}`} className="font-bold text-ink hover:text-primary">{task.title}</Link>
                    <p className="mt-1 text-xs text-mute">
                      {getCustomerName(booking) ?? "Event"} · {formatDate(booking.booking_date)} · {booking.shift === "DAY" ? "Day" : "Night"}
                    </p>
                    {task.description ? <p className="mt-2 text-sm text-body">{task.description}</p> : null}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-full px-2.5 py-1 font-semibold ${overdue ? "bg-error/10 text-error" : "bg-surface-card text-body"}`}>
                        {overdue ? "Overdue" : task.due_date ? `Due ${formatDate(task.due_date)}` : "No due date"}
                      </span>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">{taskStatusLabel(task.status)}</span>
                    </div>
                  </div>
                  <form action={updateAssignedTaskStatusAction.bind(null, task.id)} className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`status-${task.id}`}>Update status for {task.title}</label>
                    <select id={`status-${task.id}`} name="status" defaultValue={task.status} className={selectClass}>
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In progress</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                    <button className="min-h-10 rounded-lg bg-ink px-3 text-xs font-semibold text-white hover:bg-charcoal">Save</button>
                  </form>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
