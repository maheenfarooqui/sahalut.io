import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { PageLoader } from "../components/ui/Spinner";

// Login ho chuka user /login ya /signup par na jaye
export default function GuestRoute() {
  const { status } = useAuth();
  if (status === "loading") return <PageLoader />;
  if (status === "authed") return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
