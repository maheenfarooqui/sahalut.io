import crypto from "crypto";
import bcrypt from "bcrypt";
import userModel from "../models/user.model.js";
import { env } from "../config/env.js";
import { ROLES, SELF_SIGNUP_ROLES } from "../config/roles.js";
import { getIO, rooms } from "../socket/io.js";
import { signToken, setAuthCookie, clearAuthCookie } from "../utils/token.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function registerUser(req, res) {
  const username = String(req.body.username || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!username || !email || !password) {
    return res.status(400).json({ message: "username, email and password are required" });
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: "Invalid email address" });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  }

  // Role: default "customer". "provider" khud chun sakta hai.
  // "admin" sirf tab jab sahi ADMIN_SIGNUP_CODE (invite code) diya ho. Role hamesha server decide karta hai.
  const requested = String(req.body.role || ROLES.CUSTOMER).trim().toLowerCase();
  let role;
  if (requested === ROLES.ADMIN) {
    if (!env.adminSignupCode) {
      return res.status(403).json({ message: "Admin signup is disabled" });
    }
    const code = req.body.inviteCode ?? req.body.adminCode ?? "";
    if (!safeEqual(code, env.adminSignupCode)) {
      return res.status(403).json({ message: "Invalid admin invite code" });
    }
    role = ROLES.ADMIN;
  } else if (SELF_SIGNUP_ROLES.includes(requested)) {
    role = requested;
  } else if (requested === "user") {
    role = ROLES.CUSTOMER; // purana frontend "user" bhejta tha
  } else {
    return res
      .status(400)
      .json({ message: `Invalid role. Allowed: ${[...SELF_SIGNUP_ROLES, ROLES.ADMIN].join(", ")}` });
  }

  const exists = await userModel.findOne({ $or: [{ username }, { email }] });
  if (exists) {
    return res.status(409).json({ message: "User Already Exists" });
  }

  const hash = await bcrypt.hash(password, 12);

  const user = await userModel.create({
    username,
    email,
    password: hash,
    role,
    phone: String(req.body.phone || "").trim(),
    area: String(req.body.area || "").trim(),
  });

  const token = signToken(user);
  setAuthCookie(res, token);
  res.status(201).json({ message: "User created successfully", user, token });
}

export async function loginUser(req, res) {
  // email, username ya identifier, teeno mein se kuch bhi chalega
  const identifier = String(
    req.body.identifier || req.body.email || req.body.username || ""
  ).trim();
  const password = String(req.body.password || "");

  if (!identifier || !password) {
    return res.status(400).json({ message: "email/username and password are required" });
  }

  const user = await userModel
    .findOne({ $or: [{ email: identifier.toLowerCase() }, { username: identifier }] })
    .select("+password");

  if (!user) {
    return res.status(401).json({ message: "Invalid credentials" });
  }
  if (!user.password) {
    return res.status(400).json({ message: "This account uses Google login" });
  }
  if (user.isActive === false) {
    return res.status(403).json({ message: "Your account has been blocked. Contact support." });
  }

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = signToken(user);
  setAuthCookie(res, token);
  res.status(200).json({ message: "Login successful", user, token });
}

export async function getMe(req, res) {
  const user = await userModel.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.status(200).json({ user });
}

export function logoutUser(req, res) {
  clearAuthCookie(res);
  res.status(200).json({ message: "Logged out" });
}

// Google login ke baad passport yahan bhejta hai
export function googleCallback(req, res) {
  const token = signToken(req.user);
  setAuthCookie(res, token);

  const url = new URL(env.googleSuccessPath, env.clientUrl);
  if (env.googleRedirectWithToken) url.searchParams.set("token", token);
  res.redirect(url.toString());
}

// ---------------- Admin: users manage karna ----------------

// GET /api/users/admin/all?role=provider&q=ali&page=1&limit=20
export async function listUsers(req, res) {
  const { role, q } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

  const filter = {};
  if (role) {
    if (!Object.values(ROLES).includes(role)) {
      return res.status(400).json({ message: "Invalid role filter" });
    }
    filter.role = role;
  }
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ username: rx }, { email: rx }, { area: rx }];
  }

  const [users, total, counts] = await Promise.all([
    userModel.find(filter).select("-cart").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    userModel.countDocuments(filter),
    userModel.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
  ]);

  res.json({
    users,
    total,
    page,
    pages: Math.ceil(total / limit),
    countsByRole: Object.fromEntries(counts.map((c) => [c._id, c.count])),
  });
}

// PATCH /api/users/admin/:id/status   body: { isActive: false }
export async function setUserActive(req, res) {
  if (typeof req.body.isActive !== "boolean") {
    return res.status(400).json({ message: "isActive (boolean) is required" });
  }
  if (req.params.id === req.user.id) {
    return res.status(400).json({ message: "You cannot block your own account" });
  }
  const user = await userModel.findByIdAndUpdate(
    req.params.id,
    { $set: { isActive: req.body.isActive } },
    { new: true, runValidators: true }
  );
  if (!user) return res.status(404).json({ message: "User not found" });
  // Blocked user ke live sockets bhi foran band
  if (!user.isActive) getIO()?.in(rooms.user(String(user._id))).disconnectSockets(true);
  res.json({ message: `User ${user.isActive ? "activated" : "blocked"}`, user });
}
