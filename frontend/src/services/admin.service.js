import { api } from "../lib/api";
import { clean } from "./provider.service";

export const adminService = {
  async dashboard(params) {
    const { data } = await api.get("/api/admin/dashboard", { params: clean(params) });
    return data;
  },
  async users(params) {
    const { data } = await api.get("/api/users/admin/all", { params: clean(params) });
    return data; // { users, total, pages, countsByRole }
  },
  async setUserActive(id, isActive) {
    const { data } = await api.patch(`/api/users/admin/${id}/status`, { isActive });
    return data.user;
  },
  // CSV ko token ke saath download karna padta hai (seedha link par Authorization header nahi jata)
  async downloadCsv(kind, params) {
    const res = await api.get(`/api/admin/reports/${kind}.csv`, {
      params: clean(params),
      responseType: "blob",
      timeout: 120000,
    });
    const name =
      res.headers["content-disposition"]?.match(/filename="([^"]+)"/)?.[1] ||
      `sahulat-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  },
};
