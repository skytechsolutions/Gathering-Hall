export const taskStatuses = ["PENDING", "IN_PROGRESS", "COMPLETED"] as const;

export type TaskStatus = (typeof taskStatuses)[number];

export function isTaskStatus(value: string): value is TaskStatus {
  return taskStatuses.some((status) => status === value);
}

export function taskStatusLabel(status: TaskStatus): string {
  return status === "IN_PROGRESS" ? "In progress" : status === "COMPLETED" ? "Completed" : "Pending";
}

export function isTaskOverdue(dueDate: string | null, status: TaskStatus, today: string): boolean {
  return Boolean(dueDate && dueDate < today && status !== "COMPLETED");
}

export function localDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
