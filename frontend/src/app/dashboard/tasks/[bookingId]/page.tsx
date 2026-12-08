"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useAuth } from "@/context/auth-context";
import { getKarachiToday } from "@/lib/karachiDate";
import {
  checklistTaskStatusLabel,
  isChecklistTaskOverdue,
  isChecklistTaskStatus,
} from "@/lib/checklist";
import { STAFF_PERMISSIONS } from "@/lib/permissions";
import {
  ChecklistTask,
  ChecklistTaskStatus,
  checklistApi,
} from "@/services/api/checklist.api";

type TaskFormValue = {
  title: string;
  description: string;
  assignedStaffId: string;
  dueDate: string;
};

const EMPTY_FORM: TaskFormValue = {
  title: "",
  description: "",
  assignedStaffId: "",
  dueDate: "",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi",
  }).format(new Date(`${value}T12:00:00+05:00`));
}

function TaskFields({
  value,
  setValue,
  staff,
  onSubmit,
  onCancel,
  busy,
  submitLabel,
}: {
  value: TaskFormValue;
  setValue: (value: TaskFormValue) => void;
  staff: { id: string; name: string }[];
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel?: () => void;
  busy: boolean;
  submitLabel: string;
}) {
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-xs font-semibold text-[#5c5449]">
        Task title
        <input
          required
          maxLength={160}
          value={value.title}
          onChange={(event) => setValue({ ...value, title: event.target.value })}
          className="w-full rounded-lg border border-[#d6cec3] bg-white px-3 py-2 text-sm text-[#1f2421]"
        />
      </label>
      <label className="space-y-1 text-xs font-semibold text-[#5c5449]">
        Due date
        <input
          type="date"
          value={value.dueDate}
          onChange={(event) => setValue({ ...value, dueDate: event.target.value })}
          className="w-full rounded-lg border border-[#d6cec3] bg-white px-3 py-2 text-sm text-[#1f2421]"
        />
      </label>
      <label className="space-y-1 text-xs font-semibold text-[#5c5449]">
        Assign to
        <select
          value={value.assignedStaffId}
          onChange={(event) => setValue({ ...value, assignedStaffId: event.target.value })}
          className="w-full rounded-lg border border-[#d6cec3] bg-white px-3 py-2 text-sm text-[#1f2421]"
        >
          <option value="">Unassigned</option>
          {staff.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-xs font-semibold text-[#5c5449] sm:col-span-2">
        Description
        <textarea
          rows={2}
          maxLength={2000}
          value={value.description}
          onChange={(event) => setValue({ ...value, description: event.target.value })}
          className="w-full rounded-lg border border-[#d6cec3] bg-white px-3 py-2 text-sm text-[#1f2421]"
        />
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#1e382b] px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Check className="h-4 w-4" />
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-10 rounded-lg border border-[#d6cec3] px-4 text-sm font-semibold text-[#5c5449]"
          >
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}

export default function BookingTasksPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const isOwner = user?.role === "HALL_OWNER";
  const canView = hasPermission(STAFF_PERMISSIONS.MANAGE_EVENT_TASKS);
  const [form, setForm] = useState<TaskFormValue>(EMPTY_FORM);
  const [editForm, setEditForm] = useState<TaskFormValue>(EMPTY_FORM);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  const checklistQuery = useQuery({
    queryKey: ["event-checklist", bookingId],
    queryFn: () => checklistApi.getForBooking(bookingId),
    enabled: canView && Boolean(bookingId),
  });
  const staffQuery = useQuery({
    queryKey: ["task-staff"],
    queryFn: checklistApi.getStaff,
    enabled: canView && isOwner,
  });
  const templatesQuery = useQuery({
    queryKey: ["checklist-templates"],
    queryFn: checklistApi.getTemplates,
    enabled: canView && isOwner,
  });

  const refreshChecklist = () => {
    void queryClient.invalidateQueries({ queryKey: ["event-checklist", bookingId] });
    void queryClient.invalidateQueries({ queryKey: ["event-checklists"] });
    void queryClient.invalidateQueries({ queryKey: ["recent-activity"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      checklistApi.createTask(bookingId, {
        title: form.title.trim(),
        description: form.description.trim(),
        assignedStaffId: form.assignedStaffId || null,
        dueDate: form.dueDate || null,
      }),
    onSuccess: () => {
      setForm(EMPTY_FORM);
      refreshChecklist();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (taskId: string) =>
      checklistApi.updateTask(taskId, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        assignedStaffId: editForm.assignedStaffId || null,
        dueDate: editForm.dueDate || null,
      }),
    onSuccess: () => {
      setEditingTaskId(null);
      refreshChecklist();
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: ChecklistTaskStatus }) =>
      checklistApi.updateTaskStatus(taskId, status),
    onSuccess: refreshChecklist,
  });

  const deleteMutation = useMutation({
    mutationFn: checklistApi.deleteTask,
    onSuccess: refreshChecklist,
  });

  const applyMutation = useMutation({
    mutationFn: () => checklistApi.applyTemplate(bookingId, selectedTemplateId),
    onSuccess: () => {
      refreshChecklist();
      void queryClient.invalidateQueries({ queryKey: ["checklist-templates"] });
    },
  });

  const mutationError = [
    createMutation.error,
    updateMutation.error,
    statusMutation.error,
    deleteMutation.error,
    applyMutation.error,
  ].find((error) => error instanceof Error);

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

  if (checklistQuery.isLoading) {
    return <div className="p-8 text-center text-sm text-[#6c726d]">Loading checklist…</div>;
  }

  if (checklistQuery.error || !checklistQuery.data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
        <p className="flex items-center gap-2 font-semibold">
          <AlertCircle className="h-4 w-4" />
          Could not load this event checklist
        </p>
        <p className="mt-2 text-sm">
          {checklistQuery.error instanceof Error
            ? checklistQuery.error.message
            : "Try refreshing the page."}
        </p>
      </div>
    );
  }

  const checklist = checklistQuery.data.checklist;
  const tasks = checklist.tasks;
  const today = getKarachiToday();
  const staff = staffQuery.data?.staff ?? [];
  const templates = templatesQuery.data?.templates ?? [];

  const startEditing = (task: ChecklistTask) => {
    setEditingTaskId(task.id);
    setEditForm({
      title: task.title,
      description: task.description || "",
      assignedStaffId: task.assignedStaffId || "",
      dueDate: task.dueDate || "",
    });
  };

  const submitCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createMutation.mutate();
  };

  const submitUpdate = (taskId: string) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateMutation.mutate(taskId);
  };

  return (
    <div className="space-y-5">
      <Link
        href="/dashboard/tasks"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#5c5449] hover:text-[#1e382b]"
      >
        <ArrowLeft className="h-4 w-4" />
        All event tasks
      </Link>

      <header className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#7a6f60]">
          {checklist.booking.bookingNumber}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#1f2421]">{checklist.booking.customerName}</h1>
        <p className="mt-1 text-sm text-[#5c5449]">
          {formatDate(checklist.booking.eventDate)} ·{" "}
          {checklist.booking.session === "DAY" ? "Day" : "Night"} · {checklist.booking.hall.name}
        </p>
        <p className="mt-1 text-xs text-[#7a6f60]">{checklist.booking.eventType}</p>
      </header>

      {mutationError ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {mutationError.message}
        </div>
      ) : null}

      {isOwner && tasks.length === 0 && templates.length > 0 ? (
        <section className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4">
          <h2 className="font-semibold text-[#1f2421]">Start from a template</h2>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedTemplateId}
              onChange={(event) => setSelectedTemplateId(event.target.value)}
              className="min-h-10 flex-1 rounded-lg border border-[#d6cec3] bg-white px-3 text-sm"
            >
              <option value="">Choose a checklist template</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedTemplateId || applyMutation.isPending}
              onClick={() => applyMutation.mutate()}
              className="min-h-10 rounded-lg bg-[#1e382b] px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {applyMutation.isPending ? "Applying…" : "Apply template"}
            </button>
          </div>
        </section>
      ) : null}

      {isOwner ? (
        <section className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-[#1f2421]">
            <Plus className="h-4 w-4" />
            Add task
          </h2>
          {staffQuery.error ? (
            <p className="mb-3 text-sm text-rose-700">
              Could not load staff: {staffQuery.error instanceof Error ? staffQuery.error.message : "Try again."}
            </p>
          ) : null}
          <TaskFields
            value={form}
            setValue={setForm}
            staff={staff}
            onSubmit={submitCreate}
            busy={createMutation.isPending}
            submitLabel="Add task"
          />
        </section>
      ) : null}

      {tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#d6cec3] bg-[#faf7f2] p-7 text-center text-sm text-[#6c726d]">
          No tasks in this checklist yet.
        </div>
      ) : (
        <section className="space-y-3">
          {tasks.map((task) => {
            const overdue = isChecklistTaskOverdue(task.dueDate, task.status, today);
            return (
              <article
                key={task.id}
                className="rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-4"
              >
                {editingTaskId === task.id ? (
                  <TaskFields
                    value={editForm}
                    setValue={setEditForm}
                    staff={staff}
                    onSubmit={submitUpdate(task.id)}
                    onCancel={() => setEditingTaskId(null)}
                    busy={updateMutation.isPending}
                    submitLabel="Save changes"
                  />
                ) : (
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <h2 className="font-semibold text-[#1f2421]">{task.title}</h2>
                      {task.description ? (
                        <p className="mt-1 whitespace-pre-wrap text-sm text-[#5c5449]">
                          {task.description}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-[#7a6f60]">
                        {task.assignedStaff?.name
                          ? `Assigned to ${task.assignedStaff.name}`
                          : "Unassigned"}
                        {" · "}
                        {task.dueDate ? `Due ${formatDate(task.dueDate)}` : "No due date"}
                        {task.completedByName ? ` · Completed by ${task.completedByName}` : ""}
                      </p>
                      <span
                        className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          overdue
                            ? "bg-rose-100 text-rose-700"
                            : task.status === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-[#ebe3d7] text-[#5c5449]"
                        }`}
                      >
                        {overdue ? "Overdue" : checklistTaskStatusLabel(task.status)}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        value={task.status}
                        disabled={statusMutation.isPending}
                        onChange={(event) => {
                          const status = event.target.value;
                          if (isChecklistTaskStatus(status)) {
                            statusMutation.mutate({ taskId: task.id, status });
                          }
                        }}
                        aria-label={`Update status for ${task.title}`}
                        className="min-h-10 rounded-lg border border-[#d6cec3] bg-white px-3 text-xs font-semibold text-[#1f2421] disabled:opacity-50"
                      >
                        <option value="PENDING">Pending</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                      {isOwner ? (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditing(task)}
                            aria-label={`Edit ${task.title}`}
                            className="rounded-lg p-2 text-[#5c5449] hover:bg-[#ebe3d7]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete task "${task.title}"?`)) {
                                deleteMutation.mutate(task.id);
                              }
                            }}
                            disabled={deleteMutation.isPending}
                            aria-label={`Delete ${task.title}`}
                            className="rounded-lg p-2 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
