import { api } from "../lib/api";
import { clean } from "./provider.service";

export const walletService = {
  async get() {
    const { data } = await api.get("/api/wallet");
    return data; // { wallet, transactions }
  },
  async transactions(page = 1) {
    const { data } = await api.get("/api/wallet/transactions", { params: { page, limit: 15 } });
    return data;
  },
  // Idempotency-Key: retry par dobara paisa add/kat na jaye
  async topUp(amount, key) {
    const { data } = await api.post("/api/wallet/topup", { amount }, { headers: { "Idempotency-Key": key } });
    return data;
  },
  async pay(bookingId, key) {
    const { data } = await api.post(`/api/payments/bookings/${bookingId}/pay`, null, {
      headers: { "Idempotency-Key": key },
    });
    return data; // { replayed, payment, walletBalance }
  },
  async receipt(bookingId) {
    const { data } = await api.get(`/api/payments/bookings/${bookingId}/receipt`);
    return data.receipt;
  },
  async payments(params) {
    const { data } = await api.get("/api/payments", { params: clean(params) });
    return data; // { payments, total, totalAmount, pages }
  },
};
