"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConnectorLogo } from "@/components/ConnectorLogo";

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setConfirmMessage(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password, inviteCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Could not create account.");
        setLoading(false);
        return;
      }

      if (data.needsSignIn) {
        router.replace("/login");
        router.refresh();
        return;
      }

      if (data.needsEmailConfirmation) {
        setConfirmMessage(
          "Account created! Check your inbox for a confirmation link from Supabase, then sign in."
        );
        setLoading(false);
        return;
      }

      router.replace("/onboarding");
      router.refresh();
    } catch {
      setError("Network error while signing up. Please try again.");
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
          Join your campus circle
        </h1>
        <p className="mt-1 text-sm text-[#5C645E]">
          Enter the invite code from your friends to create your profile.
        </p>

        {confirmMessage ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-[#A9DAB6]/30 bg-[#E7F5EA] p-4 text-sm text-[#355E43] leading-relaxed">
              {confirmMessage}
            </div>
            <Link
              href="/login"
              className="block w-full rounded-xl bg-[#DDF3E3] px-4 py-2.5 text-center text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] transition-colors"
            >
              Go to Sign in
            </Link>
          </div>
        ) : (
          <form
            method="post"
            autoComplete="on"
            onSubmit={handleSubmit}
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor="inviteCode"
                className="block text-sm font-medium text-[#1F2421] mb-1.5"
              >
                Invite code
              </label>
              <input
                id="inviteCode"
                name="inviteCode"
                type="text"
                required
                autoComplete="off"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Enter your campus invite code"
                className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 text-sm font-mono tracking-wide text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-medium text-[#1F2421] mb-1.5"
              >
                Full name
              </label>
              <input
                id="fullName"
                name="name"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ananya Sharma"
                className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
              />
            </div>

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
                placeholder="ananya@college.edu"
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
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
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
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-[#5C645E]">
          Already joined?{" "}
          <Link
            href="/login"
            className="font-medium text-[#477D5A] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

