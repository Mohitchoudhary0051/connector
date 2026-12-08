import { redirect } from "next/navigation";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import { SignOutButton } from "@/components/SignOutButton";
import { ProfileForm } from "@/components/ProfileForm";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { Domain, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  if (!getSupabaseConfig().isConfigured) {
    redirect("/setup");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile, error: profileError }, { data: domains }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("domains").select("*").order("name"),
  ]);

  if (!profile) {
    return (
      <main className="min-h-screen bg-[#FAF7F2] px-4 py-12 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-[#E5DDD0] bg-white p-8 space-y-4">
          <h1 className="font-serif text-2xl font-semibold text-[#1F2421]">
            Profile setup needed
          </h1>
          <p className="text-sm text-[#5C645E] leading-relaxed">
            {profileError
              ? `Database error: ${profileError.message}`
              : "No profile row was found for this account. Please sign out and sign up again (make sure supabase/schema.sql was run first)."}
          </p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF7F2] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ConnectorLogo size={34} />
            <div>
              <span className="font-serif text-xl font-semibold text-[#1F2421]">
                Connector
              </span>
              {profile.role === "admin" && (
                <span className="ml-2 rounded-full bg-[#3B6E57]/12 px-2.5 py-0.5 text-xs font-medium text-[#3B6E57]">
                  Admin
                </span>
              )}
            </div>
          </div>
          <SignOutButton />
        </div>

        <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 border-b border-[#E5DDD0] pb-5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#3B6E57]">
              Step 1 of 1 · Student Profile
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2421]">
              Set up your campus profile
            </h1>
            <p className="text-sm text-[#5C645E]">
              Let batchmates and seniors know which field you&apos;re exploring,
              what you can help with, and what you want to learn.
            </p>
          </div>

          <ProfileForm
            profile={profile as Profile}
            initialDomains={(domains ?? []) as Domain[]}
            mode="onboarding"
          />
        </div>
      </div>
    </main>
  );
}
