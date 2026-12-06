import { api } from "../lib/api";

// Khali values query string mein na jayein
export const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null));

export const providerService = {
  // Public: sirf verified providers
  async list(params) {
    const { data } = await api.get("/api/providers", { params: clean(params) });
    return data; // { providers, total, page, pages }
  },
  async get(id) {
    const { data } = await api.get(`/api/providers/${id}`);
    return data.profile;
  },
  async reviews(id) {
    const { data } = await api.get(`/api/providers/${id}/reviews`, { params: { limit: 5 } });
    return data; // { provider, distribution, reviews }
  },
  async availability(id, from, days = 7) {
    const { data } = await api.get(`/api/providers/${id}/availability`, { params: { from, days } });
    return data; // { hasCalendar, days: [{ date, slots: [{ slot, booked }] }] }
  },

  // Provider khud
  async me() {
    try {
      const { data } = await api.get("/api/providers/me");
      return data.profile;
    } catch (err) {
      if (err.response?.status === 404) return null; // abhi apply nahi kiya
      throw err;
    }
  },
  async apply(formData) {
    const { data } = await api.post("/api/providers/apply", formData, { timeout: 60000 });
    return data.profile;
  },
  async updateMe(payload) {
    const { data } = await api.patch("/api/providers/me", payload);
    return data.profile;
  },
  async setAvailability(date, slots) {
    const { data } = await api.put("/api/providers/me/availability", { date, slots });
    return data.availability;
  },

  // Admin
  async applications(params) {
    const { data } = await api.get("/api/providers/admin/applications", { params: clean(params) });
    return data; // { applications, total, pages, countsByStatus }
  },
  async application(id) {
    const { data } = await api.get(`/api/providers/admin/${id}`);
    return data.profile;
  },
  async verify(id, note) {
    const { data } = await api.patch(`/api/providers/admin/${id}/verify`, { note });
    return data.profile;
  },
  async reject(id, reason) {
    const { data } = await api.patch(`/api/providers/admin/${id}/reject`, { reason });
    return data.profile;
  },
};
