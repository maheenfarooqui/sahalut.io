import express from "express";
import { getDashboard, exportBookingsCsv, exportPaymentsCsv } from "../controllers/admin.controller.js";
import { verifyToken, adminOnly } from "../middlewares/auth.middleware.js";

const router = express.Router();
router.use(verifyToken, adminOnly); // poora router sirf admin

router.get("/dashboard", getDashboard);
router.get("/reports/bookings.csv", exportBookingsCsv);
router.get("/reports/payments.csv", exportPaymentsCsv);

export default router;
