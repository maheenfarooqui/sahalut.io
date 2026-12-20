import { api } from "../lib/api";
import { clean } from "./provider.service";

export const bookingService = {
  async create(payload) {
    const { data } = await api.post("/api/bookings", payload);
    return data.booking;
  },
  // Booked slot khulne par notification: { providerId, serviceCode, scheduledFor, slot, area }
  async joinWaitlist(payload) {
    const { data } = await api.post("/api/bookings/waitlist", payload);
    return data;
  },
  // Backend role ke hisaab se scope karta hai: customer -> apni, provider -> apne jobs, admin -> sab
  async list(params) {
    const { data } = await api.get("/api/bookings", { params: clean(params) });
    return data; // { bookings, total, page, pages }
  },
  async get(id) {
    const { data } = await api.get(`/api/bookings/${id}`);
    return data; // { booking, allowedNext }
  },
  async updateStatus(id, payload) {
    const { data } = await api.patch(`/api/bookings/${id}/status`, payload);
    return data; // { booking, allowedNext }
  },
  async review(id, payload) {
    const { data } = await api.post(`/api/bookings/${id}/review`, payload);
    return data;
  },
  // Public (QR code wala page): limited info
  async track(trackingNumber) {
    const { data } = await api.get(`/api/bookings/track/${encodeURIComponent(trackingNumber)}`);
    return data;
  },
};
