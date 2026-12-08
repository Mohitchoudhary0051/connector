import { redirect } from "next/navigation";
import { getSupabaseConfig } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/SignOutButton";
import { AppShell } from "@/components/AppShell";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <main className="min-h-screen bg-[#FBFCF7] px-4 py-12 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-[#E3EBDD] bg-white p-8 space-y-4">
          <h1 className="font-serif text-2xl font-semibold text-[#1F2421]">
            Profile not found
          </h1>
          <p className="text-sm text-[#5C645E] leading-relaxed">
            {profileError
              ? `Database error: ${profileError.message}`
              : "Your auth account exists, but no profile row was found in public.profiles. If you signed up before running supabase/schema.sql, please sign out and sign up with a fresh account."}
          </p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  if (profile.is_suspended) {
    return (
      <main className="min-h-screen bg-[#FBFCF7] px-4 py-12 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-[#E3EBDD] bg-white p-8 space-y-4">
          <h1 className="font-serif text-2xl font-semibold text-[#1F2421]">
            Account suspended
          </h1>
          <p className="text-sm text-[#5C645E]">
            Your access to Connector has been paused by a campus admin.
          </p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  if (!profile.onboarding_completed) {
    redirect("/onboarding");
  }

  return <AppShell profile={profile as Profile}>{children}</AppShell>;
}
