import { Router } from "express";
import { checklistController } from "../controllers/checklist.controller.js";
import { authenticate, requirePermission, requireRole } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  applyChecklistTemplateSchema,
  createChecklistTaskSchema,
  createChecklistTemplateSchema,
  updateChecklistTaskSchema,
  updateChecklistTaskStatusSchema,
} from "../validators/checklist.validator.js";
import { STAFF_PERMISSIONS } from "../utils/permissions.js";

const router = Router();

router.use(
  authenticate,
  requireRole(["HALL_OWNER", "STAFF"]),
  requirePermission(STAFF_PERMISSIONS.MANAGE_EVENT_TASKS)
);

router.get("/", (req, res, next) => checklistController.listEvents(req, res, next));
router.get("/staff", (req, res, next) => checklistController.listStaff(req, res, next));
router.get("/templates", (req, res, next) => checklistController.listTemplates(req, res, next));
router.post(
  "/templates",
  validate(createChecklistTemplateSchema),
  (req, res, next) => checklistController.createTemplate(req, res, next)
);
router.delete("/templates/:templateId", (req, res, next) =>
  checklistController.deleteTemplate(req, res, next)
);

router.get("/bookings/:bookingId", (req, res, next) =>
  checklistController.getChecklist(req, res, next)
);
router.post(
  "/bookings/:bookingId",
  validate(createChecklistTaskSchema),
  (req, res, next) => checklistController.createTask(req, res, next)
);
router.post(
  "/bookings/:bookingId/apply-template",
  validate(applyChecklistTemplateSchema),
  (req, res, next) => checklistController.applyTemplate(req, res, next)
);
router.put(
  "/:taskId",
  validate(updateChecklistTaskSchema),
  (req, res, next) => checklistController.updateTask(req, res, next)
);
router.patch(
  "/:taskId/status",
  validate(updateChecklistTaskStatusSchema),
  (req, res, next) => checklistController.updateTaskStatus(req, res, next)
);
router.delete("/:taskId", (req, res, next) =>
  checklistController.deleteTask(req, res, next)
);

export default router;
