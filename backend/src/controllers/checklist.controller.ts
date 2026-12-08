import { Request, Response, NextFunction } from "express";
import { ChecklistTaskStatus } from "@prisma/client";
import { checklistService } from "../services/checklist.service.js";
import { apiSuccess } from "../utils/apiResponse.js";

export class ChecklistController {
  async listEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.listEvents(req.user!);
      apiSuccess(res, result);
    } catch (error: unknown) {
      next(error);
    }
  }

  async getChecklist(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.getChecklist(req.params.bookingId as string, req.user!);
      apiSuccess(res, result);
    } catch (error: unknown) {
      next(error);
    }
  }

  async listStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.listStaff(req.user!);
      apiSuccess(res, result);
    } catch (error: unknown) {
      next(error);
    }
  }

  async listTemplates(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.listTemplates(req.user!);
      apiSuccess(res, result);
    } catch (error: unknown) {
      next(error);
    }
  }

  async createTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.createTemplate(req.user!, req.body);
      apiSuccess(res, result, "Checklist template created", 201);
    } catch (error: unknown) {
      next(error);
    }
  }

  async deleteTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.deleteTemplate(req.params.templateId as string, req.user!);
      apiSuccess(res, result);
    } catch (error: unknown) {
      next(error);
    }
  }

  async createTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.createTask(
        req.params.bookingId as string,
        req.body,
        req.user!
      );
      apiSuccess(res, result, "Checklist task created", 201);
    } catch (error: unknown) {
      next(error);
    }
  }

  async updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.updateTask(
        req.params.taskId as string,
        req.body,
        req.user!
      );
      apiSuccess(res, result, "Checklist task updated");
    } catch (error: unknown) {
      next(error);
    }
  }

  async updateTaskStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.updateTaskStatus(
        req.params.taskId as string,
        req.body.status as ChecklistTaskStatus,
        req.user!
      );
      apiSuccess(res, result, "Checklist task status updated");
    } catch (error: unknown) {
      next(error);
    }
  }

  async deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.deleteTask(req.params.taskId as string, req.user!);
      apiSuccess(res, result);
    } catch (error: unknown) {
      next(error);
    }
  }

  async applyTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await checklistService.applyTemplate(
        req.params.bookingId as string,
        req.body.templateId as string,
        req.user!
      );
      apiSuccess(res, result, "Checklist template applied");
    } catch (error: unknown) {
      next(error);
    }
  }
}

export const checklistController = new ChecklistController();
