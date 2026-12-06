import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AtSign, Mail, Phone } from "lucide-react";
import toast from "react-hot-toast";
import AuthLayout from "../../components/layout/AuthLayout";
import GoogleButton, { OrDivider } from "../../components/auth/GoogleButton";
import RoleSelector from "../../components/auth/RoleSelector";
import PasswordChecklist from "../../components/auth/PasswordChecklist";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import PasswordInput from "../../components/ui/PasswordInput";
import Button from "../../components/ui/Button";
import Alert from "../../components/ui/Alert";
import { useAuth } from "../../hooks/useAuth";
import { getErrorMessage } from "../../lib/api";
import { signupSchema } from "../../validations/auth.schema";
import { AREAS } from "../../config/catalog";

export default function SignupPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    mode: "onTouched",
    defaultValues: {
      role: "customer",
      username: "",
      email: "",
      phone: "",
      area: "",
      password: "",
      confirmPassword: "",
      inviteCode: "",
    },
  });

  const role = useWatch({ control, name: "role" });
  const password = useWatch({ control, name: "password" });

  const onSubmit = async ({ confirmPassword, inviteCode, ...values }) => {
    setServerError("");
    try {
      // Role server decide karta hai: admin sirf sahi invite code par banta hai
      const payload = values.role === "admin" ? { ...values, inviteCode: inviteCode.trim() } : values;
      const user = await registerUser(payload);
      toast.success(`Account created. Welcome, ${user.username}`);
      navigate(user.role === "provider" ? "/dashboard/provider/apply" : "/dashboard", { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err, "Could not create your account. Please try again."));
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="It takes less than a minute.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {serverError && <Alert>{serverError}</Alert>}

        <Controller
          name="role"
          control={control}
          render={({ field }) => <RoleSelector value={field.value} onChange={field.onChange} />}
        />

        <Input label="Username" icon={AtSign} autoComplete="username" placeholder="your_name" error={errors.username?.message} {...register("username")} />

        <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register("email")} />

        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Phone (optional)" type="tel" icon={Phone} autoComplete="tel" placeholder="0300 1234567" error={errors.phone?.message} {...register("phone")} />
          <Select label="Area (optional)" error={errors.area?.message} {...register("area")}>
            <option value="">Select area</option>
            {AREAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <PasswordInput autoComplete="new-password" placeholder="Create a strong password" error={errors.password?.message} {...register("password")} />
          <PasswordChecklist value={password} />
        </div>

        <PasswordInput
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Type the password again"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        {role === "admin" && (
          <PasswordInput
            label="Admin invite code"
            autoComplete="off"
            placeholder="Code given by the Sahulat team"
            hint="Admin accounts can only be created with an invite code. The server checks it."
            error={errors.inviteCode?.message}
            {...register("inviteCode")}
          />
        )}

        {role === "provider" && (
          <Alert type="info">After sign-up you will upload your CNIC and certificate. An admin verifies them before customers can book you.</Alert>
        )}

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? "Creating account" : "Create account"}
        </Button>
      </form>

      <OrDivider />
      <GoogleButton label="Sign up with Google" />
      <p className="mt-2 text-center text-xs text-muted">Google sign-up always creates a customer account.</p>

      <p className="mt-8 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-bold text-brand-400 underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
