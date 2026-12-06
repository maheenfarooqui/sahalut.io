import { Wallet, WalletTransaction } from "../models/wallet.model.js";
import { getOrCreateWallet, topUp } from "../services/wallet.service.js";

export function readIdempotencyKey(req) {
  const key = String(req.get("Idempotency-Key") || req.body?.idempotencyKey || "").trim();
  return /^[\w\-:.]{8,100}$/.test(key) ? key : null;
}

// GET /api/wallet   (balance + recent transactions)
export async function getWallet(req, res) {
  const wallet = await getOrCreateWallet(req.user.id);
  const transactions = await WalletTransaction.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(10);
  res.json({ wallet, transactions });
}

// GET /api/wallet/transactions?page=&limit=&type=
export async function listTransactions(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = { user: req.user.id };
  if (req.query.type) filter.type = req.query.type;
  const [transactions, total] = await Promise.all([
    WalletTransaction.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    WalletTransaction.countDocuments(filter),
  ]);
  res.json({ transactions, total, page, pages: Math.ceil(total / limit) });
}

// POST /api/wallet/topup   header Idempotency-Key, body { amount }
export async function topUpWallet(req, res) {
  const key = readIdempotencyKey(req);
  if (!key) return res.status(400).json({ message: "Idempotency-Key header is required (8-100 chars)" });
  const { transaction, replayed } = await topUp(req.user.id, req.body.amount, key);
  const wallet = await Wallet.findOne({ user: req.user.id });
  res.status(replayed ? 200 : 201).json({
    message: replayed ? "Top-up already processed (replayed)" : "Wallet topped up",
    replayed,
    transaction,
    balance: wallet.balance,
  });
}
