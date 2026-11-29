"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, KeyRound, Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { fieldClass, fieldLabelClass } from "@/components/ui/styles";

type Status = "idle" | "submitting" | "error";

const MAC_PATTERN = "^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$";

export function AddDeviceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [macAddress, setMacAddress] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const [createdApiKey, setCreatedApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setCreatedApiKey(null);
    setCopied(false);

    if (name.trim().length === 0) {
      setFormError("Nama perangkat wajib diisi.");
      return;
    }
    if (!new RegExp(MAC_PATTERN).test(macAddress.trim())) {
      setFormError("Format MAC harus AA:BB:CC:DD:EE:FF.");
      return;
    }

    setStatus("submitting");
    try {
      const response = await fetch("/api/devices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // No ownerId/apiKeyHash/role/mode sent; the server sets these.
        body: JSON.stringify({
          name,
          macAddress,
          ...(deviceId.trim() ? { deviceId: deviceId.trim() } : {}),
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { ok: boolean; data?: { apiKey?: string }; error?: { message?: string } }
        | null;

      if (!response.ok || !result?.ok || !result.data?.apiKey) {
        setStatus("error");
        setFormError(result?.error?.message ?? "Gagal menambahkan perangkat. Coba lagi.");
        return;
      }

      setStatus("idle");
      setName("");
      setDeviceId("");
      setMacAddress("");
      setCreatedApiKey(result.data.apiKey); // shown once
      router.refresh();
    } catch {
      setStatus("error");
      setFormError("Tidak dapat terhubung ke server. Coba lagi.");
    }
  }

  const disabled = status === "submitting";

  async function copyKey() {
    if (!createdApiKey) return;
    try {
      await navigator.clipboard.writeText(createdApiKey);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4" aria-busy={disabled}>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="name" className={fieldLabelClass}>
            Nama perangkat
          </label>
          <input
            id="name"
            name="name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={disabled}
            placeholder="Contoh: NFT Rack D — Sayap Barat"
            className={fieldClass}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="deviceId" className={fieldLabelClass}>
            ID perangkat <span className="font-normal text-on-surface-variant">(opsional)</span>
          </label>
          <input
            id="deviceId"
            name="deviceId"
            type="text"
            value={deviceId}
            onChange={(event) => setDeviceId(event.target.value)}
            disabled={disabled}
            placeholder="ESP32-NFT-04"
            className={cn(fieldClass, "font-mono text-[13px]")}
          />
          <p className="text-xs text-on-surface-variant">
            Huruf, angka, tanda hubung, atau garis bawah (1–64 karakter). Kosongkan untuk dibuat
            otomatis.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="macAddress" className={fieldLabelClass}>
            MAC address ESP32
          </label>
          <input
            id="macAddress"
            name="macAddress"
            type="text"
            value={macAddress}
            onChange={(event) => setMacAddress(event.target.value)}
            disabled={disabled}
            placeholder="AA:BB:CC:DD:EE:FF"
            pattern={MAC_PATTERN}
            className={cn(fieldClass, "font-mono text-[13px] uppercase placeholder:normal-case")}
          />
          <p className="text-xs text-on-surface-variant">Format standar AA:BB:CC:DD:EE:FF.</p>
        </div>

        {formError ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md border border-error/25 bg-error-container px-3 py-2 text-sm text-on-error-container"
          >
            <TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
            {formError}
          </p>
        ) : null}

        <Button type="submit" disabled={disabled} className="mt-1 w-full">
          {disabled ? "Menambahkan…" : "Simpan perangkat"}
          {!disabled ? <Plus size={16} strokeWidth={1.75} aria-hidden="true" /> : null}
        </Button>
      </form>

      {createdApiKey ? (
        <section aria-labelledby="api-key" className="flex flex-col gap-3 rounded-md border border-warning/30 bg-warning-container/60 p-4">
          <div className="flex items-start gap-2">
            <KeyRound
              size={17}
              strokeWidth={1.75}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-on-warning-container"
            />
            <div>
              <h2 id="api-key" className="text-sm font-semibold text-on-warning-container">
                API key perangkat — hanya tampil sekali
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-on-warning-container">
                Salin sekarang dan simpan di <code className="font-mono">config.h</code> firmware.
                Key ini <strong>tidak akan ditampilkan lagi</strong>; gunakan Reset API Key bila
                hilang.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <code className="min-w-0 flex-1 break-all rounded-md border border-outline-variant bg-surface px-3 py-2 font-mono text-xs text-on-surface">
              {createdApiKey}
            </code>
            <Button type="button" variant="secondary" size="sm" onClick={copyKey} className="shrink-0">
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
        </section>
      ) : null}
    </div>
  );
}
