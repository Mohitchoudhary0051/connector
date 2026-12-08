import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PeopleDirectory } from "@/components/PeopleDirectory";
import type { Domain, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string }>;
}) {
  const { domain: initialDomainId } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [{ data: profiles }, { data: domains }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("is_suspended", false)
      .order("full_name"),
    supabase.from("domains").select("*").order("name"),
  ]);

  const domainList = (domains ?? []) as Domain[];
  const domainById = new Map(domainList.map((d) => [d.id, d]));

  const hydratedProfiles: Profile[] = ((profiles ?? []) as Profile[]).map(
    (p) => ({
      ...p,
      main_domain: p.main_domain_id
        ? domainById.get(p.main_domain_id) ?? null
        : null,
    })
  );

  return (
    <PeopleDirectory
      profiles={hydratedProfiles}
      domains={domainList}
      currentUserId={user.id}
      initialDomainId={initialDomainId ?? ""}
    />
  );
}
