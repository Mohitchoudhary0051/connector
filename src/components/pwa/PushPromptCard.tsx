"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff, Check, X } from "lucide-react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const emptySubscribe = () => () => {};
const getTrue = () => true;
const getFalse = () => false;

interface PushPromptCardProps {
  variant?: "banner" | "settings";
}

export function PushPromptCard({ variant = "banner" }: PushPromptCardProps) {
  const mounted = useSyncExternalStore(emptySubscribe, getTrue, getFalse);
  const [permissionOverride, setPermissionOverride] =
    useState<NotificationPermission | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dismissedNow, setDismissedNow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";

  const supported =
    mounted &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    Boolean(vapidPublicKey);

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setSubscribed(true);
      })
      .catch(() => {});
  }, [supported]);

  if (!supported) return null;

  const permission = permissionOverride ?? Notification.permission;
  const dismissed =
    dismissedNow ||
    (variant === "banner" &&
      (() => {
        try {
          return localStorage.getItem("connector_push_dismissed") === "1";
        } catch {
          return false;
        }
      })());

  if (variant === "banner" && (subscribed || dismissed || permission === "denied")) {
    return null;
  }

  async function handleEnable() {
    setBusy(true);
    setError(null);
    try {
      const result = await Notification.requestPermission();
      setPermissionOverride(result);

      if (result !== "granted") {
        setError("Permission was not granted in your browser.");
        setBusy(false);
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Could not save notification subscription.");
        setBusy(false);
        return;
      }

      setSubscribed(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not enable notifications."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    setError(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      setSubscribed(false);
    } finally {
      setBusy(false);
    }
  }

  function handleDismissBanner() {
    setDismissedNow(true);
    try {
      localStorage.setItem("connector_push_dismissed", "1");
    } catch {
      // ignore
    }
  }

  if (variant === "settings") {
    return (
      <div className="rounded-2xl border border-[#E3EBDD] bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-[#F3EDE3] p-2.5 text-[#477D5A]">
              {subscribed ? (
                <Bell className="h-5 w-5" />
              ) : (
                <BellOff className="h-5 w-5 text-[#5C645E]" />
              )}
            </div>
            <div>
              <h2 className="font-serif text-base font-semibold text-[#1F2421]">
                Push Notifications
              </h2>
              <p className="text-xs text-[#5C645E]">
                Get alerted for new domain messages, direct messages, and replies.
              </p>
            </div>
          </div>

          {subscribed ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleDisable}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
            >
              <Check className="h-3.5 w-3.5 text-[#477D5A]" />
              {busy ? "Updating..." : "Enabled (Turn off)"}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || permission === "denied"}
              onClick={handleEnable}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF3E3] px-4 py-2 text-xs font-medium text-[#285C3D] hover:bg-[#B9E2C3] disabled:opacity-50 cursor-pointer"
            >
              <Bell className="h-3.5 w-3.5" />
              {permission === "denied"
                ? "Blocked in browser"
                : busy
                ? "Enabling..."
                : "Enable alerts"}
            </button>
          )}
        </div>
        {error && <p className="text-xs text-[#9B3D22]">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mb-3 rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-xs text-[#1F2421]">
        <Bell className="h-4 w-4 text-[#477D5A] shrink-0" />
        <span>Want alerts when friends reply or send a DM?</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={handleEnable}
          className="rounded-lg bg-[#DDF3E3] px-3 py-1.5 text-xs font-medium text-[#285C3D] hover:bg-[#B9E2C3] disabled:opacity-60 cursor-pointer"
        >
          {busy ? "Enabling..." : "Enable notifications"}
        </button>
        <button
          type="button"
          onClick={handleDismissBanner}
          aria-label="Not now"
          className="rounded-lg p-1 text-[#5C645E] hover:bg-[#E8F1E6] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
