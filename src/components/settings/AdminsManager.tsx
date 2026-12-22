"use client";

import React, { useState } from "react";
import { UserPlus, Shield, UserX, UserCheck } from "lucide-react";
import type { AdminSummary } from "@/services/admin.service";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface AdminsManagerProps {
  initialAdmins: AdminSummary[];
  currentOwnerId: string;
}

export function AdminsManager({
  initialAdmins,
  currentOwnerId,
}: AdminsManagerProps) {
  const { showToast } = useToast();
  const [admins, setAdmins] = useState<AdminSummary[]>(initialAdmins);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [confirmTarget, setConfirmTarget] = useState<AdminSummary | null>(null);
  const [toggling, setToggling] = useState(false);

  async function handleCreateAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      const data = await apiRequest<{ admin: AdminSummary }>("/api/admins", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      setAdmins((prev) => [...prev, data.admin]);
      setName("");
      setEmail("");
      setPassword("");
      setShowForm(false);
      showToast(`Administrator ${data.admin.name} created.`, "success");
    } catch (err) {
      setFormError(
        err instanceof ClientApiError
          ? err.message
          : "Could not create administrator."
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmToggle() {
    if (!confirmTarget) return;
    setToggling(true);
    const endpoint = confirmTarget.isActive
      ? `/api/admins/${confirmTarget.id}/deactivate`
      : `/api/admins/${confirmTarget.id}/activate`;
    try {
      const data = await apiRequest<{ admin: AdminSummary }>(endpoint, {
        method: "PATCH",
      });
      setAdmins((prev) =>
        prev.map((a) => (a.id === data.admin.id ? data.admin : a))
      );
      showToast(
        data.admin.isActive
          ? `${data.admin.name} reactivated.`
          : `${data.admin.name} deactivated.`,
        "success"
      );
      setConfirmTarget(null);
    } catch (err) {
      showToast(
        err instanceof ClientApiError
          ? err.message
          : "Could not update administrator status.",
        "error"
      );
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink">Administrators</h1>
          <p className="text-sm text-ink-muted">
            Manage trusted administrators who can record attendance.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setFormError(null);
            setShowForm((prev) => !prev);
          }}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{showForm ? "Close" : "Add Admin"}</span>
        </Button>
      </div>

      {showForm ? (
        <Card className="space-y-4">
          <h2 className="text-base font-semibold text-ink">
            Create Administrator Account
          </h2>
          {formError ? (
            <p className="text-sm text-absent" role="alert">
              {formError}
            </p>
          ) : null}
          <form onSubmit={handleCreateAdmin} className="space-y-3.5" noValidate>
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bilal Ahmed"
              required
            />
            <Input
              label="Email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              required
            />
            <Input
              label="Temporary Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              required
            />
            <div className="flex gap-2.5 pt-1">
              <Button type="submit" disabled={creating}>
                {creating ? "Creating..." : "Create Admin"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowForm(false)}
                disabled={creating}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <div className="space-y-2.5">
        {admins.map((admin) => {
          const isSelf = admin.id === currentOwnerId;
          return (
            <Card
              key={admin.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold text-ink truncate">{admin.name}</p>
                  {admin.role === "owner" ? (
                    <Badge tone="brand">
                      <Shield className="h-3 w-3" aria-hidden="true" />
                      Owner
                    </Badge>
                  ) : (
                    <Badge tone="unmarked">Admin</Badge>
                  )}
                  {!admin.isActive ? (
                    <Badge tone="absent">Deactivated</Badge>
                  ) : null}
                </div>
                <p className="text-sm text-ink-muted truncate">{admin.email}</p>
              </div>

              {!isSelf && admin.role !== "owner" ? (
                <Button
                  size="sm"
                  variant={admin.isActive ? "secondary" : "primary"}
                  onClick={() => setConfirmTarget(admin)}
                  className="self-start sm:self-center"
                >
                  {admin.isActive ? (
                    <>
                      <UserX className="h-4 w-4 text-absent" aria-hidden="true" />
                      <span>Deactivate</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" aria-hidden="true" />
                      <span>Reactivate</span>
                    </>
                  )}
                </Button>
              ) : null}
            </Card>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.isActive
            ? `Deactivate ${confirmTarget.name}?`
            : `Reactivate ${confirmTarget?.name ?? ""}?`
        }
        description={
          confirmTarget?.isActive
            ? "This administrator will immediately lose access and cannot sign in until reactivated. Past attendance records they created will remain attributed to them."
            : "This administrator will be able to sign in and mark attendance again."
        }
        confirmLabel={confirmTarget?.isActive ? "Deactivate" : "Reactivate"}
        confirmVariant={confirmTarget?.isActive ? "danger" : "primary"}
        loading={toggling}
        onConfirm={handleConfirmToggle}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
