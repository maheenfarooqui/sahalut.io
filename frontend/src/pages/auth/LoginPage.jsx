import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Briefcase, User } from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "../../components/layout/AuthLayout";
import GoogleButton, { OrDivider } from "../../components/auth/GoogleButton";
import Input from "../../components/ui/Input";
import PasswordInput from "../../components/ui/PasswordInput";
import Button from "../../components/ui/Button";
import Alert from "../../components/ui/Alert";
import { useAuth } from "../../hooks/useAuth";
import { getErrorMessage } from "../../lib/api";
import { loginSchema } from "../../validations/auth.schema";
import { env } from "../../config/env";

// Backend ke `npm run seed:users` se bane hue public demo accounts
const demoAccounts = [
  { key: "customer", label: "Customer demo", email: "customer@sahulat.test", icon: User },
  { key: "provider", label: "Provider demo", email: "provider@sahulat.test", icon: Briefcase },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [serverError, setServerError] = useState(
    params.get("error") === "google_failed" ? "Google sign-in did not finish. Please try again." : ""
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { identifier: "", password: "" } });

  const [demoLoading, setDemoLoading] = useState("");

  const onSubmit = async (values) => {
    setServerError("");
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.username}`);
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err, "Could not log in. Check your details and try again."));
    }
  };

  const loginAsDemo = async (account) => {
    setDemoLoading(account.key);
    await onSubmit({ identifier: account.email, password: env.demoPassword });
    setDemoLoading("");
  };

  const busy = isSubmitting || Boolean(demoLoading);

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to book services, manage jobs or run the marketplace.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {serverError && <Alert>{serverError}</Alert>}

        <Input
          label="Email or username"
          icon={User}
          autoComplete="username"
          placeholder="you@example.com"
          error={errors.identifier?.message}
          {...register("identifier")}
        />

        <PasswordInput
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          {...register("password")}
        />

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting} disabled={busy}>
          {isSubmitting ? "Logging in" : "Log in"}
        </Button>
      </form>

      {env.demoPassword && (
        <div className="mt-6 border border-mist-300 p-4">
          <p className="text-sm font-semibold text-heading">Just looking around?</p>
          <p className="mt-1 text-sm text-muted">Log in to a demo account with one click.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {demoAccounts.map((account) => (
              <Button
                key={account.key}
                variant="outline"
                className="w-full"
                loading={demoLoading === account.key}
                disabled={busy}
                onClick={() => loginAsDemo(account)}
              >
                {demoLoading !== account.key && <account.icon className="size-4" aria-hidden="true" />}
                {account.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <OrDivider />
      <GoogleButton />

      <p className="mt-8 text-center text-sm text-muted">
        New here?{" "}
        <Link to="/signup" className="font-bold text-brand-400 underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
