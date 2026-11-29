import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Buat akun" };

export default function RegisterPage() {
  return (
    <AuthShell variant="register">
      <div className="mb-8 flex flex-col gap-2">
        <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface text-balance">
          Buat akun operator
        </h1>
        <p className="text-sm leading-relaxed text-on-surface-variant text-pretty">
          Daftar untuk mendaftarkan kontroler ESP32 dan mengotomatiskan rak kangkung
          Anda. Setiap akun hanya melihat perangkatnya sendiri.
        </p>
      </div>

      <RegisterForm />

      <p className="mt-6 text-center text-sm text-on-surface-variant">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="rounded-md font-semibold text-primary underline-offset-4 hover:underline"
        >
          Masuk
        </Link>
      </p>
    </AuthShell>
  );
}
