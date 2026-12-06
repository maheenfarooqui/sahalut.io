import { api } from "../lib/api";

export const notificationService = {
  async list(params = {}) {
    const { data } = await api.get("/api/notifications", { params });
    return data; // { notifications, total, unreadCount, pages }
  },
  async unreadCount() {
    const { data } = await api.get("/api/notifications/unread-count");
    return data.unreadCount;
  },
  async markRead(id) {
    const { data } = await api.patch(`/api/notifications/${id}/read`);
    return data;
  },
  async markAllRead() {
    const { data } = await api.patch("/api/notifications/read-all");
    return data;
  },
};
