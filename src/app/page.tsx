import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, MessageSquare, Sparkles } from "lucide-react";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SAMPLE_PEERS = [
  {
    name: "Ananya Sharma",
    meta: "4th Year · CSE · AI/ML",
    badge: "Open to mentoring",
    note: "Happy to review ML project repos, PyTorch training loops, and summer internship resumes.",
  },
  {
    name: "Rohan Kulkarni",
    meta: "3rd Year · ECE · VLSI",
    badge: "Shared 4 study notes",
    note: "Uploaded Verilog testbench cheatsheets and Digital Design PYQs in the VLSI library.",
  },
  {
    name: "Meera Nair",
    meta: "2nd Year · Mechanical · Robotics",
    badge: "Looking for guidance",
    note: "Building a line-following bot in ROS2 — looking for seniors into embedded C and control.",
  },
];

export default async function HomePage() {
  if (!getSupabaseConfig().isConfigured) {
    redirect("/setup");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/chats");
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F2421] flex flex-col">
      <header className="border-b border-[#E5DDD0] bg-[#FAF7F2]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <ConnectorLogo size={32} />
            <span className="font-serif text-xl font-semibold tracking-tight">
              Connector
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#EAE2D4] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-xl bg-[#3B6E57] px-4 py-2 text-sm font-medium text-white hover:bg-[#2E5744] transition-colors"
            >
              Join with invite
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-12 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-6 space-y-6 pt-2">
            <p className="inline-flex items-center rounded-full border border-[#E5DDD0] bg-[#F3EDE3] px-3 py-1 text-xs font-medium text-[#3B6E57]">
              Invite-only engineering campus space
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-[1.12] tracking-tight text-[#1F2421]">
              Know what your friends are building, and learn side by side.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-[#5C645E]">
              Connector gives your college circle one quiet place for domain-wise
              discussions, shared semester notes, and senior-junior mentorship —
              without losing good resources in noisy chat floods.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 rounded-xl bg-[#3B6E57] px-6 py-3 text-sm font-medium text-white hover:bg-[#2E5744] transition-colors"
              >
                Join with invite code
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="rounded-xl border border-[#E5DDD0] bg-white px-6 py-3 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3] transition-colors"
              >
                Sign in
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[#E5DDD0] pt-6 text-xs text-[#5C645E]">
              <div>
                <p className="font-serif text-lg font-semibold text-[#1F2421]">
                  18+ Domains
                </p>
                <p className="mt-0.5">Room &amp; library each</p>
              </div>
              <div>
                <p className="font-serif text-lg font-semibold text-[#1F2421]">
                  1-to-1 DMs
                </p>
                <p className="mt-0.5">Direct peer guidance</p>
              </div>
              <div>
                <p className="font-serif text-lg font-semibold text-[#1F2421]">
                  Offline PWA
                </p>
                <p className="mt-0.5">Installable on phone</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#E5DDD0] bg-white overflow-hidden">
              <div className="border-b border-[#E5DDD0] bg-[#F6F1E8] px-5 py-3.5 flex items-center justify-between">
                <span className="font-serif text-sm font-semibold text-[#1F2421]">
                  Around Campus Today
                </span>
                <span className="text-[11px] font-medium text-[#5C645E]">
                  Sample circle preview
                </span>
              </div>

              <div className="divide-y divide-[#E5DDD0]">
                {SAMPLE_PEERS.map((peer) => (
                  <div key={peer.name} className="p-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-serif text-base font-semibold text-[#1F2421]">
                          {peer.name}
                        </p>
                        <p className="text-xs text-[#5C645E]">{peer.meta}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#3B6E57]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#2A5240]">
                        <Sparkles className="h-3 w-3" />
                        {peer.badge}
                      </span>
                    </div>
                    <p className="text-sm text-[#5C645E] leading-relaxed">
                      {peer.note}
                    </p>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#E5DDD0] bg-[#FAF7F2] px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C645E]">
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-[#3B6E57]" />
                  Realtime domain chats
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-[#C46345]" />
                  Tagged PDFs &amp; PYQ libraries
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
