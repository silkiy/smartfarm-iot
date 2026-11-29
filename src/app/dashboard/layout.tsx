import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth-guard";
import { AppShell } from "@/components/layout/AppShell";
import { ShellSkeleton } from "@/components/layout/ShellSkeleton";

/**
 * Cache Components requires runtime data (cookies -> session) to sit inside its
 * own <Suspense> boundary so the static shell can stream immediately.
 */
export default function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthedShell>{children}</AuthedShell>
    </Suspense>
  );
}

async function AuthedShell({ children }: { children: React.ReactNode }) {
  // The proxy already guards /dashboard/*; re-check here as defence in depth.
  const user = await requireSession().catch(() => null);
  if (!user) redirect("/login");

  return <AppShell user={user}>{children}</AppShell>;
}
