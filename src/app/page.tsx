import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, MessageSquare, Users } from "lucide-react";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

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
    <div className="min-h-screen bg-[#FBFCF7] text-[#1F2421] flex flex-col">
      <header className="border-b border-[#E3EBDD] bg-[#FBFCF7]">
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
              className="rounded-xl px-4 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#E8F1E6] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-xl bg-[#DDF3E3] px-4 py-2 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] transition-colors"
            >
              Join with invite
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-14 sm:py-20">
        <div className="max-w-2xl space-y-6">
          <p className="inline-flex items-center rounded-full border border-[#E3EBDD] bg-[#F3EDE3] px-3 py-1 text-xs font-medium text-[#477D5A]">
            Invite-only campus space
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold leading-[1.12] tracking-tight text-[#1F2421]">
            Know what your friends are building, and learn side by side.
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-[#5C645E]">
            Connector gives your engineering college circle one quiet place for
            domain-wise discussions, shared semester notes, and senior-junior
            mentorship — without losing good resources in noisy group chats.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl bg-[#DDF3E3] px-6 py-3 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] transition-colors"
            >
              Join with invite code
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-[#E3EBDD] bg-white px-6 py-3 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3] transition-colors"
            >
              Sign in
            </Link>
          </div>
        </div>

        <div className="mt-14 grid gap-6 border-t border-[#E3EBDD] pt-8 sm:grid-cols-3">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
              <MessageSquare className="h-4 w-4 text-[#477D5A]" />
              Domain Rooms &amp; DMs
            </div>
            <p className="text-sm text-[#5C645E] leading-relaxed">
              Dedicated chat rooms for every engineering field plus direct 1-to-1 messaging.
            </p>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
              <Users className="h-4 w-4 text-[#C46345]" />
              People &amp; Mentorship
            </div>
            <p className="text-sm text-[#5C645E] leading-relaxed">
              Browse peers and seniors by domain, skills, year, and mentoring availability.
            </p>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
              <BookOpen className="h-4 w-4 text-[#2D6F74]" />
              Materials Library
            </div>
            <p className="text-sm text-[#5C645E] leading-relaxed">
              Save and search PDFs, notes, diagrams, and links organized by topic tags.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
