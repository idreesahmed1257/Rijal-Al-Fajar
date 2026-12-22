import React from "react";
import { getCurrentAdmin } from "@/lib/auth/session";
import { AppShell } from "@/components/navigation/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  return <AppShell admin={admin}>{children}</AppShell>;
}
