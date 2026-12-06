import express from "express";
import passport, { googleEnabled } from "../config/passport.js";
import { env } from "../config/env.js";
import {
  registerUser,
  loginUser,
  getMe,
  logoutUser,
  googleCallback,
  listUsers,
  setUserActive,
} from "../controllers/auth.controller.js";
import { verifyToken, adminOnly } from "../middlewares/auth.middleware.js";
import { authLimiter } from "../middlewares/rateLimit.middleware.js";

const router = express.Router();

router.post("/register", authLimiter, registerUser);
router.post("/login", authLimiter, loginUser);
router.post("/logout", logoutUser);
router.get("/me", verifyToken, getMe);

// Admin: users list (role filter) aur block/unblock
router.get("/admin/all", verifyToken, adminOnly, listUsers);
router.patch("/admin/:id/status", verifyToken, adminOnly, setUserActive);

const needGoogle = (req, res, next) =>
  googleEnabled
    ? next()
    : res.status(501).json({ message: "Google login is not configured (GOOGLE_* env vars missing)" });

// Frontend ka "Continue with Google" button isi URL par bhejo: <BACKEND>/api/users/google
router.get(
  "/google",
  needGoogle,
  passport.authenticate("google", { scope: ["profile", "email"], session: false })
);

router.get(
  "/google/callback",
  needGoogle,
  passport.authenticate("google", {
    session: false,
    failureRedirect: `${env.clientUrl}${env.googleFailurePath}?error=google_failed`,
  }),
  googleCallback
);

export default router;
