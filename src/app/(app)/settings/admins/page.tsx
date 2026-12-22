import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentAdmin } from "@/lib/auth/session";
import { listAdmins } from "@/services/admin.service";
import { AdminsManager } from "@/components/settings/AdminsManager";
import { Card } from "@/components/ui/Card";

export const dynamic = "force-dynamic";

export default async function AdminsSettingsPage() {
  const currentAdmin = await getCurrentAdmin();
  if (!currentAdmin || currentAdmin.role !== "owner") {
    return (
      <div className="space-y-4">
        <Card className="py-10 px-5 text-center flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-full bg-absent-soft text-absent flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-xs">
            <h1 className="text-base font-semibold text-ink">
              Primary administrator only
            </h1>
            <p className="text-sm text-ink-muted">
              Only the primary administrator can create or manage administrator accounts.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center min-h-11 px-4 rounded-[var(--radius-control)] bg-brand text-white text-sm font-semibold"
          >
            Back to Dashboard
          </Link>
        </Card>
      </div>
    );
  }

  const admins = await listAdmins();

  return (
    <AdminsManager
      initialAdmins={admins}
      currentOwnerId={currentAdmin.id}
    />
  );
}
