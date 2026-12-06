import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { PageLoader } from "../../components/ui/Spinner";
import { useAuth } from "../../hooks/useAuth";

// Backend Google login ke baad yahan bhejta hai: /auth/google/success?token=...
export default function GoogleSuccessPage() {
  const [params] = useSearchParams();
  const { completeGoogleLogin } = useAuth();
  const navigate = useNavigate();
  const ran = useRef(false); // StrictMode mein effect do baar na chale

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const token = params.get("token");
    if (!token) {
      navigate("/login?error=google_failed", { replace: true });
      return;
    }

    completeGoogleLogin(token)
      .then((user) => {
        toast.success(`Signed in as ${user.username}`);
        navigate("/dashboard", { replace: true }); // replace: URL se token history mein nahi rehta
      })
      .catch(() => navigate("/login?error=google_failed", { replace: true }));
  }, [params, completeGoogleLogin, navigate]);

  return <PageLoader fullScreen label="Finishing Google sign-in" />;
}
