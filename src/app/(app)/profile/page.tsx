import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";
import { SignOutButton } from "@/components/SignOutButton";
import { PushPromptCard } from "@/components/pwa/PushPromptCard";
import { InstallBanner } from "@/components/pwa/InstallBanner";
import type { Domain, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [{ data: profile }, { data: domains }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, main_domain:domains(*)")
      .eq("id", user.id)
      .single(),
    supabase.from("domains").select("*").order("name"),
  ]);

  if (!profile) redirect("/login");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2421]">
            Your Profile
          </h1>
          <p className="mt-1 text-sm text-[#5C645E]">
            Keep your domain, skills, and mentoring status up to date for friends.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href={`/people/${profile.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DDD0] bg-white px-3.5 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3] transition-colors"
          >
            <span>Public view</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#5C645E]" />
          </Link>
          <SignOutButton className="md:hidden" />
        </div>
      </div>

      <InstallBanner />
      <PushPromptCard variant="settings" />

      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6 sm:p-8">
        <ProfileForm
          profile={profile as Profile}
          initialDomains={(domains ?? []) as Domain[]}
          mode="edit"
        />
      </div>
    </div>
  );
}

