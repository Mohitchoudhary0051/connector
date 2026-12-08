"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Keeps the Supabase session active when a phone PWA wakes from background
 * or reconnects, so users don't get signed out unexpectedly.
 */
export function SessionKeepAlive() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();

    async function refreshSessionIfNeeded() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) return;

        const expiresAtMs = (session.expires_at ?? 0) * 1000;
        const fiveMinutesMs = 5 * 60 * 1000;

        if (expiresAtMs - Date.now() < fiveMinutesMs) {
          await supabase.auth.refreshSession();
        }
      } catch {
        // Ignore offline/network errors; do not kick the user out.
      }
    }

    refreshSessionIfNeeded();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshSessionIfNeeded();
      }
    };

    const onOnline = () => {
      refreshSessionIfNeeded();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: string) => {
      if (event === "SIGNED_OUT") {
        router.replace("/login");
        router.refresh();
      }
    });

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
      subscription.unsubscribe();
    };
  }, [router]);

  return null;
}
