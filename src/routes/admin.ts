import { Router } from "express";
import { Role } from "../models/User.js";
import { protectRoute, restrictRouteTo } from "../middlewares/auth.js";
import {
  getAppSettings,
  updateAppSettings,
} from "../controllers/admin/settings.js";

const router = Router();

router.use(protectRoute, restrictRouteTo(Role.Admin));

router.route("/settings").get(getAppSettings).patch(updateAppSettings);

export default router;
