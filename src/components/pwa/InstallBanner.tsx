"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const emptySubscribe = () => () => {};
const getTrue = () => true;
const getFalse = () => false;

export function InstallBanner({ compact = false }: { compact?: boolean }) {
  const mounted = useSyncExternalStore(emptySubscribe, getTrue, getFalse);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);
  const [dismissedNow, setDismissedNow] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstalledNow(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (!mounted) return null;

  const isStandalone =
    installedNow ||
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;

  const dismissed =
    dismissedNow ||
    (() => {
      try {
        return sessionStorage.getItem("connector_install_dismissed") === "1";
      } catch {
        return false;
      }
    })();

  const ua = window.navigator.userAgent;
  const isIosSafari =
    /iPad|iPhone|iPod/.test(ua) &&
    /Safari/.test(ua) &&
    !/CriOS|FxiOS|EdgiOS/.test(ua);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setInstalledNow(true);
    }
    setDeferredPrompt(null);
  }

  function handleDismiss() {
    setDismissedNow(true);
    try {
      sessionStorage.setItem("connector_install_dismissed", "1");
    } catch {
      // ignore
    }
  }

  if (isIosSafari) {
    return (
      <div className="rounded-xl border border-[#E3EBDD] bg-white p-3 text-xs text-[#1F2421] flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <Share className="h-4 w-4 text-[#477D5A] shrink-0 mt-0.5" />
          <p className="leading-snug">
            <span className="font-semibold">Install Connector:</span> Tap{" "}
            <strong>Share</strong>, then{" "}
            <strong>Add to Home Screen</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install tip"
          className="rounded p-0.5 text-[#8A918C] hover:text-[#1F2421] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-[#A9DAB6]/30 bg-[#E7F5EA] ${
        compact ? "p-2.5" : "p-3"
      } flex items-center justify-between gap-2`}
    >
      <button
        type="button"
        onClick={handleInstallClick}
        className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#DDF3E3] px-3 py-2 text-xs font-medium text-[#285C3D] hover:bg-[#B9E2C3] transition-colors cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        Install Connector
      </button>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install prompt"
        className="rounded-lg p-1.5 text-[#5C645E] hover:bg-white cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
