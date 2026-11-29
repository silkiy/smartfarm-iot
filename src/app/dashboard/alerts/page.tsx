import { Suspense } from "react";
import type { Metadata } from "next";
import { requireSession } from "@/lib/auth-guard";
import { PageHeader } from "@/components/ui/PageHeader";
import { SampleNotice } from "@/components/ui/SampleNotice";
import { AlertsPanel } from "@/components/alerts/AlertsPanel";

export const metadata: Metadata = { title: "Peringatan" };

export default function AlertsPage() {
  return (
    <Suspense fallback={<AlertsSkeleton />}>
      <AlertsContent />
    </Suspense>
  );
}

function AlertsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <div className="h-10 w-full animate-pulse rounded-lg bg-surface-container" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <div key={card} className="h-24 w-full animate-pulse rounded-lg bg-surface-container" />
        ))}
      </div>
      <p role="status" className="sr-only">
        Memuat peringatan…
      </p>
    </div>
  );
}

async function AlertsContent() {
  await requireSession();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pusat peringatan"
        description="Tinjau peringatan tandon, media tanam, dan konektivitas perangkat. Peringatan kritis memaksa pompa OFF sampai kondisi aman."
        meta={<SampleNotice />}
      />
      <AlertsPanel />
    </div>
  );
}
