import { Request, Response, NextFunction } from "express";
import { activityService } from "../services/activity.service.js";
import { apiSuccess } from "../utils/apiResponse.js";

export class ActivityController {
  async listRecent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await activityService.listRecent(req.user!);
      apiSuccess(res, result);
    } catch (error: unknown) {
      next(error);
    }
  }
}

export const activityController = new ActivityController();
