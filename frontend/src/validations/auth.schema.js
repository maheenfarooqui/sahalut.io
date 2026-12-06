import { z } from "zod";

// Signup form ki checklist isi se banti hai (PasswordChecklist component)
export const passwordRules = [
  { id: "length", label: "At least 8 characters", test: (v) => v.length >= 8 },
  { id: "upper", label: "One uppercase letter", test: (v) => /[A-Z]/.test(v) },
  { id: "lower", label: "One lowercase letter", test: (v) => /[a-z]/.test(v) },
  { id: "number", label: "One number", test: (v) => /\d/.test(v) },
  { id: "special", label: "One special character", test: (v) => /[^A-Za-z0-9]/.test(v) },
];

const email = z
  .string()
  .trim()
  .min(1, "Email is required")
  .pipe(z.email("Enter a valid email address"));

const strongPassword = z
  .string()
  .min(1, "Password is required")
  .min(8, "Use at least 8 characters")
  .max(64, "Use 64 characters or fewer")
  .regex(/[A-Z]/, "Add an uppercase letter")
  .regex(/[a-z]/, "Add a lowercase letter")
  .regex(/\d/, "Add a number")
  .regex(/[^A-Za-z0-9]/, "Add a special character, like ! or #");

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or username"),
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z
  .object({
    role: z.enum(["customer", "provider", "admin"]),
    username: z
      .string()
      .trim()
      .min(1, "Username is required")
      .min(3, "Use at least 3 characters")
      .max(20, "Use 20 characters or fewer")
      .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers and underscores"),
    email,
    phone: z
      .string()
      .trim()
      .refine((v) => !v || /^[+]?[0-9\s-]{7,16}$/.test(v), "Enter a valid phone number"),
    area: z.string().optional(),
    password: strongPassword,
    confirmPassword: z.string().min(1, "Confirm your password"),
    inviteCode: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match" });
    }
    if (data.role === "admin" && !data.inviteCode?.trim()) {
      ctx.addIssue({ code: "custom", path: ["inviteCode"], message: "Enter the admin invite code" });
    }
  });
