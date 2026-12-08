import { BookingStatus, ChecklistTaskStatus, Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import { AuthPayload } from "../types/user.types.js";
import { getEffectiveOwnerId } from "../utils/permissions.js";

type TaskFields = {
  title: string;
  description: string | null;
  assignedStaffId: string | null;
  dueDate: string | null;
};

type TemplateTask = {
  title: string;
  description: string;
  daysBefore: number;
};

const checklistInclude = {
  booking: {
    select: {
      id: true,
      bookingNumber: true,
      eventDate: true,
      eventType: true,
      status: true,
      customerName: true,
      notes: true,
      hall: { select: { id: true, name: true, city: true } },
    },
  },
  tasks: {
    include: {
      assignedStaff: { select: { id: true, name: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
  },
  appliedTemplate: { select: { id: true, name: true } },
} satisfies Prisma.EventChecklistInclude;

function getTaskOwnerId(user: AuthPayload): string {
  if (user.role !== "HALL_OWNER" && user.role !== "STAFF") {
    throw new Error("Only hall owners and staff can access event tasks.");
  }
  return getEffectiveOwnerId(user);
}

function dateOnly(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

function mapTask<T extends { dueDate: Date | null }>(task: T) {
  return {
    ...task,
    dueDate: dateOnly(task.dueDate),
  };
}

function parseTemplateTasks(value: Prisma.JsonValue): TemplateTask[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 10) {
    throw new Error("Checklist template contains no valid tasks.");
  }

  return value.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Checklist template contains an invalid task.");
    }

    const title = typeof item.title === "string" ? item.title.trim() : "";
    const description = typeof item.description === "string" ? item.description.trim() : "";
    const daysBefore = Number(item.daysBefore);

    if (
      !title ||
      title.length > 160 ||
      description.length > 2000 ||
      !Number.isInteger(daysBefore) ||
      daysBefore < 0 ||
      daysBefore > 365
    ) {
      throw new Error("Checklist template contains an invalid task.");
    }

    return { title, description, daysBefore };
  });
}

export class ChecklistService {
  private async getConfirmedBooking(bookingId: string, user: AuthPayload) {
    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        status: BookingStatus.CONFIRMED,
        isDeleted: false,
        hall: { ownerId: getTaskOwnerId(user) },
      },
      select: {
        id: true,
        eventDate: true,
        hall: { select: { ownerId: true } },
      },
    });

    if (!booking) {
      throw new Error("Confirmed event not found.");
    }
    return booking;
  }

  private async assertAssignedStaff(staffId: string | null | undefined, ownerId: string) {
    if (!staffId) return null;

    const staff = await prisma.user.findFirst({
      where: {
        id: staffId,
        ownerId,
        isStaff: true,
        isActive: true,
      },
      select: { id: true },
    });
    if (!staff) {
      throw new Error("Tasks can only be assigned to active staff for this hall.");
    }
    return staff.id;
  }

  private async logActivity(
    tx: Prisma.TransactionClient,
    user: AuthPayload,
    action: string,
    details: Prisma.InputJsonObject
  ) {
    await tx.auditLog.create({
      data: { userId: user.userId, action, details },
    });
  }

  async listEvents(user: AuthPayload) {
    const ownerId = getTaskOwnerId(user);
    const where: Prisma.EventChecklistWhereInput = {
      booking: {
        status: BookingStatus.CONFIRMED,
        isDeleted: false,
        hall: { ownerId },
      },
    };

    if (user.role === "STAFF") {
      where.tasks = { some: { assignedStaffId: user.userId } };
    }

    const checklists = await prisma.eventChecklist.findMany({
      where,
      include: {
        ...checklistInclude,
        tasks: {
          ...checklistInclude.tasks,
          ...(user.role === "STAFF" ? { where: { assignedStaffId: user.userId } } : {}),
        },
      },
      orderBy: { booking: { eventDate: "asc" } },
    });

    return {
      events: checklists.map((checklist) => ({
        id: checklist.id,
        appliedTemplate: checklist.appliedTemplate,
        booking: {
          ...checklist.booking,
          session: checklist.booking.notes?.includes("[SESSION:NIGHT]") ? "NIGHT" : "DAY",
        },
        tasks: checklist.tasks.map(mapTask),
      })),
    };
  }

  async getChecklist(bookingId: string, user: AuthPayload) {
    await this.getConfirmedBooking(bookingId, user);
    const checklist = await prisma.eventChecklist.upsert({
      where: { bookingId },
      update: {},
      create: { bookingId },
      select: { id: true },
    });

    if (
      user.role === "STAFF" &&
      !(await prisma.checklistTask.count({
        where: { checklistId: checklist.id, assignedStaffId: user.userId },
      }))
    ) {
      throw new Error("No tasks are assigned to you for this event.");
    }

    const checklistWithTasks = await prisma.eventChecklist.findUniqueOrThrow({
      where: { id: checklist.id },
      include: {
        ...checklistInclude,
        tasks: {
          ...checklistInclude.tasks,
          ...(user.role === "STAFF" ? { where: { assignedStaffId: user.userId } } : {}),
        },
      },
    });

    return {
      checklist: {
        id: checklistWithTasks.id,
        appliedTemplate: checklistWithTasks.appliedTemplate,
        booking: {
          ...checklistWithTasks.booking,
          session: checklistWithTasks.booking.notes?.includes("[SESSION:NIGHT]") ? "NIGHT" : "DAY",
        },
        tasks: checklistWithTasks.tasks.map(mapTask),
      },
    };
  }

  async listStaff(user: AuthPayload) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can assign event tasks.");
    }
    const ownerId = getTaskOwnerId(user);
    const staff = await prisma.user.findMany({
      where: { ownerId, isStaff: true, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    return { staff };
  }

  async listTemplates(user: AuthPayload) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can manage checklist templates.");
    }
    const templates = await prisma.checklistTemplate.findMany({
      where: { ownerId: user.userId },
      orderBy: { name: "asc" },
    });
    return { templates };
  }

  async createTemplate(
    user: AuthPayload,
    data: { name: string; tasks: TemplateTask[] }
  ) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can manage checklist templates.");
    }

    try {
      const template = await prisma.$transaction(async (tx) => {
        const created = await tx.checklistTemplate.create({
          data: {
            ownerId: user.userId,
            createdById: user.userId,
            name: data.name,
            tasks: data.tasks,
          },
        });
        await this.logActivity(tx, user, "CHECKLIST_TEMPLATE_CREATED", {
          templateId: created.id,
          name: created.name,
        });
        return created;
      });
      return { template };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new Error("A checklist template with this name already exists.");
      }
      throw error;
    }
  }

  async deleteTemplate(templateId: string, user: AuthPayload) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can manage checklist templates.");
    }
    const template = await prisma.checklistTemplate.findFirst({
      where: { id: templateId, ownerId: user.userId },
      select: { id: true, name: true },
    });
    if (!template) throw new Error("Checklist template not found.");

    await prisma.$transaction(async (tx) => {
      await tx.checklistTemplate.delete({ where: { id: templateId } });
      await this.logActivity(tx, user, "CHECKLIST_TEMPLATE_DELETED", {
        templateId,
        name: template.name,
      });
    });
    return { message: "Checklist template deleted." };
  }

  async createTask(bookingId: string, data: TaskFields, user: AuthPayload) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can create or edit event tasks.");
    }
    const booking = await this.getConfirmedBooking(bookingId, user);
    const assignedStaffId = await this.assertAssignedStaff(data.assignedStaffId, booking.hall.ownerId);
    const checklist = await prisma.eventChecklist.upsert({
      where: { bookingId },
      update: {},
      create: { bookingId },
      select: { id: true },
    });

    const task = await prisma.$transaction(async (tx) => {
      const created = await tx.checklistTask.create({
        data: {
          checklistId: checklist.id,
          title: data.title,
          description: data.description || null,
          assignedStaffId,
          dueDate: data.dueDate ? new Date(`${data.dueDate}T00:00:00.000Z`) : null,
          createdById: user.userId,
        },
        include: { assignedStaff: { select: { id: true, name: true } } },
      });
      await this.logActivity(tx, user, "CHECKLIST_TASK_CREATED", {
        bookingId,
        taskId: created.id,
        title: created.title,
      });
      return created;
    });

    return { task: mapTask(task) };
  }

  async updateTask(taskId: string, data: TaskFields, user: AuthPayload) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can create or edit event tasks.");
    }
    const existing = await prisma.checklistTask.findFirst({
      where: {
        id: taskId,
        checklist: {
          booking: {
            status: BookingStatus.CONFIRMED,
            isDeleted: false,
            hall: { ownerId: user.userId },
          },
        },
      },
      include: { checklist: { select: { bookingId: true } } },
    });
    if (!existing) throw new Error("Checklist task not found.");
    const assignedStaffId = await this.assertAssignedStaff(data.assignedStaffId, user.userId);

    const task = await prisma.$transaction(async (tx) => {
      const updated = await tx.checklistTask.update({
        where: { id: taskId },
        data: {
          title: data.title,
          description: data.description || null,
          assignedStaffId,
          dueDate: data.dueDate ? new Date(`${data.dueDate}T00:00:00.000Z`) : null,
        },
        include: { assignedStaff: { select: { id: true, name: true } } },
      });
      await this.logActivity(tx, user, "CHECKLIST_TASK_UPDATED", {
        bookingId: existing.checklist.bookingId,
        taskId,
        title: updated.title,
      });
      return updated;
    });
    return { task: mapTask(task) };
  }

  async updateTaskStatus(taskId: string, status: ChecklistTaskStatus, user: AuthPayload) {
    const task = await prisma.checklistTask.findFirst({
      where: {
        id: taskId,
        checklist: {
          booking: {
            status: BookingStatus.CONFIRMED,
            isDeleted: false,
            hall: { ownerId: getTaskOwnerId(user) },
          },
        },
      },
      include: { checklist: { select: { bookingId: true } } },
    });
    if (!task) throw new Error("Checklist task not found.");
    if (user.role === "STAFF" && task.assignedStaffId !== user.userId) {
      throw new Error("You can only update tasks assigned to you.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.checklistTask.update({
        where: { id: taskId },
        data: {
          status,
          completedById: status === ChecklistTaskStatus.COMPLETED ? user.userId : null,
          completedByName: status === ChecklistTaskStatus.COMPLETED ? user.name : null,
          completedAt: status === ChecklistTaskStatus.COMPLETED ? new Date() : null,
        },
        include: { assignedStaff: { select: { id: true, name: true } } },
      });
      await this.logActivity(tx, user, "CHECKLIST_TASK_STATUS_UPDATED", {
        bookingId: task.checklist.bookingId,
        taskId,
        status,
      });
      return result;
    });
    return { task: mapTask(updated) };
  }

  async deleteTask(taskId: string, user: AuthPayload) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can delete event tasks.");
    }
    const task = await prisma.checklistTask.findFirst({
      where: {
        id: taskId,
        checklist: {
          booking: {
            status: BookingStatus.CONFIRMED,
            isDeleted: false,
            hall: { ownerId: user.userId },
          },
        },
      },
      include: { checklist: { select: { bookingId: true } } },
    });
    if (!task) throw new Error("Checklist task not found.");

    await prisma.$transaction(async (tx) => {
      await tx.checklistTask.delete({ where: { id: taskId } });
      await this.logActivity(tx, user, "CHECKLIST_TASK_DELETED", {
        bookingId: task.checklist.bookingId,
        taskId,
        title: task.title,
      });
    });
    return { message: "Checklist task deleted." };
  }

  async applyTemplate(bookingId: string, templateId: string, user: AuthPayload) {
    if (user.role !== "HALL_OWNER") {
      throw new Error("Only hall owners can apply checklist templates.");
    }
    const booking = await this.getConfirmedBooking(bookingId, user);
    const template = await prisma.checklistTemplate.findFirst({
      where: { id: templateId, ownerId: user.userId },
    });
    if (!template) throw new Error("Checklist template not found.");
    const templateTasks = parseTemplateTasks(template.tasks);
    const checklist = await prisma.eventChecklist.upsert({
      where: { bookingId },
      update: {},
      create: { bookingId },
      select: { id: true },
    });

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM event_checklists WHERE id = ${checklist.id} FOR UPDATE`;
      const existingCount = await tx.checklistTask.count({
        where: { checklistId: checklist.id },
      });
      if (existingCount > 0) {
        throw new Error("A template can only be applied to an empty checklist.");
      }

      const created = await tx.checklistTask.createMany({
        data: templateTasks.map((item) => {
          const dueDate = new Date(`${booking.eventDate}T00:00:00.000Z`);
          dueDate.setUTCDate(dueDate.getUTCDate() - item.daysBefore);
          return {
            checklistId: checklist.id,
            title: item.title,
            description: item.description || null,
            dueDate,
            createdById: user.userId,
          };
        }),
      });
      await tx.eventChecklist.update({
        where: { id: checklist.id },
        data: { appliedTemplateId: templateId },
      });
      await this.logActivity(tx, user, "CHECKLIST_TEMPLATE_APPLIED", {
        bookingId,
        templateId,
        taskCount: created.count,
      });
      return created.count;
    });

    return { taskCount: result };
  }
}

export const checklistService = new ChecklistService();
