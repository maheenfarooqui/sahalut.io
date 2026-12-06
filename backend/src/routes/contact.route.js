import express from "express";
import {
  createContact,
  getContacts,
  updateContactStatus,
} from "../controllers/contact.controller.js";
import { verifyToken, optionalAuth, adminOnly } from "../middlewares/auth.middleware.js";

const router = express.Router();

// Guest bhi bhej sakta hai, login ho to user attach ho jata hai
router.post("/", optionalAuth, createContact);

router.get("/", verifyToken, adminOnly, getContacts);
router.patch("/:id/status", verifyToken, adminOnly, updateContactStatus);

export default router;
