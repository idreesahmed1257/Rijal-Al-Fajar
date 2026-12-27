"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  CheckSquare,
  Users,
  CalendarRange,
  UserCircle2,
  Shield,
  LogOut,
  LogIn,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import type { AuthenticatedAdmin } from "@/lib/auth/session";
import { apiRequest } from "@/lib/http/client";
import { BrandMark } from "@/components/ui/BrandMark";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";

const ADMIN_NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/attendance", label: "Attendance", icon: CheckSquare },
  { href: "/students", label: "Students", icon: Users },
  { href: "/monthly", label: "Reports", icon: CalendarRange },
] as const;

const PUBLIC_NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/attendance", label: "Attendance", icon: CheckSquare },
  { href: "/monthly", label: "Reports", icon: CalendarRange },
] as const;

function isActivePath(pathname: string, href: string): boolean {
  if (href === "/monthly" && pathname === "/weekly") return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface AppShellProps {
  admin: AuthenticatedAdmin | null;
  children: React.ReactNode;
}

export function AppShell({ admin, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const navItems = admin ? ADMIN_NAV_ITEMS : PUBLIC_NAV_ITEMS;

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } finally {
      setMenuOpen(false);
      router.replace("/dashboard");
      router.refresh();
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-line">
        <div className="mx-auto max-w-3xl lg:max-w-5xl px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 min-w-0"
          >
            <BrandMark className="h-8 w-8 shrink-0" />
            <span className="font-bold text-base text-ink truncate">
              {APP_CONFIG.name}
            </span>
          </Link>

          <nav
            aria-label="Primary desktop navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                isActivePath(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-brand/10 text-brand"
                      : "text-ink-muted hover:text-ink hover:bg-surface-subtle"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {admin ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  aria-label="Account and settings menu"
                  className="inline-flex items-center gap-2 min-h-11 min-w-11 justify-center rounded-full px-2.5 text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  <UserCircle2 className="h-6 w-6 text-brand" aria-hidden="true" />
                  <span className="hidden sm:inline text-sm font-medium max-w-32 truncate">
                    {admin.name}
                  </span>
                </button>

                {menuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-60 rounded-xl bg-surface border border-line shadow-lg py-1.5 z-40"
                  >
                    <div className="px-3.5 py-2.5 border-b border-line">
                      <p className="text-sm font-semibold text-ink truncate">
                        {admin.name}
                      </p>
                      <p className="text-xs text-ink-muted truncate">
                        {admin.email}
                      </p>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-brand mt-1">
                        {admin.role === "owner" ? "Primary Admin" : "Administrator"}
                      </p>
                    </div>

                    {admin.role === "owner" ? (
                      <Link
                        href="/settings/admins"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 min-h-11 text-sm text-ink hover:bg-surface-subtle transition-colors"
                      >
                        <Shield className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>Manage Administrators</span>
                      </Link>
                    ) : null}

                    <button
                      type="button"
                      role="menuitem"
                      disabled={signingOut}
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-3.5 min-h-11 text-sm text-absent hover:bg-absent-soft/60 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-[var(--radius-control)] border border-line bg-surface text-xs sm:text-sm font-semibold text-brand hover:bg-surface-subtle transition-colors shrink-0"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 pt-4 pb-24 lg:pb-8">
        {children}
        {/* Mounted on every page so the browser's install event is not missed. */}
        <div className={pathname === "/dashboard" ? "mt-4" : "hidden"}>
          <InstallAppButton />
        </div>
      </main>

      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-line pb-safe"
      >
        <div
          className={`grid ${admin ? "grid-cols-4" : "grid-cols-3"} max-w-3xl mx-auto`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-14 py-1.5 text-[11px] font-medium transition-colors ${
                  active ? "text-brand font-semibold" : "text-ink-muted"
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-full px-3 py-1 transition-colors ${
                    active ? "bg-brand/12 text-brand" : ""
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
