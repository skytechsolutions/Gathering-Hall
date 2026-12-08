import { z } from "zod";
import { isValidDateString } from "../utils/karachiDate.js";

const taskStatus = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]);

const taskFields = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).nullable(),
  assignedStaffId: z.string().uuid().nullable(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isValidDateString, "Enter a valid due date.")
    .nullable(),
});

export const createChecklistTaskSchema = taskFields;

export const updateChecklistTaskSchema = taskFields;

export const updateChecklistTaskStatusSchema = z.object({
  status: taskStatus,
});

export const createChecklistTemplateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(2000).optional().default(""),
        daysBefore: z.coerce.number().int().min(0).max(365),
      })
    )
    .min(1)
    .max(10),
});

export const applyChecklistTemplateSchema = z.object({
  templateId: z.string().uuid(),
});
