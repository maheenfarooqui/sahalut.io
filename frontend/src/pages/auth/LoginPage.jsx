import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { User } from "lucide-react";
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

const DEMO_ACCOUNTS = [
  { label: "Customer", identifier: "customer@sahulat.test" },
  { label: "Provider", identifier: "provider@sahulat.test" },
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
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { identifier: "", password: "" } });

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

  const fillDemo = (identifier) => {
    setValue("identifier", identifier, { shouldValidate: true });
    setValue("password", env.demoPassword, { shouldValidate: true });
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to book services, manage jobs or run the marketplace.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {serverError && <Alert>{serverError}</Alert>}

        {env.demoPassword && (
          <div className="rounded-xl border border-mist-300 p-3 text-sm">
            <p className="mb-2 font-bold">Just looking around? Try a demo account:</p>
            <div className="flex gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <Button key={acc.identifier} type="button" variant="outline" size="sm" onClick={() => fillDemo(acc.identifier)}>
                  {acc.label} demo
                </Button>
              ))}
            </div>
          </div>
        )}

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

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? "Logging in" : "Log in"}
        </Button>
      </form>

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
