import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth-guard";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/PageHeader";
import { SampleNotice } from "@/components/ui/SampleNotice";
import { cardClass, eyebrowClass, monoClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import {
  sampleAdminDevices,
  sampleAdminStats,
  sampleAdminUsers,
} from "@/lib/sample-data";

export const metadata: Metadata = { title: "Administrasi" };

const headCellClass =
  "px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant";

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}

function AdminSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="h-10 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[0, 1, 2, 3, 4].map((card) => (
          <div key={card} className="h-24 w-full animate-pulse rounded-lg bg-surface-container" />
        ))}
      </div>
      <p role="status" className="sr-only">
        Memuat administrasi…
      </p>
    </div>
  );
}

async function AdminContent() {
  const admin = await requireAdmin().catch(() => null);
  if (!admin) redirect("/dashboard");

  const onlinePercent = Math.round((sampleAdminStats.online / sampleAdminStats.devices) * 1000) / 10;

  const stats = [
    { label: "Pengguna terdaftar", value: sampleAdminStats.users, tone: "text-on-surface" },
    { label: "Perangkat terdaftar", value: sampleAdminStats.devices, tone: "text-on-surface" },
    { label: "Perangkat online", value: sampleAdminStats.online, tone: "text-success" },
    { label: "Perangkat offline", value: sampleAdminStats.offline, tone: "text-error" },
    { label: "Peringatan aktif", value: sampleAdminStats.alerts, tone: "text-warning" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Administrasi sistem"
        description="Ringkasan seluruh akun dan perangkat pada platform. Data di bawah masih berupa contoh karena endpoint admin belum tersedia."
        meta={<Badge tone="primary">ROLE: ADMIN</Badge>}
        actions={<SampleNotice />}
      />

      <section aria-label="Statistik global" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map((stat) => (
          <article key={stat.label} className={cn(cardClass, "p-5")}>
            <p className="text-xs font-semibold text-on-surface-variant">{stat.label}</p>
            <p className={cn("mt-1 font-headline text-2xl font-bold tabular-nums", stat.tone)}>
              {stat.value}
            </p>
          </article>
        ))}
      </section>

      <section className={cn(cardClass, "grid grid-cols-1 gap-4 p-5 md:grid-cols-3")}>
        <div>
          <p className={eyebrowClass}>Konektivitas keseluruhan</p>
          <p className="mt-1 font-headline text-base font-semibold tabular-nums text-on-surface">
            {onlinePercent}% online ({sampleAdminStats.online} / {sampleAdminStats.devices})
          </p>
        </div>
        <div>
          <p className={eyebrowClass}>Peringatan kritis aktif</p>
          <p className="mt-1 font-headline text-base font-semibold text-error">
            1 peringatan tandon kritis
          </p>
        </div>
        <div>
          <p className={eyebrowClass}>Ingesti telemetri</p>
          <p className="mt-1 font-headline text-base font-semibold text-success">
            Sehat · interval rata-rata 5 detik
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-semibold text-on-surface">
          Pemantauan perangkat global
        </h2>
        <div className={cn(cardClass, "overflow-x-auto")}>
          <table className="w-full min-w-[720px] border-collapse text-left">
            <caption className="sr-only">Perangkat seluruh pengguna (data contoh)</caption>
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                {["Perangkat", "Pemilik", "Status", "Terakhir terlihat"].map((label) => (
                  <th key={label} scope="col" className={headCellClass}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {sampleAdminDevices.map((device) => (
                <tr key={device.deviceId} className="transition-colors duration-150 hover:bg-surface-container-low/60">
                  <td className="px-4 py-3 text-sm text-on-surface">
                    {device.name}{" "}
                    <span className={cn(monoClass, "text-xs")}>({device.deviceId})</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant">{device.owner}</td>
                  <td className="px-4 py-3">
                    <Badge tone={device.online ? "success" : "danger"} dot>
                      {device.online ? "ONLINE" : "OFFLINE"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-on-surface-variant tabular-nums">
                    {device.lastSeen}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-semibold text-on-surface">Manajemen pengguna</h2>
        <div className={cn(cardClass, "overflow-x-auto")}>
          <table className="w-full min-w-[720px] border-collapse text-left">
            <caption className="sr-only">Akun pengguna platform (data contoh)</caption>
            <thead className="border-b border-outline-variant bg-surface-container-low">
              <tr>
                {["Nama", "Email", "Role", "Dibuat"].map((label) => (
                  <th key={label} scope="col" className={headCellClass}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {sampleAdminUsers.map((account) => (
                <tr key={account.email} className="transition-colors duration-150 hover:bg-surface-container-low/60">
                  <td className="px-4 py-3 text-sm font-medium text-on-surface">{account.name}</td>
                  <td className="px-4 py-3 text-sm text-on-surface-variant">{account.email}</td>
                  <td className="px-4 py-3">
                    <Badge tone={account.role === "ADMIN" ? "primary" : "neutral"}>
                      {account.role}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-on-surface-variant tabular-nums">
                    {account.createdAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
