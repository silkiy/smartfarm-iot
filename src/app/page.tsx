import Link from "next/link";
import { ArrowRight, Lock, RefreshCw, ShieldCheck, Sprout } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { cardClass, eyebrowClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";

const capabilities = [
  {
    icon: ShieldCheck,
    title: "Fail-safe pompa",
    body: "Relay pompa dipaksa mati saat jarak permukaan air melewati 25 cm, tanpa menunggu perintah server.",
  },
  {
    icon: RefreshCw,
    title: "Siklus otomatis",
    body: "Mode AUTO menjalankan sirkulasi 5 menit nyala dan 10 menit istirahat, dengan cadangan hidrasi saat media kering.",
  },
  {
    icon: Lock,
    title: "Isolasi per akun",
    body: "Setiap akun hanya melihat dan mengontrol perangkat ESP32 miliknya sendiri.",
  },
];

const specs = [
  { label: "Zona aman tandon", value: "5–15 cm" },
  { label: "Fail-safe pompa", value: "> 25 cm" },
  { label: "Jendela heartbeat", value: "30 detik" },
  { label: "Dosis nutrisi", value: "3 detik" },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-outline-variant bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 lg:px-6">
          <Link href="/" className="flex items-center gap-2.5 rounded-md" aria-label="Smartfarm IoT">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-on-primary">
              <Sprout size={19} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="font-headline text-sm font-semibold text-on-surface">
              Smartfarm IoT
            </span>
          </Link>

          <nav className="flex items-center gap-2">
            <Link href="/login" className={buttonClass({ variant: "ghost", size: "sm" })}>
              Masuk
            </Link>
            <Link href="/register" className={buttonClass({ size: "sm" })}>
              Buat akun
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-14 px-4 py-12 lg:px-6 lg:py-20">
        <section className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="flex flex-col gap-5">
            <span className={eyebrowClass}>Monitoring hidroponik NFT kangkung</span>
            <h1 className="max-w-2xl text-balance font-headline text-3xl font-bold leading-tight tracking-tight text-on-surface sm:text-4xl">
              Pantau tandon dan media tanam kangkung dari satu dashboard.
            </h1>
            <p className="max-w-xl text-pretty text-[15px] leading-relaxed text-on-surface-variant">
              Platform ini menghubungkan perangkat ESP32 di rak hidroponik NFT dengan dashboard web:
              level air tandon, kelembapan media, status pompa, dan dispenser nutrisi terbaca serta
              dapat dikendalikan dari jarak jauh.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/register" className={buttonClass()}>
                Mulai daftarkan perangkat
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link href="/login" className={buttonClass({ variant: "secondary" })}>
                Masuk ke dashboard
              </Link>
            </div>
          </div>

          <div className={cn(cardClass, "flex flex-col gap-5 p-5")}>
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                Batas operasi sistem
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
                Nilai acuan dari panduan perangkat keras, bukan pembacaan telemetri.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-4">
              {specs.map((spec) => (
                <div key={spec.label} className="rounded-md bg-surface-container-low px-3 py-2.5">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                    {spec.label}
                  </dt>
                  <dd className="mt-0.5 font-headline text-base font-semibold tabular-nums text-on-surface">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="border-t border-outline-variant pt-3 text-xs leading-relaxed text-on-surface-variant">
              Sistem multi-user dengan isolasi data perangkat. API key perangkat hanya ditampilkan
              sekali saat pendaftaran.
            </p>
          </div>
        </section>

        <section aria-labelledby="kemampuan" className="flex flex-col gap-4">
          <h2 id="kemampuan" className={eyebrowClass}>
            Yang dijaga sistem
          </h2>
          <ul className="grid gap-4 sm:grid-cols-3">
            {capabilities.map((item) => (
              <li key={item.title} className={cn(cardClass, "flex flex-col gap-3 p-5")}>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-container text-on-primary-container">
                  <item.icon size={20} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <h3 className="font-headline text-base font-semibold text-on-surface">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-outline-variant bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-on-surface-variant sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <span>
            Smartfarm IoT — Sistem Informasi, Universitas Internasional Semen Indonesia.
          </span>
          <span>Hidroponik NFT kangkung · ESP32</span>
        </div>
      </footer>
    </div>
  );
}
