import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import type { ChatRoom, Domain, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ChatsPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; dm?: string }>;
}) {
  const { room: requestedRoomId, dm: requestedDmUserId } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  let resolvedRoomId = requestedRoomId ?? null;

  if (!resolvedRoomId && requestedDmUserId && requestedDmUserId !== user.id) {
    const { data: dmRoomId } = await supabase.rpc("get_or_create_dm_room", {
      other_user_id: requestedDmUserId,
    });
    if (dmRoomId) {
      resolvedRoomId = dmRoomId as string;
    }
  }

  const [
    { data: myProfile },
    { data: rooms },
    { data: dmParticipants },
    { data: profiles },
    { data: domains },
    { data: readStates },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("chat_rooms")
      .select("*")
      .order("last_message_at", { ascending: false }),
    supabase.from("dm_participants").select("room_id, user_id"),
    supabase
      .from("profiles")
      .select("*")
      .eq("is_suspended", false)
      .order("full_name"),
    supabase.from("domains").select("*"),
    supabase
      .from("room_read_states")
      .select("room_id, last_read_at")
      .eq("user_id", user.id),
  ]);

  if (!myProfile) redirect("/onboarding");

  const domainById = new Map(
    ((domains ?? []) as Domain[]).map((d) => [d.id, d])
  );

  const attachDomain = (p: Profile): Profile => ({
    ...p,
    main_domain: p.main_domain_id
      ? domainById.get(p.main_domain_id) ?? null
      : null,
  });

  const roomList = (rooms ?? []) as ChatRoom[];
  const readStateMap: Record<string, string> = {};
  for (const row of readStates ?? []) {
    readStateMap[row.room_id] = row.last_read_at;
  }

  if (!resolvedRoomId || !roomList.some((r) => r.id === resolvedRoomId)) {
    const general = roomList.find((r) => r.type === "general");
    resolvedRoomId = general?.id ?? roomList[0]?.id ?? null;
  }

  return (
    <ChatWorkspace
      currentUser={attachDomain(myProfile as Profile)}
      initialRooms={roomList}
      initialDmParticipants={dmParticipants ?? []}
      initialProfiles={((profiles ?? []) as Profile[]).map(attachDomain)}
      initialReadStates={readStateMap}
      initialRoomId={resolvedRoomId}
    />
  );
}
