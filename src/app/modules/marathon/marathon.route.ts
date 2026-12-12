import { Router } from "express";
import { marathonController } from "./marathon.controller";
import auth from "../../middlewares/auth";
import { USER_ROLE } from "../users/user.constant";

const router = Router();

// Public routes
router.get("/summary", marathonController.getMarathonSummary);
router.post("/", marathonController.createRegistration);

// Dashboard protected routes
router.get(
  "/",
  auth(USER_ROLE.super_admin, USER_ROLE.admin, USER_ROLE.moderator),
  marathonController.getAllRegistrations
);
router.patch(
  "/settings",
  auth(USER_ROLE.super_admin, USER_ROLE.admin),
  marathonController.updateSettings
);
router.post(
  "/send-email",
  auth(USER_ROLE.super_admin),
  marathonController.sendEmails
);
router.patch(
  "/:id/status",
  auth(USER_ROLE.super_admin, USER_ROLE.admin, USER_ROLE.moderator),
  marathonController.updateRegistrationStatus
);
router.delete(
  "/:id",
  auth(USER_ROLE.super_admin, USER_ROLE.admin),
  marathonController.deleteRegistration
);

export const marathonRoutes = router;
