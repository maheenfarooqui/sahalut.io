import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AuthContext } from "./auth-context";
import { authService } from "../services/auth.service";
import { tokenStorage } from "../lib/storage";

// status: "loading" (token check ho raha hai) | "authed" | "guest"
export default function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStorage.get() ? "loading" : "guest"));

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    setStatus("guest");
    queryClient.clear();
  }, [queryClient]);

  // App khulte hi agar token saved hai to user load karo
  useEffect(() => {
    if (!tokenStorage.get()) return;
    let cancelled = false;
    authService
      .me()
      .then((u) => {
        if (cancelled) return;
        setUser(u);
        setStatus("authed");
      })
      .catch(() => {
        if (!cancelled) clearSession();
      });
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // Token expire hone par api.js yeh event bhejta hai
  useEffect(() => {
    window.addEventListener("auth:expired", clearSession);
    return () => window.removeEventListener("auth:expired", clearSession);
  }, [clearSession]);

  const startSession = useCallback((token, nextUser) => {
    tokenStorage.set(token);
    setUser(nextUser);
    setStatus("authed");
  }, []);

  const login = useCallback(
    async (payload) => {
      const { user: u, token } = await authService.login(payload);
      startSession(token, u);
      return u;
    },
    [startSession]
  );

  const register = useCallback(
    async (payload) => {
      const { user: u, token } = await authService.register(payload);
      startSession(token, u);
      return u;
    },
    [startSession]
  );

  const completeGoogleLogin = useCallback(
    async (token) => {
      tokenStorage.set(token);
      try {
        const u = await authService.me();
        setUser(u);
        setStatus("authed");
        return u;
      } catch (err) {
        tokenStorage.clear();
        throw err;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      /* server unreachable ho to bhi local logout ho jaye */
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === "authed",
      isAdmin: user?.role === "admin",
      isProvider: user?.role === "provider",
      isCustomer: user?.role === "customer",
      login,
      register,
      completeGoogleLogin,
      logout,
    }),
    [user, status, login, register, completeGoogleLogin, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
