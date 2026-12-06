import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { ROLES, normalizeRole } from "../config/roles.js";
import userModel from "../models/user.model.js";

function getToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return req.cookies?.token || null; // cookie ya "Authorization: Bearer <token>" dono chalte hain
}

// Token verify karo aur user DB se lao. Role token se NAHI, DB se aata hai,
// taake admin ne role badla ya account block kiya to foran asar ho.
export async function resolveUser(token) {
  const decoded = jwt.verify(token, env.jwtSecret); // invalid/expired par throw karega
  const user = await userModel.findById(decoded.id).select("role isActive username email").lean();
  if (!user || user.isActive === false) return null;
  return {
    id: String(user._id),
    role: normalizeRole(user.role),
    username: user.username,
    email: user.email,
  };
}

// 1) Authentication: login zaroori hai
export async function verifyToken(req, res, next) {
  const token = getToken(req);
  if (!token) {
    return res.status(401).json({ message: "Unauthorized. Please log in." });
  }

  let user;
  try {
    user = await resolveUser(token);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
  if (!user) {
    return res.status(401).json({ message: "Account not found or blocked" });
  }

  req.user = user;
  next();
}

// Login ho to req.user set hoga, warna guest ki tarah aage chala jayega
export async function optionalAuth(req, res, next) {
  const token = getToken(req);
  if (token) {
    try {
      const user = await resolveUser(token);
      if (user) req.user = user;
    } catch {
      /* invalid token ko guest samjho */
    }
  }
  next();
}

// 2) Authorization (RBAC): sirf diye gaye roles allow hain
//    Usage: router.post("/x", verifyToken, authorize("provider", "admin"), handler)
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized. Please log in." });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Forbidden. Requires role: ${allowedRoles.join(" or ")}`,
      });
    }
    next();
  };
}

// Shortcuts
export const adminOnly = authorize(ROLES.ADMIN);
export const customerOnly = authorize(ROLES.CUSTOMER);
export const providerOnly = authorize(ROLES.PROVIDER);

// 3) Ownership: resource load karo aur check karo ke yeh isi user ka hai (admin ko hamesha ijazat).
//    Usage:
//      router.get("/:id", verifyToken,
//        checkOwnership({ model: Booking, ownerFields: ["customer", "provider"] }),
//        handler)            // handler mein req.resource mil jayega
export function checkOwnership({ model, ownerFields = ["user"], param = "id", allowAdmin = true }) {
  return async (req, res, next) => {
    const id = req.params[param];
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid ID" });
    }

    const doc = await model.findById(id);
    if (!doc) {
      return res.status(404).json({ message: `${model.modelName} not found` });
    }

    const isAdmin = allowAdmin && req.user.role === ROLES.ADMIN;
    const isOwner = ownerFields.some((field) => {
      const value = doc.get(field);
      const ownerId = value?._id ?? value; // populated ho ya sirf ObjectId
      return ownerId && String(ownerId) === req.user.id;
    });

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: "Forbidden. You do not own this resource." });
    }

    req.resource = doc;
    next();
  };
}

// Helper: controller ke andar ownership check karni ho to
export function isOwnerOrAdmin(user, ownerId) {
  return user?.role === ROLES.ADMIN || String(ownerId) === String(user?.id);
}
