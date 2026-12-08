"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import { createClient } from "@/lib/supabase/client";

async function savePhonePassword(
  email: string,
  password: string,
  name?: string
) {
  try {
    const nav = navigator as Navigator & {
      credentials?: {
        store?: (cred: unknown) => Promise<unknown>;
      };
    };
    const PasswordCred = (
      window as Window & {
        PasswordCredential?: new (data: {
          id: string;
          password: string;
          name?: string;
        }) => unknown;
      }
    ).PasswordCredential;

    if (nav.credentials?.store && PasswordCred) {
      await nav.credentials.store(
        new PasswordCred({
          id: email,
          password,
          name: name || email,
        })
      );
    }
  } catch {
    // Ignore if browser manages credentials via standard form autofill
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // If the user already has a valid session on this device, skip login
  useEffect(() => {
    let cancelled = false;
    async function checkExistingSession() {
      try {
        const supabase = createClient();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!cancelled && session) {
          router.replace("/chats");
          router.refresh();
        }
      } catch {
        // ignore
      }
    }
    checkExistingSession();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not sign in right now.");
        setLoading(false);
        return;
      }

      await savePhonePassword(normalizedEmail, password, data.fullName);

      router.replace(data.redirectTo || "/chats");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sign in right now."
      );
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#FBFCF7] px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E3EBDD] bg-white p-7 sm:p-8">
        <Link href="/" className="inline-flex items-center gap-2.5 mb-6">
          <ConnectorLogo size={32} />
          <span className="font-serif text-xl font-semibold text-[#1F2421]">
            Connector
          </span>
        </Link>

        <h1 className="font-serif text-2xl font-semibold text-[#1F2421]">
          Welcome back
        </h1>
        <p className="mt-1 text-sm text-[#5C645E]">
          Sign in once — your session stays saved on this device.
        </p>

        <form
          method="post"
          autoComplete="on"
          onSubmit={handleSubmit}
          className="mt-6 space-y-4"
        >
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@college.edu"
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#C46345]/35 bg-[#C46345]/10 px-3.5 py-2.5 text-sm text-[#9B3D22]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#DDF3E3] px-4 py-2.5 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5C645E]">
          New here?{" "}
          <Link
            href="/signup"
            className="font-medium text-[#477D5A] hover:underline"
          >
            Join with invite code
          </Link>
        </p>
      </div>
    </main>
  );
}
