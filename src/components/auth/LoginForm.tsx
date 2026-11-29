"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { fieldClass, fieldLabelClass } from "@/components/ui/styles";

type Status = "idle" | "submitting" | "error";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (email.trim().length === 0 || password.length === 0) {
      setFormError("Email dan password wajib diisi.");
      return;
    }

    setStatus("submitting");
    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      // Single generic message; do not reveal whether email or password was wrong.
      if (result?.error) {
        setStatus("error");
        setFormError("Email atau password salah.");
        return;
      }

      setStatus("idle");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setStatus("error");
      setFormError("Tidak dapat terhubung ke server. Coba lagi.");
    }
  }

  const disabled = status === "submitting";

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" aria-busy={disabled}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className={fieldLabelClass}>
          Email
        </label>
        <div className="relative">
          <Mail
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={disabled}
            placeholder="operator@smartfarm.id"
            className={cn(fieldClass, "pl-10")}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className={fieldLabelClass}>
          Password
        </label>
        <div className="relative">
          <Lock
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={disabled}
            placeholder="Masukkan password"
            className={cn(fieldClass, "pl-10 pr-11")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-on-surface"
          >
            {showPassword ? (
              <EyeOff size={17} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={17} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {formError ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-md border border-error/25 bg-error-container px-3 py-2 text-sm text-on-error-container"
        >
          <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          {formError}
        </p>
      ) : null}

      <Button type="submit" disabled={disabled} className="mt-1 w-full">
        {disabled ? "Memeriksa…" : "Masuk ke dashboard"}
        {!disabled ? <ArrowRight size={17} strokeWidth={1.75} aria-hidden="true" /> : null}
      </Button>
    </form>
  );
}
