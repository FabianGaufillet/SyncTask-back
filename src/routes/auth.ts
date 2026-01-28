import { Router } from "express";
import * as authController from "../controllers/authController.js";
import { requireValidSession } from "../middlewares/sessionGuard.js";

const router = Router();

router.post("/login", authController.login);
router.post("/register", authController.register);
router.post("/logout", requireValidSession, authController.logout);
router.delete("/me", requireValidSession, authController.deleteAccount);

export default router;
