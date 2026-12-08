import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MaterialsLibrary } from "@/components/materials/MaterialsLibrary";
import type { Domain, Material, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string }>;
}) {
  const { domain: domainSlug } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const [
    { data: myProfile },
    { data: domains },
    { data: materials },
    { data: bookmarks },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("domains").select("*").order("name"),
    supabase
      .from("materials")
      .select(
        "*, uploader:profiles(id, full_name, avatar_url, year_semester, branch), domain:domains(id, name, slug)"
      )
      .eq("is_removed", false)
      .order("created_at", { ascending: false }),
    supabase
      .from("material_bookmarks")
      .select("material_id")
      .eq("user_id", user.id),
  ]);

  if (!myProfile) redirect("/login");

  return (
    <MaterialsLibrary
      currentUser={myProfile as Profile}
      domains={(domains ?? []) as Domain[]}
      initialMaterials={(materials ?? []) as Material[]}
      initialBookmarkIds={(bookmarks ?? []).map((b) => b.material_id)}
      initialDomainSlug={domainSlug ?? ""}
    />
  );
}
