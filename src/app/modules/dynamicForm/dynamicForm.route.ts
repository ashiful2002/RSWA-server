import { Router } from "express";
import auth from "../../middlewares/auth";
import { USER_ROLE } from "../users/user.constant";
import { dynamicFormController } from "./dynamicForm.controller";

const router = Router();

// Public routes
router.get("/public/:slug", dynamicFormController.getPublicForm);
router.post("/public/:slug/submit", dynamicFormController.submitPublicForm);

// Super Admin protected routes
router.get(
  "/",
  auth(USER_ROLE.super_admin),
  dynamicFormController.listForms
);
router.post(
  "/",
  auth(USER_ROLE.super_admin),
  dynamicFormController.createForm
);
router.patch(
  "/:id",
  auth(USER_ROLE.super_admin),
  dynamicFormController.updateForm
);
router.delete(
  "/:id",
  auth(USER_ROLE.super_admin),
  dynamicFormController.deleteForm
);

router.get(
  "/:id/submissions",
  auth(USER_ROLE.super_admin),
  dynamicFormController.getSubmissions
);
router.patch(
  "/:id/submissions/:subId/status",
  auth(USER_ROLE.super_admin),
  dynamicFormController.updateSubmissionStatus
);
router.delete(
  "/:id/submissions/:subId",
  auth(USER_ROLE.super_admin),
  dynamicFormController.deleteSubmission
);
router.post(
  "/:id/send-email",
  auth(USER_ROLE.super_admin),
  dynamicFormController.sendEmails
);

export const dynamicFormRoutes = router;
