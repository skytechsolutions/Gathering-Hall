import { Router } from "express";
import { activityController } from "../controllers/activity.controller.js";
import { authenticate, requirePermission, requireRole } from "../middlewares/auth.middleware.js";
import { STAFF_PERMISSIONS } from "../utils/permissions.js";

const router = Router();

router.use(
  authenticate,
  requireRole(["HALL_OWNER", "STAFF"]),
  requirePermission(STAFF_PERMISSIONS.MANAGE_BOOKINGS)
);

router.get("/", (req, res, next) => activityController.listRecent(req, res, next));

export default router;
