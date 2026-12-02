"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Activity,
  Bell,
  Cable,
  ChevronRight,
  Cpu,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  SlidersHorizontal,
  Sprout,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { apiSend } from "@/lib/api-client";

type ShellUser = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
};

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/dashboard/devices", label: "Perangkat", icon: Cpu },
  { href: "/dashboard/usb-soil", label: "USB tanpa WiFi", icon: Cable },
  { href: "/dashboard/monitoring", label: "Monitoring", icon: Activity },
  { href: "/dashboard/control", label: "Kontrol", icon: SlidersHorizontal },
  { href: "/dashboard/history", label: "Riwayat", icon: History },
  { href: "/dashboard/alerts", label: "Peringatan", icon: Bell },
];

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Ringkasan",
  "/dashboard/devices": "Perangkat",
  "/dashboard/monitoring": "Monitoring",
  "/dashboard/control": "Kontrol Perangkat",
  "/dashboard/history": "Riwayat & Log",
  "/dashboard/alerts": "Peringatan",
  "/dashboard/admin": "Administrasi",
  "/dashboard/usb-soil": "Koneksi USB",
};

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initialsFor(user: ShellUser): string {
  const source = user.name.trim() || user.email;
  const letters = source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
  return letters || "U";
}

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const pageTitle = PAGE_TITLES[pathname] ?? "Dashboard";
  const closeDrawer = () => setDrawerOpen(false);

  useEffect(() => {
    let active = true;
    apiSend<{ count: number }>("/api/alerts?resolved=false", "GET")
      .then((data) => {
        if (active) setUnreadAlerts(data.count ?? 0);
      })
      .catch(() => {
        if (active) setUnreadAlerts(0);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut({ callbackUrl: "/login" });
    } finally {
      setSigningOut(false);
    }
  }

  const navLinkClass = (active: boolean) =>
    cn(
      "group flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150",
      active
        ? "bg-primary-container text-on-primary-container"
        : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface",
      collapsed && "lg:justify-center lg:px-0",
    );

  return (
    <div className="flex min-h-screen bg-background">
      <button
        type="button"
        aria-label="Tutup navigasi"
        onClick={closeDrawer}
        className={cn(
          "fixed inset-0 z-40 bg-on-background/40 lg:hidden",
          drawerOpen ? "block" : "hidden",
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col justify-between border-r border-outline-variant bg-surface transition-transform duration-200 ease-surface lg:static lg:z-30 lg:translate-x-0",
          drawerOpen ? "translate-x-0 shadow-raised" : "-translate-x-full",
          collapsed && "lg:w-[76px]",
        )}
      >
        <div className="flex min-h-0 flex-col">
          <div
            className={cn(
              "flex h-16 shrink-0 items-center justify-between gap-2 border-b border-outline-variant px-4",
              collapsed && "lg:justify-center lg:px-2",
            )}
          >
            <Link
              href="/dashboard"
              onClick={closeDrawer}
              className="flex min-w-0 items-center gap-2.5 rounded-md"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary">
                <Sprout size={19} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className={cn("min-w-0", collapsed && "lg:hidden")}>
                <span className="block truncate font-headline text-sm font-semibold text-on-surface">
                  Smartfarm IoT
                </span>
                <span className="block truncate text-[11px] text-on-surface-variant">
                  Hidroponik NFT
                </span>
              </span>
            </Link>

            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Tutup navigasi"
              className="rounded-md p-1.5 text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-on-surface lg:hidden"
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
            {PRIMARY_NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeDrawer}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={navLinkClass(active)}
                >
                  <item.icon size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                  <span className={cn("truncate", collapsed && "lg:hidden")}>{item.label}</span>
                  {item.href === "/dashboard/alerts" && unreadAlerts > 0 ? (
                    <span
                      className={cn(
                        "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1.5 text-[10px] font-semibold text-on-error tabular-nums",
                        collapsed && "lg:hidden",
                      )}
                    >
                      {unreadAlerts}
                    </span>
                  ) : null}
                </Link>
              );
            })}

            {user.role === "ADMIN" ? (
              <>
                <div className="my-2 border-t border-outline-variant" />
                <Link
                  href="/dashboard/admin"
                  onClick={closeDrawer}
                  aria-current={isActive(pathname, "/dashboard/admin") ? "page" : undefined}
                  title={collapsed ? "Admin Panel" : undefined}
                  className={navLinkClass(isActive(pathname, "/dashboard/admin"))}
                >
                  <ShieldCheck size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
                  <span className={cn("truncate", collapsed && "lg:hidden")}>Admin Panel</span>
                  <span
                    className={cn(
                      "ml-auto rounded-full bg-surface-container-low px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant",
                      collapsed && "lg:hidden",
                    )}
                  >
                    ADMIN
                  </span>
                </Link>
              </>
            ) : null}

            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? "Lebarkan navigasi" : "Ciutkan navigasi"}
              className={cn(
                "mt-auto hidden items-center gap-3 rounded-md px-3 py-2 text-xs font-semibold text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-on-surface lg:flex",
                collapsed && "lg:justify-center lg:px-0",
              )}
            >
              {collapsed ? (
                <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span className={cn(collapsed && "lg:hidden")}>Ciutkan menu</span>
            </button>
          </nav>
        </div>

        <div className="border-t border-outline-variant p-3">
          <div
            className={cn(
              "flex items-center gap-3 rounded-md px-2 py-2",
              collapsed && "lg:justify-center lg:px-0",
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-on-primary">
              {initialsFor(user)}
            </span>
            <div className={cn("min-w-0", collapsed && "lg:hidden")}>
              <p className="truncate text-xs font-semibold text-on-surface">
                {user.name || user.email}
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                {user.role}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title={collapsed ? "Keluar" : undefined}
            className={cn(
              "mt-1 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-error transition-colors duration-150 hover:bg-error-container/50 disabled:opacity-60",
              collapsed && "lg:justify-center lg:px-0",
            )}
          >
            <LogOut size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            <span className={cn(collapsed && "lg:hidden")}>
              {signingOut ? "Keluar…" : "Keluar"}
            </span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-outline-variant bg-surface px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka navigasi"
              aria-expanded={drawerOpen}
              className="rounded-md p-2 text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-on-surface lg:hidden"
            >
              <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="hidden items-center gap-1.5 text-[11px] text-on-surface-variant sm:flex"
              >
                <span>Smartfarm</span>
                <ChevronRight size={12} strokeWidth={1.75} aria-hidden="true" />
                <span className="font-semibold text-primary">{pageTitle}</span>
              </nav>
              <h1 className="truncate font-headline text-base font-semibold text-on-surface">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Link
              href="/dashboard/alerts"
              aria-label={`${unreadAlerts} peringatan belum ditangani`}
              className="relative rounded-md p-2 text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-on-surface"
            >
              <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
              {unreadAlerts > 0 ? (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold text-on-error tabular-nums">
                  {unreadAlerts}
                </span>
              ) : null}
            </Link>

            <div className="flex items-center gap-2 border-l border-outline-variant pl-2 sm:pl-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-on-primary">
                {initialsFor(user)}
              </span>
              <div className="hidden flex-col sm:flex">
                <span className="max-w-[12rem] truncate text-xs font-semibold text-on-surface">
                  {user.name || user.email}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
                  {user.role}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
