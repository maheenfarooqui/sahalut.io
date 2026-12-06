import express from "express";
import { payForBooking, getReceipt, listPayments } from "../controllers/payment.controller.js";
import { verifyToken, customerOnly } from "../middlewares/auth.middleware.js";

const router = express.Router();
router.use(verifyToken);

router.get("/", listPayments);
router.post("/bookings/:id/pay", customerOnly, payForBooking);
router.get("/bookings/:id/receipt", getReceipt);

export default router;
