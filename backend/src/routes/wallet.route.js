import express from "express";
import { getWallet, listTransactions, topUpWallet } from "../controllers/wallet.controller.js";
import { verifyToken, customerOnly } from "../middlewares/auth.middleware.js";

const router = express.Router();
router.use(verifyToken);

router.get("/", getWallet);
router.get("/transactions", listTransactions);
router.post("/topup", customerOnly, topUpWallet);

export default router;
