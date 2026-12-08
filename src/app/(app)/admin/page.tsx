import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  AdminConsole,
  type EnrichedReport,
} from "@/components/admin/AdminConsole";
import type { Domain, Material, Profile, Report } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (myProfile?.role !== "admin") {
    redirect("/chats");
  }

  const [
    { data: reports },
    { data: members },
    { data: materials },
    { data: domains },
  ] = await Promise.all([
    supabase
      .from("reports")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    supabase
      .from("materials")
      .select(
        "*, uploader:profiles(id, full_name, avatar_url, year_semester, branch), domain:domains(id, name, slug)"
      )
      .eq("is_removed", false)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("domains").select("*").order("name"),
  ]);

  const memberMap = new Map<string, Profile>();
  for (const m of (members ?? []) as Profile[]) {
    memberMap.set(m.id, m);
  }

  const reportList = (reports ?? []) as Report[];
  const messageTargetIds = reportList
    .filter((r) => r.target_type === "message")
    .map((r) => r.target_id);

  const messageMap = new Map<
    string,
    { content: string; attachment_name: string | null; sender_id: string; is_deleted: boolean }
  >();

  if (messageTargetIds.length > 0) {
    const { data: reportedMessages } = await supabase
      .from("messages")
      .select("id, content, attachment_name, sender_id, is_deleted")
      .in("id", messageTargetIds);
    for (const msg of reportedMessages ?? []) {
      messageMap.set(msg.id, msg);
    }
  }

  const materialMap = new Map<string, Material>();
  for (const mat of (materials ?? []) as Material[]) {
    materialMap.set(mat.id, mat);
  }

  const enrichedReports: EnrichedReport[] = reportList.map((rep) => {
    const reporter = memberMap.get(rep.reporter_id);
    let targetPreview = `ID: ${rep.target_id}`;
    let authorId: string | null = null;
    let authorName: string | null = null;

    if (rep.target_type === "message") {
      const m = messageMap.get(rep.target_id);
      if (m) {
        targetPreview = m.is_deleted
          ? "[Message already removed]"
          : m.content || m.attachment_name || "[Attachment]";
        authorId = m.sender_id;
        authorName = memberMap.get(m.sender_id)?.full_name ?? null;
      }
    } else if (rep.target_type === "material") {
      const mat = materialMap.get(rep.target_id);
      if (mat) {
        targetPreview = `${mat.title}${mat.description ? ` — ${mat.description}` : ""}`;
        authorId = mat.uploader_id;
        authorName = mat.uploader?.full_name ?? null;
      } else {
        targetPreview = "[Material removed or unavailable]";
      }
    } else if (rep.target_type === "profile") {
      const p = memberMap.get(rep.target_id);
      if (p) {
        targetPreview = `Profile: ${p.full_name} (${p.branch || "Student"})`;
        authorId = p.id;
        authorName = p.full_name;
      }
    }

    return {
      ...rep,
      reporter_name: reporter?.full_name || "Member",
      target_preview: targetPreview,
      target_author_id: authorId,
      target_author_name: authorName,
    };
  });

  return (
    <AdminConsole
      currentAdminId={user.id}
      initialReports={enrichedReports}
      initialMembers={(members ?? []) as Profile[]}
      initialMaterials={(materials ?? []) as Material[]}
      initialDomains={(domains ?? []) as Domain[]}
    />
  );
}

