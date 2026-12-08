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

  const { data: profile } = await supabase
    .from("profiles")
    .select("*, main_domain:domains(*)")
    .eq("id", user.id)
    .single();

  if (!profile) {
    redirect("/login");
  }

  if (profile.is_suspended) {
    return (
      <main className="min-h-screen bg-[#FAF7F2] px-4 py-12 flex items-center justify-center">
        <div className="w-full max-w-md rounded-2xl border border-[#E5DDD0] bg-white p-8 space-y-4">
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
