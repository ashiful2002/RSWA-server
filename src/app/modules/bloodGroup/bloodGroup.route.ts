import { Router } from "express";
import auth from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { USER_ROLE } from "../users/user.constant";
import { bloodGroupController } from "./bloodGroup.controller";
import { bloodGroupValidation } from "./bloodGroup.validation";

const router = Router();

// Public route to view donors
router.get("/", bloodGroupController.getBloodGroups);

// Public-safe route to autofill name & blood group by phone (e.g. Marathon form)
router.get("/public-lookup-phone", bloodGroupController.publicLookupDonorByPhone);

// Authenticated route to lookup existing donor by phone number for profile autofill
router.get(
  "/lookup-phone",
  auth(
    USER_ROLE.super_admin,
    USER_ROLE.admin,
    USER_ROLE.moderator,
    USER_ROLE.donor
  ),
  bloodGroupController.lookupDonorByPhone
);

// Public route to submit blood donor form
router.post(
  "/",
  validateRequest(bloodGroupValidation.createBloodGroupValidationSchema),
  bloodGroupController.createBloodGroup
);

// Update donor details (Super Admin, Admin & Moderator)
router.put(
  "/:id",
  auth(USER_ROLE.super_admin, USER_ROLE.admin, USER_ROLE.moderator),
  validateRequest(bloodGroupValidation.updateBloodGroupValidationSchema),
  bloodGroupController.updateBloodGroup
);

// Delete donor (Super Admin & Admin)
router.delete(
  "/:id",
  auth(USER_ROLE.super_admin, USER_ROLE.admin),
  bloodGroupController.deleteBloodGroup
);

export const bloodGroupRoutes = router;
