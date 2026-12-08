import api from "./axios";

export type ChecklistTaskStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";

export interface ChecklistTask {
  id: string;
  title: string;
  description: string | null;
  assignedStaffId: string | null;
  assignedStaff: { id: string; name: string } | null;
  dueDate: string | null;
  status: ChecklistTaskStatus;
  completedByName: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistEvent {
  id: string;
  appliedTemplate: { id: string; name: string } | null;
  booking: {
    id: string;
    bookingNumber: string;
    eventDate: string;
    eventType: string;
    status: string;
    customerName: string;
    notes: string | null;
    session: "DAY" | "NIGHT";
    hall: { id: string; name: string; city: string };
  };
  tasks: ChecklistTask[];
}

export interface ChecklistTemplateTask {
  title: string;
  description: string;
  daysBefore: number;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  tasks: ChecklistTemplateTask[];
  createdAt: string;
}

export interface TaskStaff {
  id: string;
  name: string;
}

export const checklistApi = {
  async getEvents() {
    return api.get<{ events: ChecklistEvent[] }>("/tasks");
  },

  async getForBooking(bookingId: string) {
    return api.get<{ checklist: ChecklistEvent }>(`/tasks/bookings/${bookingId}`);
  },

  async getStaff() {
    return api.get<{ staff: TaskStaff[] }>("/tasks/staff");
  },

  async getTemplates() {
    return api.get<{ templates: ChecklistTemplate[] }>("/tasks/templates");
  },

  async createTemplate(data: { name: string; tasks: ChecklistTemplateTask[] }) {
    return api.post<{ template: ChecklistTemplate }>("/tasks/templates", data);
  },

  async deleteTemplate(templateId: string) {
    return api.delete(`/tasks/templates/${templateId}`);
  },

  async createTask(
    bookingId: string,
    data: {
      title: string;
      description: string;
      assignedStaffId: string | null;
      dueDate: string | null;
    }
  ) {
    return api.post<{ task: ChecklistTask }>(`/tasks/bookings/${bookingId}`, data);
  },

  async updateTask(
    taskId: string,
    data: {
      title: string;
      description: string;
      assignedStaffId: string | null;
      dueDate: string | null;
    }
  ) {
    return api.put<{ task: ChecklistTask }>(`/tasks/${taskId}`, data);
  },

  async updateTaskStatus(taskId: string, status: ChecklistTaskStatus) {
    return api.patch<{ task: ChecklistTask }>(`/tasks/${taskId}/status`, { status });
  },

  async deleteTask(taskId: string) {
    return api.delete(`/tasks/${taskId}`);
  },

  async applyTemplate(bookingId: string, templateId: string) {
    return api.post<{ taskCount: number }>(`/tasks/bookings/${bookingId}/apply-template`, {
      templateId,
    });
  },
};
