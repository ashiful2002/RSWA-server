import { Router } from "express";
import { notablePersonalityController } from "./notablePersonality.controller";
import auth from "../../middlewares/auth";
import { USER_ROLE } from "../users/user.constant";

const router = Router();

// Public routes
router.get("/", notablePersonalityController.getAll);
router.get("/home", notablePersonalityController.getHomeFeatured);
router.get("/categories", notablePersonalityController.getCategories);
router.get("/:idOrSlug", notablePersonalityController.getSingle);

// Super Admin & Admin protected CRUD routes
router.post(
  "/",
  auth(USER_ROLE.super_admin, USER_ROLE.admin),
  notablePersonalityController.create
);
router.patch(
  "/:id",
  auth(USER_ROLE.super_admin, USER_ROLE.admin),
  notablePersonalityController.update
);
router.delete(
  "/:id",
  auth(USER_ROLE.super_admin, USER_ROLE.admin),
  notablePersonalityController.remove
);

export const notablePersonalityRoutes = router;
