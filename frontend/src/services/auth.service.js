import { api } from "../lib/api";
import { env } from "../config/env";

export const authService = {
  async register(payload) {
    const { data } = await api.post("/api/users/register", payload);
    return data; // { message, user, token }
  },
  async login(payload) {
    const { data } = await api.post("/api/users/login", payload);
    return data; // { message, user, token }
  },
  async me() {
    const { data } = await api.get("/api/users/me");
    return data.user;
  },
  async logout() {
    await api.post("/api/users/logout");
  },
  // Backend yahan se Google login shuru karta hai
  googleUrl: `${env.apiUrl}/api/users/google`,
};
