"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useAuth } from "@/context/auth-context";
import { STAFF_PERMISSIONS } from "@/lib/permissions";
import { ChecklistTemplateTask, checklistApi } from "@/services/api/checklist.api";

const EMPTY_TASK: ChecklistTemplateTask = { title: "", description: "", daysBefore: 0 };

export default function ChecklistTemplatesPage() {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission(STAFF_PERMISSIONS.MANAGE_EVENT_TASKS);
  const isOwner = user?.role === "HALL_OWNER";
  const [name, setName] = useState("");
  const [tasks, setTasks] = useState<ChecklistTemplateTask[]>([{ ...EMPTY_TASK }]);

  const templatesQuery = useQuery({
    queryKey: ["checklist-templates"],
    queryFn: checklistApi.getTemplates,
    enabled: canView && isOwner,
  });
  const createMutation = useMutation({
    mutationFn: () =>
      checklistApi.createTemplate({
        name: name.trim(),
        tasks: tasks.map((task) => ({
          ...task,
          title: task.title.trim(),
          description: task.description.trim(),
        })),
      }),
    onSuccess: () => {
      setName("");
      setTasks([{ ...EMPTY_TASK }]);
      void queryClient.invalidateQueries({ queryKey: ["checklist-templates"] });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: checklistApi.deleteTemplate,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["checklist-templates"] });
    },
  });

  if (!canView) {
    return (
      <PermissionGuard
        required={STAFF_PERMISSIONS.MANAGE_EVENT_TASKS}
        title="Event task access restricted"
      >
        {null}
      </PermissionGuard>
    );
  }

  if (user && !isOwner) {
    return (
      <div className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-6">
        <h1 className="text-xl font-bold text-[#1f2421]">Templates are owner-managed</h1>
        <p className="mt-1 text-sm text-[#6c726d]">
          Ask your hall owner to manage checklist templates.
        </p>
      </div>
    );
  }

  const updateTask = (index: number, patch: Partial<ChecklistTemplateTask>) => {
    setTasks((current) =>
      current.map((task, taskIndex) =>
        taskIndex === index ? { ...task, ...patch } : task
      )
    );
  };

  const formError = createMutation.error || deleteMutation.error;

  return (
    <div className="space-y-5">
      <Link
        href="/dashboard/tasks"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#5c5449] hover:text-[#1e382b]"
      >
        <ArrowLeft className="h-4 w-4" />
        All event tasks
      </Link>

      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#7a6f60]">
          Event operations
        </p>
        <h1 className="text-2xl font-bold text-[#1f2421]">Checklist templates</h1>
        <p className="text-sm text-[#6c726d]">
          Reuse task lists when preparing confirmed events.
        </p>
      </header>

      {formError instanceof Error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {formError.message}
        </div>
      ) : null}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          createMutation.mutate();
        }}
        className="space-y-4 rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4"
      >
        <label className="block space-y-1 text-xs font-semibold text-[#5c5449]">
          Template name
          <input
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-lg border border-[#d6cec3] bg-white px-3 py-2 text-sm text-[#1f2421]"
          />
        </label>

        <div className="space-y-3">
          {tasks.map((task, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-xl border border-[#e5ded4] bg-white p-3 sm:grid-cols-2"
            >
              <label className="space-y-1 text-xs font-semibold text-[#5c5449]">
                Task {index + 1}
                <input
                  required
                  maxLength={160}
                  value={task.title}
                  onChange={(event) => updateTask(index, { title: event.target.value })}
                  className="w-full rounded-lg border border-[#d6cec3] px-3 py-2 text-sm text-[#1f2421]"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#5c5449]">
                Due days before event
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={task.daysBefore}
                  onChange={(event) =>
                    updateTask(index, { daysBefore: Number(event.target.value) })
                  }
                  className="w-full rounded-lg border border-[#d6cec3] px-3 py-2 text-sm text-[#1f2421]"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold text-[#5c5449] sm:col-span-2">
                Description
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={task.description}
                  onChange={(event) => updateTask(index, { description: event.target.value })}
                  className="w-full rounded-lg border border-[#d6cec3] px-3 py-2 text-sm text-[#1f2421]"
                />
              </label>
              {tasks.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setTasks((current) => current.filter((_, i) => i !== index))}
                  className="inline-flex items-center gap-2 justify-self-start text-xs font-semibold text-rose-700"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove task
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={tasks.length >= 10}
            onClick={() => setTasks((current) => [...current, { ...EMPTY_TASK }])}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#d6cec3] px-4 text-sm font-semibold text-[#5c5449] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add task
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending || !name.trim() || tasks.some((task) => !task.title.trim())}
            className="min-h-10 rounded-lg bg-[#1e382b] px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {createMutation.isPending ? "Saving…" : "Save template"}
          </button>
        </div>
      </form>

      {templatesQuery.isLoading ? (
        <p className="text-sm text-[#6c726d]">Loading templates…</p>
      ) : templatesQuery.error ? (
        <p role="alert" className="text-sm text-rose-700">
          {templatesQuery.error instanceof Error
            ? templatesQuery.error.message
            : "Could not load templates."}
        </p>
      ) : templatesQuery.data?.templates.length ? (
        <section className="space-y-3">
          {templatesQuery.data.templates.map((template) => (
            <article
              key={template.id}
              className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-[#1f2421]">{template.name}</h2>
                  <p className="mt-1 text-xs text-[#7a6f60]">
                    {template.tasks.length} task{template.tasks.length === 1 ? "" : "s"}
                  </p>
                  <ul className="mt-3 space-y-1 text-sm text-[#5c5449]">
                    {template.tasks.map((task, index) => (
                      <li key={`${template.id}-${index}`}>
                        {task.title} · {task.daysBefore} day{task.daysBefore === 1 ? "" : "s"} before
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete checklist template "${template.name}"?`)) {
                      deleteMutation.mutate(template.id);
                    }
                  }}
                  disabled={deleteMutation.isPending}
                  aria-label={`Delete ${template.name}`}
                  className="rounded-lg p-2 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#d6cec3] bg-[#faf7f2] p-7 text-center text-sm text-[#6c726d]">
          No templates yet.
        </div>
      )}
    </div>
  );
}
