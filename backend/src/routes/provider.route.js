import express from "express";
import {
  applyAsProvider,
  getMyProviderProfile,
  updateMyProviderProfile,
  listVerifiedProviders,
  listCategories,
  getVerifiedProvider,
  listApplications,
  getApplication,
  verifyProvider,
  rejectProvider,
} from "../controllers/provider.controller.js";
import { verifyToken, adminOnly, providerOnly } from "../middlewares/auth.middleware.js";
import { uploadDocuments } from "../middlewares/upload.middleware.js";
import { listProviderReviews } from "../controllers/review.controller.js";
import { getAvailability, setMyAvailability } from "../controllers/availability.controller.js";

const router = express.Router();

// Provider (sirf role=provider)
router.post("/apply", verifyToken, providerOnly, uploadDocuments, applyAsProvider);
router.get("/me", verifyToken, providerOnly, getMyProviderProfile);
router.patch("/me", verifyToken, providerOnly, updateMyProviderProfile);
router.put("/me/availability", verifyToken, providerOnly, setMyAvailability);

// Admin
router.get("/admin/applications", verifyToken, adminOnly, listApplications);
router.get("/admin/:id", verifyToken, adminOnly, getApplication);
router.patch("/admin/:id/verify", verifyToken, adminOnly, verifyProvider);
router.patch("/admin/:id/reject", verifyToken, adminOnly, rejectProvider);

// Public (customers / guests): sirf verified providers
router.get("/", listVerifiedProviders);
router.get("/categories", listCategories);
router.get("/:id/reviews", listProviderReviews);
router.get("/:id/availability", getAvailability);
router.get("/:id", getVerifiedProvider); // last mein, taake "/me" waghera isse match na hon

export default router;
