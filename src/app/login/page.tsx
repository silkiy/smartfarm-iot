import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <AuthShell variant="login">
      <div className="mb-8 flex flex-col gap-2">
        <h1 className="font-headline text-2xl font-bold tracking-tight text-on-surface text-balance">
          Selamat datang kembali
        </h1>
        <p className="text-sm leading-relaxed text-on-surface-variant text-pretty">
          Masuk untuk memantau level air tandon, kelembapan media tanam, dan jadwal
          nutrisi unit hidroponik Anda.
        </p>
      </div>

      <LoginForm />

      <p className="mt-6 text-center text-sm text-on-surface-variant">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="rounded-md font-semibold text-primary underline-offset-4 hover:underline"
        >
          Buat akun
        </Link>
      </p>
    </AuthShell>
  );
}
