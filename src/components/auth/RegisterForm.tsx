"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { fieldClass, fieldLabelClass } from "@/components/ui/styles";

type FieldName = "name" | "email" | "password" | "confirm";
type FieldErrors = Partial<Record<FieldName, string>>;
type Status = "idle" | "submitting" | "success" | "error";

const PASSWORD_MIN_LENGTH = 8;

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (name.trim().length === 0) errors.name = "Nama wajib diisi.";
    if (!isValidEmail(email.trim())) errors.email = "Email tidak valid.";
    if (password.length < PASSWORD_MIN_LENGTH)
      errors.password = `Password minimal ${PASSWORD_MIN_LENGTH} karakter.`;
    if (confirm !== password) errors.confirm = "Konfirmasi password tidak cocok.";
    return errors;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setStatus("submitting");
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // No `role` is sent; the server always sets USER.
        body: JSON.stringify({ name, email, password }),
      });
      const result = (await response.json().catch(() => null)) as
        | { ok: boolean; error?: { message?: string } }
        | null;

      if (!response.ok || !result?.ok) {
        setStatus("error");
        setFormError(result?.error?.message ?? "Gagal membuat akun. Coba lagi.");
        return;
      }

      setStatus("success");
      router.push("/login");
    } catch {
      setStatus("error");
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    }
  }

  const disabled = status === "submitting" || status === "success";

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4" aria-busy={disabled}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className={fieldLabelClass}>
          Nama
        </label>
        <div className="relative">
          <User
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={disabled}
            placeholder="Nama lengkap"
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
            className={cn(fieldClass, "pl-10")}
          />
        </div>
        {fieldErrors.name ? (
          <p id="name-error" className="text-xs font-medium text-error">
            {fieldErrors.name}
          </p>
        ) : null}
      </div>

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
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className={cn(fieldClass, "pl-10")}
          />
        </div>
        {fieldErrors.email ? (
          <p id="email-error" className="text-xs font-medium text-error">
            {fieldErrors.email}
          </p>
        ) : null}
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
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={disabled}
            minLength={PASSWORD_MIN_LENGTH}
            placeholder={`Minimal ${PASSWORD_MIN_LENGTH} karakter`}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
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
        {fieldErrors.password ? (
          <p id="password-error" className="text-xs font-medium text-error">
            {fieldErrors.password}
          </p>
        ) : (
          <p id="password-hint" className="text-xs text-on-surface-variant">
            Minimal {PASSWORD_MIN_LENGTH} karakter.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="confirm-password" className={fieldLabelClass}>
          Konfirmasi password
        </label>
        <div className="relative">
          <ShieldCheck
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
          />
          <input
            id="confirm-password"
            name="confirm-password"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            disabled={disabled}
            placeholder="Ulangi password"
            aria-invalid={Boolean(fieldErrors.confirm)}
            aria-describedby={fieldErrors.confirm ? "confirm-error" : undefined}
            className={cn(fieldClass, "pl-10 pr-11")}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((value) => !value)}
            aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-on-surface"
          >
            {showConfirm ? (
              <EyeOff size={17} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={17} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
        {fieldErrors.confirm ? (
          <p id="confirm-error" className="text-xs font-medium text-error">
            {fieldErrors.confirm}
          </p>
        ) : null}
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
        {status === "submitting" ? "Membuat akun…" : "Buat akun"}
        {status !== "submitting" ? (
          <ArrowRight size={17} strokeWidth={1.75} aria-hidden="true" />
        ) : null}
      </Button>

      <p aria-live="polite" className="sr-only">
        {status === "success" ? "Akun berhasil dibuat. Mengarahkan ke halaman masuk." : ""}
      </p>
    </form>
  );
}
