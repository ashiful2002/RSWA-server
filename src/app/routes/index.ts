import { Router } from "express";
import { userRoutes } from "../modules/users/user.route";
import { bloodGroupRoutes } from "../modules/bloodGroup/bloodGroup.route";
import { statsRoutes } from "../modules/stats/stats.route";
import { projectRoutes } from "../modules/project/project.route";
import { studentAwardRoutes } from "../modules/studentAward/studentAward.route";
import { committeeRoutes } from "../modules/committee/committee.route";
import { marathonRoutes } from "../modules/marathon/marathon.route";
import { notablePersonalityRoutes } from "../modules/notablePersonality/notablePersonality.route";
import { dynamicFormRoutes } from "../modules/dynamicForm/dynamicForm.route";

const router = Router();

interface IModuleRoute {
  path: string;
  route: Router;
}

const moduleRoutes: IModuleRoute[] = [
  { path: "/users", route: userRoutes },
  { path: "/blood-group", route: bloodGroupRoutes },
  { path: "/stats", route: statsRoutes },
  { path: "/projects", route: projectRoutes },
  { path: "/student-award", route: studentAwardRoutes },
  { path: "/committee", route: committeeRoutes },
  { path: "/marathon", route: marathonRoutes },
  { path: "/notable-personalities", route: notablePersonalityRoutes },
  { path: "/forms", route: dynamicFormRoutes },
];

moduleRoutes.forEach((r) => router.use(r.path, r.route));

export default router;
