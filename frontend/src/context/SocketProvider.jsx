import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { SocketContext } from "./socket-context";
import { useAuth } from "../hooks/useAuth";
import { tokenStorage } from "../lib/storage";
import { env } from "../config/env";

// Login ke baad ek hi Socket.IO connection (JWT handshake: auth.token).
// Live events aate hi react-query ka data refresh hota hai, aur notification ka toast dikhta hai.
export default function SocketProvider({ children }) {
  const { status, user } = useAuth();
  const queryClient = useQueryClient();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (status !== "authed") return;
    const token = tokenStorage.get();
    if (!token) return;

    let sock = null;
    let cancelled = false;

    const attach = (s) => {
      s.on("connect", () => setConnected(true));
      s.on("disconnect", () => setConnected(false));
      s.on("connect_error", (err) => {
        setConnected(false);
        // Blocked / expired token: dobara try karne ka faida nahi
        if (/Unauthorized/i.test(err.message)) s.disconnect();
      });

      s.on("connected", ({ unreadCount: n }) => setUnreadCount(n ?? 0));
      s.on("notification:count", ({ unreadCount: n }) => setUnreadCount(n ?? 0));
      s.on("notification:new", ({ notification, unreadCount: n }) => {
        setUnreadCount(n ?? 0);
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
        if (notification) {
          toast(
            (t) => (
              <button type="button" onClick={() => toast.dismiss(t.id)} className="text-left">
                <span className="block font-bold text-heading">{notification.title}</span>
                <span className="block text-sm font-medium text-muted">{notification.message}</span>
              </button>
            ),
            { icon: "🔔", duration: 5000 }
          );
        }
      });

      // Booking badli: list aur detail dono refresh
      const refreshBookings = () => {
        queryClient.invalidateQueries({ queryKey: ["bookings"] });
      };
      s.on("job:new", refreshBookings);
      s.on("booking:status", refreshBookings);
      s.on("booking:payment", () => {
        refreshBookings();
        queryClient.invalidateQueries({ queryKey: ["wallet"] });
      });
      s.on("admin:booking", () => {
        refreshBookings();
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      });
    };

    // socket.io-client sirf login ke baad load hota hai, taake landing page ka JS chhota rahe
    import("socket.io-client").then(({ io }) => {
      if (cancelled) return;
      sock = io(env.apiUrl, { auth: { token }, transports: ["websocket", "polling"] });
      attach(sock);
      setSocket(sock);
    });

    return () => {
      cancelled = true;
      if (sock) {
        sock.removeAllListeners();
        sock.disconnect();
      }
      setSocket(null);
      setConnected(false);
    };
  }, [status, user?._id, queryClient]);

  const value = useMemo(
    () => ({ socket, connected, unreadCount, setUnreadCount }),
    [socket, connected, unreadCount]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
