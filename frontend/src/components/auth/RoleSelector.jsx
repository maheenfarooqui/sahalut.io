import { Briefcase, ShieldCheck, User } from "lucide-react";
import { cn } from "../../lib/cn";

const roles = [
  { value: "customer", label: "Customer", text: "Book services, pay from your wallet and track live.", Icon: User },
  { value: "provider", label: "Provider", text: "Apply with documents, get verified and take jobs.", Icon: Briefcase },
  { value: "admin", label: "Admin", text: "Run the marketplace. Needs an invite code.", Icon: ShieldCheck },
];

// Native radio buttons use kiye hain, isliye keyboard aur screen reader dono sahi chalte hain
export default function RoleSelector({ value, onChange, name = "role" }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold text-ink">I want to sign up as</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        {roles.map(({ value: v, label, text, Icon }) => {
          const checked = value === v;
          return (
            <label
              key={v}
              className={cn(
                "relative flex cursor-pointer flex-col gap-2 rounded-md border p-3.5 transition-colors",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500",
                checked ? "border-navy-800 bg-brand-500/10" : "border-mist-300 bg-surface hover:border-navy-700/40"
              )}
            >
              <input type="radio" name={name} value={v} checked={checked} onChange={() => onChange(v)} className="sr-only" />
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full",
                  checked ? "bg-navy-800 text-white" : "bg-mist-100 text-brand-400"
                )}
              >
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold text-heading">{label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{text}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
