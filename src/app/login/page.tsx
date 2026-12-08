"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("onboarding_completed, is_suspended")
          .eq("id", data.user.id)
          .single();

        if (profile?.is_suspended) {
          await supabase.auth.signOut();
          setError("Your account has been suspended by an admin.");
          setLoading(false);
          return;
        }

        if (profile && !profile.onboarding_completed) {
          router.push("/onboarding");
        } else {
          router.push("/chats");
        }
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sign in right now."
      );
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#FAF7F2] px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E5DDD0] bg-white p-7 sm:p-8">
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
          Sign in to your campus study &amp; domain community.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@college.edu"
              className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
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
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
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
            className="w-full rounded-xl bg-[#3B6E57] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#2E5744] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#5C645E]">
          New here?{" "}
          <Link
            href="/signup"
            className="font-medium text-[#3B6E57] hover:underline"
          >
            Join with invite code
          </Link>
        </p>
      </div>
    </main>
  );
}

