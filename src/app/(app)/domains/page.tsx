import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DomainsExplorer } from "@/components/DomainsExplorer";
import type { Domain } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DomainsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [{ data: domains }, { data: profiles }, { data: rooms }] =
    await Promise.all([
      supabase.from("domains").select("*").order("name"),
      supabase
        .from("profiles")
        .select("main_domain_id")
        .eq("is_suspended", false),
      supabase
        .from("chat_rooms")
        .select("id, domain_id")
        .eq("type", "domain"),
    ]);

  const counts = new Map<string, number>();
  for (const p of profiles ?? []) {
    if (p.main_domain_id) {
      counts.set(p.main_domain_id, (counts.get(p.main_domain_id) ?? 0) + 1);
    }
  }

  const roomByDomain = new Map<string, string>();
  for (const r of rooms ?? []) {
    if (r.domain_id) roomByDomain.set(r.domain_id, r.id);
  }

  const enriched = ((domains ?? []) as Domain[]).map((d) => ({
    ...d,
    memberCount: counts.get(d.id) ?? 0,
    roomId: roomByDomain.get(d.id) ?? null,
  }));

  return <DomainsExplorer initialDomains={enriched} userId={user.id} />;
}

