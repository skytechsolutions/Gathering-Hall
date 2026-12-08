import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createChecklistTemplateAction, deleteChecklistTemplateAction } from "@/lib/tasks/actions";

type TemplateTask = { title: string; description: string; daysBefore: number };
type TemplateRow = { id: string; name: string; tasks: TemplateTask[]; created_at: string };

const inputClass = "w-full rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/10";

export default async function ChecklistTemplatesPage() {
  await requireRole(["ADMIN"]);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("checklist_templates")
    .select("id, name, tasks, created_at")
    .order("name", { ascending: true });
  if (error) throw new Error(`Could not load checklist templates: ${error.message}`);
  const templates = (data ?? []) as TemplateRow[];

  return (
    <div className="space-y-6">
      <header>
        <Link href="/tasks" className="text-sm font-semibold text-primary hover:underline">← Back to event checklists</Link>
        <p className="mt-4 text-sm font-medium text-mute">Reusable event setup</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Checklist templates</h1>
        <p className="mt-1 text-sm text-mute">Save standard tasks and due-date offsets, then apply them to an empty confirmed event checklist.</p>
      </header>

      <section className="rounded-2xl border border-hairline bg-canvas p-4 shadow-sm sm:rounded-3xl sm:p-6">
        <h2 className="text-lg font-bold text-ink">Create a template</h2>
        <form action={createChecklistTemplateAction} className="mt-4 space-y-4">
          <div className="max-w-xl">
            <label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-body">Template name</label>
            <input id="name" name="name" required maxLength={120} className={inputClass} placeholder="e.g. Wedding event setup" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 10 }, (_, index) => {
              const taskNumber = index + 1;
              return (
                <fieldset key={taskNumber} className="grid gap-3 rounded-xl border border-hairline-soft p-3 sm:grid-cols-[minmax(12rem,1fr)_minmax(12rem,1.3fr)_9rem] sm:items-end">
                  <legend className="px-1 text-xs font-semibold text-mute">Task {taskNumber}</legend>
                  <div>
                    <label htmlFor={`taskTitle${taskNumber}`} className="mb-1.5 block text-xs font-semibold text-body">Title</label>
                    <input id={`taskTitle${taskNumber}`} name={`taskTitle${taskNumber}`} maxLength={160} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor={`taskDescription${taskNumber}`} className="mb-1.5 block text-xs font-semibold text-body">Description</label>
                    <input id={`taskDescription${taskNumber}`} name={`taskDescription${taskNumber}`} maxLength={2000} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor={`daysBefore${taskNumber}`} className="mb-1.5 block text-xs font-semibold text-body">Due days before event</label>
                    <input id={`daysBefore${taskNumber}`} name={`daysBefore${taskNumber}`} type="number" min="0" max="365" className={inputClass} placeholder="0" />
                  </div>
                </fieldset>
              );
            })}
          </div>
          <p className="text-xs text-mute">Add at least one task. Due dates are calculated relative to the event date; staff assignments can be made after applying the template.</p>
          <button type="submit" className="min-h-11 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-pressed sm:w-auto">
            Save template
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold text-ink">Saved templates</h2>
          <p className="mt-1 text-sm text-mute">{templates.length} {templates.length === 1 ? "template" : "templates"}</p>
        </div>
        {templates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-hairline bg-canvas px-5 py-10 text-center text-sm text-mute">
            No checklist templates yet.
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {templates.map((template) => (
              <article key={template.id} className="rounded-2xl border border-hairline bg-canvas p-4 shadow-sm sm:rounded-3xl sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-ink">{template.name}</h3>
                    <p className="mt-1 text-xs text-mute">{template.tasks.length} tasks · created {new Date(template.created_at).toLocaleDateString()}</p>
                  </div>
                  <form action={deleteChecklistTemplateAction.bind(null, template.id)}>
                    <button type="submit" className="rounded-lg border border-error/20 px-3 py-2 text-xs font-semibold text-error hover:bg-error/5">Delete</button>
                  </form>
                </div>
                <ul className="mt-4 space-y-2 border-t border-hairline-soft pt-3">
                  {template.tasks.map((task, index) => (
                    <li key={`${template.id}-${index}`} className="flex items-start justify-between gap-3 text-sm">
                      <span className="font-medium text-body">{task.title}</span>
                      <span className="shrink-0 text-xs text-mute">{task.daysBefore === 0 ? "Event day" : `${task.daysBefore} days before`}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
