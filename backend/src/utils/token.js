import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: "7d",
  });
}

// Frontend alag domain par ho (Vercel + Vercel) to sameSite "none" + secure chahiye
export const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? "none" : "lax",
  maxAge: SEVEN_DAYS,
};

export function setAuthCookie(res, token) {
  res.cookie("token", token, cookieOptions);
}

export function clearAuthCookie(res) {
  const { maxAge, ...opts } = cookieOptions;
  res.clearCookie("token", opts);
}
