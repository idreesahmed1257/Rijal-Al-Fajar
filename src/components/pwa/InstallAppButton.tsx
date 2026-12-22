"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, MoreVertical, PlusSquare, X } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

interface InstallAppButtonProps {
  compact?: boolean;
}

export function InstallAppButton({ compact = false }: InstallAppButtonProps) {
  const { showToast } = useToast();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const nav = navigator as NavigatorWithStandalone;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      nav.standalone === true;

    setIsInstalled(standalone);

    const ua = navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setIsInstalled(false);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setHelpOpen(false);
      showToast(`${APP_CONFIG.name} installed on your device.`, "success");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [showToast]);

  useEffect(() => {
    if (!helpOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setHelpOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [helpOpen]);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setDeferredPrompt(null);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    setHelpOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={installing}
        aria-label={`Install ${APP_CONFIG.name} app`}
        className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-brand/25 bg-brand/10 text-brand font-semibold hover:bg-brand/15 active:bg-brand/20 transition-colors cursor-pointer shrink-0 ${
          compact
            ? "min-h-10 px-2.5 text-xs"
            : "min-h-11 px-3.5 text-sm w-full"
        }`}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{installing ? "Installing…" : compact ? "Install" : "Install App"}</span>
      </button>

      {helpOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-help-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface border border-line p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2
                  id="install-help-title"
                  className="text-base font-bold text-ink"
                >
                  Install {APP_CONFIG.name}
                </h2>
                <p className="text-xs text-ink-muted">
                  Add this app to your phone&apos;s home screen for quick one-tap
                  access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2.5 text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-brand/10 text-brand text-xs font-bold shrink-0">
                    1
                  </span>
                  <span className="leading-snug">
                    Tap the{" "}
                    <Share
                      className="inline h-4 w-4 text-brand -mt-0.5"
                      aria-hidden="true"
                    />{" "}
                    <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-brand/10 text-brand text-xs font-bold shrink-0">
                    2
                  </span>
                  <span className="leading-snug">
                    Scroll down and tap{" "}
                    <PlusSquare
                      className="inline h-4 w-4 text-brand -mt-0.5"
                      aria-hidden="true"
                    />{" "}
                    <strong>Add to Home Screen</strong>, then tap{" "}
                    <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-brand/10 text-brand text-xs font-bold shrink-0">
                    1
                  </span>
                  <span className="leading-snug">
                    Open your browser menu{" "}
                    <MoreVertical
                      className="inline h-4 w-4 text-brand -mt-0.5"
                      aria-hidden="true"
                    />{" "}
                    in the top-right corner of Chrome.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-brand/10 text-brand text-xs font-bold shrink-0">
                    2
                  </span>
                  <span className="leading-snug">
                    Tap <strong>Install app</strong> or{" "}
                    <strong>Add to Home screen</strong>, then confirm.
                  </span>
                </li>
              </ol>
            )}

            <Button fullWidth onClick={() => setHelpOpen(false)}>
              Got it
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
