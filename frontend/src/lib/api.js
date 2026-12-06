import axios from "axios";
import { env } from "../config/env";
import { tokenStorage } from "./storage";

export const api = axios.create({
  baseURL: env.apiUrl,
  withCredentials: true,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || "";
    const isAuthForm = url.includes("/users/login") || url.includes("/users/register");
    // Token expire ho gaya: AuthProvider ko batao ke logout kare
    if (error.response?.status === 401 && tokenStorage.get() && !isAuthForm) {
      window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error?.code === "ECONNABORTED") return "The server took too long to respond. Please try again.";
  if (error?.request && !error?.response) {
    return "Cannot reach the server. Check your internet connection and the API address.";
  }
  return error?.response?.data?.message || fallback;
}
