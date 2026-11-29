"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, TriangleAlert } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";

type Busy = null | "reset" | "delete";

/** Per-device actions: detail, reset API key, delete. Never shows `apiKeyHash`. */
export function DeviceActions({ deviceId, name }: { deviceId: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [resetKey, setResetKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function resetApiKey() {
    setError(null);
    setResetKey(null);
    setCopied(false);
    setBusy("reset");
    try {
      const response = await fetch(
        `/api/devices/${encodeURIComponent(deviceId)}/reset-key`,
        { method: "POST" },
      );
      const json = (await response.json().catch(() => null)) as
        | { ok?: boolean; data?: { apiKey?: string }; error?: { message?: string } }
        | null;

      if (!response.ok || !json?.ok || !json.data?.apiKey) {
        setError(json?.error?.message ?? "Gagal mereset API key. Coba lagi.");
        return;
      }

      setResetKey(json.data.apiKey); // shown once
      setKeyOpen(true);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function deleteDevice() {
    setError(null);
    setBusy("delete");
    try {
      const response = await fetch(`/api/devices/${encodeURIComponent(deviceId)}`, {
        method: "DELETE",
      });
      if (!response.ok && response.status !== 204) {
        const json = (await response.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setError(json?.error?.message ?? "Gagal menghapus perangkat. Coba lagi.");
        return;
      }
      setDeleteOpen(false);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function copyKey() {
    if (!resetKey) return;
    try {
      await navigator.clipboard.writeText(resetKey);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const disabled = busy !== null;

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-1">
        <Link
          href={`/dashboard/monitoring?device=${encodeURIComponent(deviceId)}`}
          className={buttonClass({
            variant: "ghost",
            size: "sm",
            className: "px-2 text-primary hover:bg-primary-container hover:text-on-primary-container",
          })}
        >
          Detail
        </Link>

        <button
          type="button"
          onClick={resetApiKey}
          disabled={disabled}
          className={buttonClass({ variant: "ghost", size: "sm", className: "px-2" })}
        >
          {busy === "reset" ? "Mereset…" : "Reset key"}
        </button>

        <button
          type="button"
          onClick={() => setDeleteOpen(true)}
          disabled={disabled}
          className={buttonClass({
            variant: "ghost",
            size: "sm",
            className: "px-2 text-error hover:bg-error-container/60 hover:text-error",
          })}
        >
          Hapus
        </button>
      </div>

      {error ? (
        <p role="alert" className="max-w-56 text-right text-[11px] font-medium text-error">
          {error}
        </p>
      ) : null}

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Hapus perangkat?"
        description={`Hapus "${name}" dari daftar perangkat Anda?`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={disabled}>
              Batal
            </Button>
            <Button variant="danger" onClick={deleteDevice} disabled={disabled}>
              {busy === "delete" ? "Menghapus…" : "Hapus perangkat"}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-on-surface-variant">
          Telemetri dan riwayat perangkat ini tidak lagi dapat diakses. Tindakan ini tidak dapat
          dibatalkan.
        </p>
      </Modal>

      <Modal
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        title="API key baru"
        description={`Kunci akses untuk ${name}.`}
        size="sm"
        footer={<Button onClick={() => setKeyOpen(false)}>Selesai</Button>}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning-container/60 p-3 text-xs leading-relaxed text-on-warning-container">
            <TriangleAlert
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <p>
              Key ini hanya ditampilkan sekali dan key lama sudah tidak berlaku. Salin sekarang
              sebelum menutup dialog.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <code
              className={cn(
                "min-w-0 flex-1 break-all rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-mono text-xs text-on-surface",
              )}
            >
              {resetKey}
            </code>
            <Button variant="secondary" size="sm" onClick={copyKey} className="shrink-0">
              {copied ? (
                <Check size={14} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
              )}
              {copied ? "Tersalin" : "Salin"}
            </Button>
          </div>
          <p aria-live="polite" className="sr-only">
            {copied ? "API key tersalin" : ""}
          </p>
        </div>
      </Modal>
    </div>
  );
}
