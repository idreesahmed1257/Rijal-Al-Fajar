"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ShieldCheck } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import { BrandMark } from "@/components/ui/BrandMark";
import { GeometricPattern } from "@/components/ui/GeometricPattern";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";

interface LoginFormProps {
  sessionExpired: boolean;
  ownerExists: boolean;
  webSetupEnabled: boolean;
}

export function LoginForm({
  sessionExpired,
  ownerExists,
  webSetupEnabled,
}: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "setup">(
    !ownerExists && webSetupEnabled ? "setup" : "login"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupSecret, setSetupSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === "setup") {
        await apiRequest("/api/auth/setup", {
          method: "POST",
          body: JSON.stringify({ setupSecret, name, email, password }),
        });
      } else {
        await apiRequest("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
      }
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(err.message);
      } else {
        setError("Unable to sign in right now. Please try again.");
      }
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col justify-center bg-canvas px-4 py-8">
      <div className="mx-auto w-full max-w-sm space-y-5">
        <div className="relative overflow-hidden rounded-2xl bg-brand-dark text-white px-5 py-6 shadow-sm">
          <GeometricPattern className="absolute inset-0 text-white/10 pointer-events-none" />
          <div className="relative flex flex-col items-center text-center gap-3">
            <BrandMark className="h-12 w-12 shadow-sm" />
            <div className="space-y-1">
              <p className="text-xs font-medium tracking-wider uppercase text-sage">
                {APP_CONFIG.greeting}
              </p>
              <h1 className="text-xl font-bold tracking-tight">
                {APP_CONFIG.name}
              </h1>
              <p className="text-xs text-white/80">
                Administrator access for daily Fajr attendance
              </p>
            </div>
          </div>
        </div>

        <Card className="p-5 space-y-4">
          {sessionExpired ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg bg-unmarked-soft border border-line px-3 py-2.5 text-sm text-ink"
            >
              <AlertCircle className="h-4 w-4 text-unmarked shrink-0 mt-0.5" aria-hidden="true" />
              <span>Your session has expired. Please sign in again.</span>
            </div>
          ) : null}

          {!ownerExists && !webSetupEnabled ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg bg-gold/15 border border-gold/30 px-3 py-2.5 text-sm text-ink"
            >
              <ShieldCheck className="h-4 w-4 text-brand shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                No primary administrator exists yet. Run{" "}
                <code className="font-mono text-xs bg-surface px-1 py-0.5 rounded">
                  npm run setup-owner
                </code>{" "}
                to initialize the owner account.
              </span>
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg bg-absent-soft border border-absent/20 px-3 py-2.5 text-sm text-absent"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === "setup" ? (
              <>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-ink">
                    Initialize primary administrator
                  </h2>
                  <p className="text-xs text-ink-muted">
                    One-time setup using your configured setup secret.
                  </p>
                </div>
                <Input
                  label="Setup Secret"
                  type="password"
                  value={setupSecret}
                  onChange={(e) => setSetupSecret(e.target.value)}
                  autoComplete="off"
                  required
                />
                <Input
                  label="Full Name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Abdullah Khan"
                  autoComplete="name"
                  required
                />
              </>
            ) : (
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-ink">Sign in</h2>
                <p className="text-xs text-ink-muted">
                  Use your administrator email and password.
                </p>
              </div>
            )}

            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              autoComplete="email"
              inputMode="email"
              required
            />

            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "setup" ? "At least 8 characters" : "Enter password"}
              autoComplete={mode === "setup" ? "new-password" : "current-password"}
              required
            />

            <Button type="submit" fullWidth size="lg" disabled={submitting}>
              {submitting
                ? mode === "setup"
                  ? "Creating account..."
                  : "Signing in..."
                : mode === "setup"
                  ? "Create Owner Account"
                  : "Sign In"}
            </Button>
          </form>

          <div className="pt-1 space-y-2.5 text-center">
            <InstallAppButton />
            <div>
              <Link
                href="/dashboard"
                className="text-xs font-medium text-ink-muted hover:text-brand hover:underline"
              >
                View attendance without signing in
              </Link>
            </div>
          </div>

          {!ownerExists && webSetupEnabled ? (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode(mode === "setup" ? "login" : "setup");
                }}
                className="text-xs font-medium text-brand hover:underline cursor-pointer"
              >
                {mode === "setup"
                  ? "Back to Sign In"
                  : "First time here? Initialize owner account"}
              </button>
            </div>
          ) : null}
        </Card>
      </div>
    </main>
  );
}
