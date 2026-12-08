import type { ChecklistTask, ChecklistTaskStatus } from "@/services/api/checklist.api";

export const CHECKLIST_TASK_STATUSES: ChecklistTaskStatus[] = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
];

export function isChecklistTaskStatus(value: string): value is ChecklistTaskStatus {
  return CHECKLIST_TASK_STATUSES.some((status) => status === value);
}

export function isChecklistTaskOverdue(
  dueDate: string | null,
  status: ChecklistTaskStatus,
  today: string
): boolean {
  return Boolean(dueDate && dueDate < today && status !== "COMPLETED");
}

export function getChecklistProgress(
  tasks: Pick<ChecklistTask, "status" | "dueDate">[],
  today: string
) {
  const completed = tasks.filter((task) => task.status === "COMPLETED").length;
  const pending = tasks.filter((task) => task.status === "PENDING").length;
  const overdue = tasks.filter((task) =>
    isChecklistTaskOverdue(task.dueDate, task.status, today)
  ).length;

  return {
    completed,
    pending,
    overdue,
    percent: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
  };
}

export function checklistTaskStatusLabel(status: ChecklistTaskStatus): string {
  return status === "IN_PROGRESS" ? "In progress" : status === "COMPLETED" ? "Completed" : "Pending";
}
