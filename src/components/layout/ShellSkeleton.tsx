import { Sprout } from "lucide-react";

/** Static shell shown while the session is resolved inside the dashboard layout. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-background" aria-busy="true">
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-outline-variant bg-surface lg:flex">
        <div>
          <div className="flex h-16 items-center gap-2.5 border-b border-outline-variant px-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-on-primary">
              <Sprout size={19} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <span className="h-3 w-28 animate-pulse rounded bg-surface-container" />
              <span className="h-2.5 w-20 animate-pulse rounded bg-surface-container" />
            </div>
          </div>

          <div className="flex flex-col gap-2 p-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-9 w-full animate-pulse rounded-md bg-surface-container"
              />
            ))}
          </div>
        </div>

        <div className="border-t border-outline-variant p-3">
          <div className="h-11 w-full animate-pulse rounded-md bg-surface-container" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-outline-variant bg-surface px-4 lg:px-6">
          <span className="h-4 w-40 animate-pulse rounded bg-surface-container" />
          <span className="h-8 w-8 animate-pulse rounded-full bg-surface-container" />
        </header>

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 p-4 lg:p-6">
          <span className="h-24 w-full animate-pulse rounded-lg bg-surface-container" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((card) => (
              <span key={card} className="h-32 w-full animate-pulse rounded-lg bg-surface-container" />
            ))}
          </div>
          <p role="status" className="sr-only">
            Memuat dashboard…
          </p>
        </main>
      </div>
    </div>
  );
}
