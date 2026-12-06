import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import Input from "./Input";

// Password ke saath eye button: dikhane aur chupane ke liye
export default function PasswordInput({ label = "Password", ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <Input
      label={label}
      icon={Lock}
      type={visible ? "text" : "password"}
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="grid size-8 place-items-center rounded text-muted hover:bg-mist-100 hover:text-ink"
        >
          <Icon className="size-[18px]" aria-hidden="true" />
        </button>
      }
      {...props}
    />
  );
}
