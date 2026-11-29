import Link from "next/link";
import { ArrowRight, Sprout } from "lucide-react";

const COPY = {
  login: {
    badge: "ESP32 TELEMETRI & OTOMASI",
    heading: "Nutrient Film Technique presisi untuk kangkung",
    body: "Pantau level air tandon, kelembapan media tanam, siklus pompa, dan dosis nutrisi dari satu dashboard. Fail-safe otomatis melindungi pompa saat air kritis.",
    stats: [
      { value: "5–15 cm", label: "Zona aman tandon" },
      { value: "< 30 detik", label: "Jendela heartbeat" },
      { value: "3 detik", label: "Siklus servo nutrisi" },
    ],
  },
  register: {
    badge: "BUDIDAYA KANGKUNG OTOMATIS",
    heading: "Dari telemetri ESP32 ke panen yang aman",
    body: "Daftarkan beberapa node ESP32 dengan API key sekali lihat, lacak riwayat kelembapan dan level air, serta terima peringatan kritis tanpa harus berada di greenhouse.",
    stats: [
      { value: "AUTO & MANUAL", label: "Mode operasi" },
      { value: "Fail-safe", label: "Pompa mati > 25 cm" },
      { value: "7 hari", label: "Riwayat sensor" },
    ],
  },
} as const;

export function AuthShell({
  variant,
  children,
}: {
  variant: keyof typeof COPY;
  children: React.ReactNode;
}) {
  const copy = COPY[variant];

  return (
    <div className="grid min-h-screen grid-cols-1 bg-surface lg:grid-cols-2">
      <main className="flex flex-col justify-between gap-10 px-6 py-8 sm:px-10 lg:px-16 lg:py-12">
        <header>
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-md"
            aria-label="Smartfarm IoT — beranda"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-on-primary">
              <Sprout size={22} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span>
              <span className="block font-headline text-base font-semibold text-on-surface">
                Smartfarm IoT
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.08em] text-on-surface-variant">
                Sistem Monitoring Kangkung NFT
              </span>
            </span>
          </Link>
        </header>

        <section className="mx-auto w-full max-w-md">{children}</section>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-4 text-xs text-on-surface-variant">
          <span>Platform Smartfarm IoT</span>
          <span className="rounded-full bg-surface-container-low px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]">
            Hidroponik NFT Kangkung
          </span>
        </footer>
      </main>

      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-on-primary lg:flex">
        <Sprout
          size={340}
          strokeWidth={0.75}
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-16 text-on-primary/10"
        />

        <span className="relative z-10 inline-flex w-fit items-center gap-2 rounded-full bg-on-primary/10 px-3 py-1 text-[11px] font-semibold tracking-[0.08em]">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
          {copy.badge}
        </span>

        <div className="relative z-10 flex max-w-lg flex-col gap-4">
          <h2 className="text-balance font-headline text-3xl font-bold leading-tight tracking-tight">
            {copy.heading}
          </h2>
          <p className="text-pretty text-[15px] leading-relaxed text-on-primary/80">{copy.body}</p>
          <span className="mt-2 inline-flex w-fit items-center gap-2 text-sm font-semibold text-accent">
            Lanjut ke dashboard
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </div>

        <dl className="relative z-10 grid grid-cols-3 gap-6 border-t border-on-primary/15 pt-6">
          {copy.stats.map((stat) => (
            <div key={stat.label} className="flex flex-col gap-1">
              <dt className="sr-only">{stat.label}</dt>
              <dd className="font-headline text-lg font-semibold tabular-nums text-on-primary">
                {stat.value}
              </dd>
              <dd className="text-xs leading-snug text-on-primary/70">{stat.label}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}
