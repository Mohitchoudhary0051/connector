import { NextResponse } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";
    const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? "";
    const subject =
      process.env.VAPID_SUBJECT?.trim() || "mailto:admin@connector.local";

    if (!publicKey || !privateKey) {
      return NextResponse.json({ ok: true, sent: 0 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const roomId = String(body?.roomId ?? "");
    const preview = String(body?.preview ?? "New message").slice(0, 140);
    const replyToSenderId = body?.replyToSenderId
      ? String(body.replyToSenderId)
      : null;

    if (!roomId) {
      return NextResponse.json({ ok: true, sent: 0 });
    }

    const [{ data: senderProfile }, { data: room }, { data: subs }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single(),
        supabase
          .from("chat_rooms")
          .select("name, type")
          .eq("id", roomId)
          .single(),
        supabase.rpc("get_room_push_subscriptions", { p_room_id: roomId }),
      ]);

    const subscriptions = (subs ?? []) as Array<{
      user_id: string;
      endpoint: string;
      p256dh: string;
      auth: string;
    }>;

    if (subscriptions.length === 0) {
      return NextResponse.json({ ok: true, sent: 0 });
    }

    setVapidDetails(subject, publicKey, privateKey);

    const senderName = senderProfile?.full_name || "Someone";
    const roomTitle =
      room?.type === "dm"
        ? senderName
        : `${senderName} in #${room?.name || "Connector"}`;

    let sent = 0;

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        const isReplyToRecipient =
          replyToSenderId && sub.user_id === replyToSenderId;
        const title = isReplyToRecipient
          ? `${senderName} replied to you`
          : roomTitle;

        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({
              title,
              body: preview,
              url: `/chats?room=${roomId}`,
              tag: `room-${roomId}`,
            })
          );
          sent += 1;
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            // Subscription expired; ignore cleanly
          }
        }
      })
    );

    return NextResponse.json({ ok: true, sent });
  } catch {
    return NextResponse.json({ ok: true, sent: 0 });
  }
}
