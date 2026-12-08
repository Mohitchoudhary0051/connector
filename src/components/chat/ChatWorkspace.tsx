"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Download,
  FileText,
  Flag,
  Hash,
  Image as ImageIcon,
  MessageSquarePlus,
  Paperclip,
  Reply,
  Search,
  Send,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/Avatar";
import { ReportModal } from "@/components/chat/ReportModal";
import { PushPromptCard } from "@/components/pwa/PushPromptCard";
import {
  buildStorageFileUrl,
  formatDayLabel,
  formatFileSize,
  formatTime,
} from "@/lib/format";
import type {
  ChatMessage,
  ChatRoom,
  MessageReaction,
  Profile,
} from "@/types/database";

const QUICK_EMOJIS = ["👍", "❤️", "🎉", "💡", "🙏", "😂"] as const;

interface DmParticipantRow {
  room_id: string;
  user_id: string;
}

interface ChatWorkspaceProps {
  currentUser: Profile;
  initialRooms: ChatRoom[];
  initialDmParticipants: DmParticipantRow[];
  initialProfiles: Profile[];
  initialReadStates: Record<string, string>;
  initialRoomId: string | null;
}

export function ChatWorkspace({
  currentUser,
  initialRooms,
  initialDmParticipants,
  initialProfiles,
  initialReadStates,
  initialRoomId,
}: ChatWorkspaceProps) {
  const supabase = useMemo(() => createClient(), []);

  const [rooms, setRooms] = useState<ChatRoom[]>(initialRooms);
  const [dmParticipants, setDmParticipants] = useState<DmParticipantRow[]>(
    initialDmParticipants
  );
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [readStates, setReadStates] =
    useState<Record<string, string>>(initialReadStates);

  const [activeRoomId, setActiveRoomId] = useState<string | null>(
    initialRoomId
  );
  // On mobile, show room list first unless a specific room was requested via query params
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(
    Boolean(initialRoomId && typeof window !== "undefined" && window.location.search.includes("room="))
  );

  const [roomSearch, setRoomSearch] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [draft, setDraft] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [emojiMenuMessageId, setEmojiMenuMessageId] = useState<string | null>(
    null
  );
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    id: string;
    preview: string;
  } | null>(null);
  const [showNewDmModal, setShowNewDmModal] = useState(false);
  const [dmUserSearch, setDmUserSearch] = useState("");

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const profilesById = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const p of profiles) map.set(p.id, p);
    return map;
  }, [profiles]);

  const getDmPartner = useCallback(
    (roomId: string): Profile | null => {
      const pair = dmParticipants.filter((dp) => dp.room_id === roomId);
      const other = pair.find((dp) => dp.user_id !== currentUser.id);
      if (!other) return null;
      return profilesById.get(other.user_id) ?? null;
    },
    [dmParticipants, currentUser.id, profilesById]
  );

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const activePartner = useMemo(() => {
    if (!activeRoom || activeRoom.type !== "dm") return null;
    return getDmPartner(activeRoom.id);
  }, [activeRoom, getDmPartner]);

  const markRoomRead = useCallback(
    async (roomId: string) => {
      const nowIso = new Date().toISOString();
      setReadStates((prev) => ({ ...prev, [roomId]: nowIso }));

      await supabase.from("room_read_states").upsert(
        {
          room_id: roomId,
          user_id: currentUser.id,
          last_read_at: nowIso,
        },
        { onConflict: "room_id,user_id" }
      );
    },
    [supabase, currentUser.id]
  );

  const isRoomUnread = useCallback(
    (room: ChatRoom) => {
      if (room.id === activeRoomId) return false;
      const lastRead = readStates[room.id];
      if (!lastRead) {
        // Show unread only if room has messages newer than account creation
        return (
          new Date(room.last_message_at).getTime() >
          new Date(currentUser.created_at).getTime()
        );
      }
      return (
        new Date(room.last_message_at).getTime() >
        new Date(lastRead).getTime()
      );
    },
    [activeRoomId, readStates, currentUser.created_at]
  );

  // Load messages whenever activeRoomId changes
  useEffect(() => {
    if (!activeRoomId) return;
    const roomId = activeRoomId;
    let cancelled = false;

    async function loadRoomMessages() {
      setLoadingMessages(true);
      setSendError(null);

      try {
        const { data: rawMessages, error } = await supabase
          .from("messages")
          .select("*")
          .eq("room_id", roomId)
          .order("created_at", { ascending: true })
          .limit(150);

        if (cancelled) return;

        if (error) {
          // Offline fallback from localStorage cache
          const cached = localStorage.getItem(
            `connector_msgs_${roomId}`
          );
          if (cached) {
            setMessages(JSON.parse(cached));
          }
          setLoadingMessages(false);
          return;
        }

        const msgIds = (rawMessages ?? []).map((m: ChatMessage) => m.id);
        let reactionRows: MessageReaction[] = [];

        if (msgIds.length > 0) {
          const { data: rxns } = await supabase
            .from("message_reactions")
            .select("*")
            .in("message_id", msgIds);
          reactionRows = (rxns ?? []) as MessageReaction[];
        }

        if (cancelled) return;

        const reactionsByMsg = new Map<string, MessageReaction[]>();
        for (const rxn of reactionRows) {
          const list = reactionsByMsg.get(rxn.message_id) ?? [];
          list.push(rxn);
          reactionsByMsg.set(rxn.message_id, list);
        }

        const rawMap = new Map<string, ChatMessage>();
        for (const m of (rawMessages ?? []) as ChatMessage[]) {
          rawMap.set(m.id, m);
        }

        const hydrated: ChatMessage[] = ((rawMessages ?? []) as ChatMessage[]).map(
          (m) => {
            const parent = m.reply_to_id ? rawMap.get(m.reply_to_id) : undefined;
            return {
              ...m,
              sender: profilesById.get(m.sender_id) ?? null,
              reply_to: parent
                ? {
                    id: parent.id,
                    content: parent.content,
                    attachment_name: parent.attachment_name,
                    is_deleted: parent.is_deleted,
                    sender: profilesById.get(parent.sender_id) ?? null,
                  }
                : null,
              reactions: reactionsByMsg.get(m.id) ?? [],
            };
          }
        );

        setMessages(hydrated);
        try {
          localStorage.setItem(
            `connector_msgs_${roomId}`,
            JSON.stringify(hydrated.slice(-80))
          );
        } catch {
          // ignore storage quota errors
        }

        await markRoomRead(roomId);
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    }

    loadRoomMessages();
    return () => {
      cancelled = true;
    };
  }, [activeRoomId, supabase, profilesById, markRoomRead]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeRoomId]);

  // Realtime subscription for active room messages & reactions
  useEffect(() => {
    if (!activeRoomId) return;

    const channel = supabase
      .channel(`room:${activeRoomId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `room_id=eq.${activeRoomId}`,
        },
        async (payload: { new: ChatMessage }) => {
          const incoming = payload.new;

          let senderProfile = profilesById.get(incoming.sender_id) ?? null;
          if (!senderProfile) {
            const { data: fetched } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", incoming.sender_id)
              .single();
            if (fetched) {
              senderProfile = fetched as Profile;
              setProfiles((prev) =>
                prev.some((p) => p.id === fetched.id)
                  ? prev
                  : [...prev, fetched as Profile]
              );
            }
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            const parent = incoming.reply_to_id
              ? prev.find((m) => m.id === incoming.reply_to_id)
              : undefined;
            const nextMsg: ChatMessage = {
              ...incoming,
              sender: senderProfile,
              reply_to: parent
                ? {
                    id: parent.id,
                    content: parent.content,
                    attachment_name: parent.attachment_name,
                    is_deleted: parent.is_deleted,
                    sender: parent.sender ?? null,
                  }
                : null,
              reactions: [],
            };
            const updated = [...prev, nextMsg];
            try {
              localStorage.setItem(
                `connector_msgs_${activeRoomId}`,
                JSON.stringify(updated.slice(-80))
              );
            } catch {
              // ignore
            }
            return updated;
          });

          markRoomRead(activeRoomId);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `room_id=eq.${activeRoomId}`,
        },
        (payload: { new: ChatMessage }) => {
          const updated = payload.new;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === updated.id
                ? {
                    ...m,
                    content: updated.content,
                    is_deleted: updated.is_deleted,
                    deleted_by: updated.deleted_by,
                  }
                : m
            )
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "message_reactions",
        },
        (payload: { new: MessageReaction }) => {
          const rxn = payload.new;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== rxn.message_id) return m;
              const existing = m.reactions ?? [];
              if (existing.some((r) => r.id === rxn.id)) return m;
              return { ...m, reactions: [...existing, rxn] };
            })
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "message_reactions",
        },
        (payload: { old: Partial<MessageReaction> }) => {
          const oldRxn = payload.old;
          if (!oldRxn.id) return;
          setMessages((prev) =>
            prev.map((m) => {
              if (oldRxn.message_id && m.id !== oldRxn.message_id) return m;
              return {
                ...m,
                reactions: (m.reactions ?? []).filter((r) => r.id !== oldRxn.id),
              };
            })
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRoomId, supabase, profilesById, markRoomRead]);

  // Global realtime subscription for room list updates (unread badges, new domains/DMs)
  useEffect(() => {
    const channel = supabase
      .channel("global-rooms-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_rooms" },
        async (payload: { eventType: string; new: ChatRoom }) => {
          const room = payload.new;
          if (!room?.id) return;

          if (room.type === "dm") {
            const { data: parts } = await supabase
              .from("dm_participants")
              .select("room_id, user_id")
              .eq("room_id", room.id);
            if (parts && parts.length > 0) {
              setDmParticipants((prev) => {
                const without = prev.filter((p) => p.room_id !== room.id);
                return [...without, ...(parts as DmParticipantRow[])];
              });
            }
          }

          setRooms((prev) => {
            const exists = prev.some((r) => r.id === room.id);
            if (exists) {
              return prev.map((r) => (r.id === room.id ? { ...r, ...room } : r));
            }
            return [...prev, room];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  async function handleSelectRoom(roomId: string) {
    setActiveRoomId(roomId);
    setMobileShowChat(true);
    setReplyTo(null);
    setEmojiMenuMessageId(null);
    await markRoomRead(roomId);
  }

  async function handleOpenDmWith(partnerId: string) {
    setShowNewDmModal(false);
    setDmUserSearch("");

    const { data: roomId, error } = await supabase.rpc(
      "get_or_create_dm_room",
      { other_user_id: partnerId }
    );

    if (error || !roomId) return;

    // Ensure room & participants exist locally right away
    if (!rooms.some((r) => r.id === roomId)) {
      const { data: roomRow } = await supabase
        .from("chat_rooms")
        .select("*")
        .eq("id", roomId)
        .single();
      if (roomRow) {
        setRooms((prev) =>
          prev.some((r) => r.id === roomId) ? prev : [...prev, roomRow as ChatRoom]
        );
      }
      setDmParticipants((prev) => [
        ...prev,
        { room_id: roomId, user_id: currentUser.id },
        { room_id: roomId, user_id: partnerId },
      ]);
    }

    handleSelectRoom(roomId);
  }

  async function handleSendMessage(e?: React.FormEvent) {
    e?.preventDefault();
    if (!activeRoomId || sending) return;

    const text = draft.trim();
    if (!text && !pendingFile) return;

    setSending(true);
    setSendError(null);

    try {
      let attachmentUrl: string | null = null;
      let attachmentName: string | null = null;
      let attachmentType: "image" | "file" | null = null;
      let attachmentMime: string | null = null;
      let attachmentSize: number | null = null;

      if (pendingFile) {
        if (pendingFile.size > 15 * 1024 * 1024) {
          setSendError("Attachment must be smaller than 15 MB.");
          setSending(false);
          return;
        }

        const safeName = pendingFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${currentUser.id}/${activeRoomId}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("chat-files")
          .upload(storagePath, pendingFile);

        if (uploadError) {
          setSendError(uploadError.message);
          setSending(false);
          return;
        }

        attachmentUrl = storagePath;
        attachmentName = pendingFile.name;
        attachmentType = pendingFile.type.startsWith("image/")
          ? "image"
          : "file";
        attachmentMime = pendingFile.type || "application/octet-stream";
        attachmentSize = pendingFile.size;
      }

      const { data: inserted, error: insertError } = await supabase
        .from("messages")
        .insert({
          room_id: activeRoomId,
          sender_id: currentUser.id,
          content: text,
          attachment_url: attachmentUrl,
          attachment_name: attachmentName,
          attachment_type: attachmentType,
          attachment_mime: attachmentMime,
          attachment_size: attachmentSize,
          reply_to_id: replyTo?.id ?? null,
        })
        .select("*")
        .single();

      if (insertError) {
        setSendError(insertError.message);
        setSending(false);
        return;
      }

      if (inserted) {
        const msgObj: ChatMessage = {
          ...(inserted as ChatMessage),
          sender: currentUser,
          reply_to: replyTo
            ? {
                id: replyTo.id,
                content: replyTo.content,
                attachment_name: replyTo.attachment_name,
                is_deleted: replyTo.is_deleted,
                sender: replyTo.sender ?? null,
              }
            : null,
          reactions: [],
        };

        setMessages((prev) =>
          prev.some((m) => m.id === msgObj.id) ? prev : [...prev, msgObj]
        );

        // Fire-and-forget web push notification trigger (wired in Stage 6)
        fetch("/api/push/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roomId: activeRoomId,
            messageId: msgObj.id,
            preview: text || attachmentName || "Sent an attachment",
            replyToSenderId: replyTo?.sender_id ?? null,
          }),
        }).catch(() => {});
      }

      setDraft("");
      setPendingFile(null);
      setReplyTo(null);
      markRoomRead(activeRoomId);
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "Could not send message."
      );
    } finally {
      setSending(false);
    }
  }

  async function handleToggleReaction(message: ChatMessage, emoji: string) {
    setEmojiMenuMessageId(null);
    const existing = (message.reactions ?? []).find(
      (r) => r.user_id === currentUser.id && r.emoji === emoji
    );

    if (existing) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === message.id
            ? {
                ...m,
                reactions: (m.reactions ?? []).filter(
                  (r) => r.id !== existing.id
                ),
              }
            : m
        )
      );
      await supabase.from("message_reactions").delete().eq("id", existing.id);
    } else {
      const { data: inserted } = await supabase
        .from("message_reactions")
        .insert({
          message_id: message.id,
          user_id: currentUser.id,
          emoji,
        })
        .select("*")
        .single();

      if (inserted) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== message.id) return m;
            const currentRxns = m.reactions ?? [];
            if (currentRxns.some((r) => r.id === inserted.id)) return m;
            return {
              ...m,
              reactions: [...currentRxns, inserted as MessageReaction],
            };
          })
        );
      }
    }
  }

  async function handleDeleteMessage(message: ChatMessage) {
    await supabase
      .from("messages")
      .update({
        is_deleted: true,
        deleted_by: currentUser.id,
        content: "",
      })
      .eq("id", message.id);

    setMessages((prev) =>
      prev.map((m) =>
        m.id === message.id ? { ...m, is_deleted: true, content: "" } : m
      )
    );
  }

  // Group and sort rooms
  const { generalRoom, domainRooms, dmRooms } = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    const general = rooms.find((r) => r.type === "general") ?? null;
    const domains = rooms
      .filter((r) => r.type === "domain")
      .filter((r) => !q || (r.name ?? "").toLowerCase().includes(q))
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    const dms = rooms
      .filter((r) => r.type === "dm")
      .filter((r) => {
        if (!q) return true;
        const partner = getDmPartner(r.id);
        return (partner?.full_name ?? "").toLowerCase().includes(q);
      })
      .sort(
        (a, b) =>
          new Date(b.last_message_at).getTime() -
          new Date(a.last_message_at).getTime()
      );

    return { generalRoom: general, domainRooms: domains, dmRooms: dms };
  }, [rooms, roomSearch, getDmPartner]);

  const otherMembers = useMemo(() => {
    const q = dmUserSearch.trim().toLowerCase();
    return profiles
      .filter((p) => p.id !== currentUser.id)
      .filter(
        (p) =>
          !q ||
          p.full_name.toLowerCase().includes(q) ||
          (p.branch ?? "").toLowerCase().includes(q)
      );
  }, [profiles, currentUser.id, dmUserSearch]);

  return (
    <div className="h-[calc(100dvh-13rem)] md:h-[calc(100dvh-3rem)] flex rounded-2xl border border-[#E3EBDD] bg-white overflow-hidden shadow-[0_12px_40px_-32px_rgba(31,36,33,0.45)]">
      {/* Left Room List */}
      <aside
        className={`${
          mobileShowChat ? "hidden md:flex" : "flex"
        } w-full md:w-64 lg:w-72 xl:w-80 shrink-0 flex-col border-r border-[#E3EBDD] bg-[#F5F9F2]`}
      >
        <div className="p-3.5 border-b border-[#E3EBDD] space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7B827D]">Your campus</p>
              <h1 className="font-serif text-xl font-semibold text-[#1F2421]">Inbox</h1>
            </div>
            <button
              type="button"
              onClick={() => setShowNewDmModal(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E3EBDD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1F2421] hover:border-[#A9DAB6] hover:text-[#477D5A] cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New DM
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A918C]" />
            <input
              type="search"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Filter rooms or DMs..."
              className="w-full rounded-xl border border-[#E3EBDD] bg-white pl-8 pr-3 py-2 text-xs text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
          {/* General Room */}
          {generalRoom && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#5C645E]">
                Campus
              </p>
              <button
                type="button"
                onClick={() => handleSelectRoom(generalRoom.id)}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                  activeRoomId === generalRoom.id
                    ? "bg-[#DDF3E3] text-[#285C3D] font-medium"
                    : "text-[#1F2421] hover:bg-[#E8F1E6]"
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Hash className="h-4 w-4 shrink-0 opacity-75" />
                  <span className="truncate">{generalRoom.name}</span>
                </span>
                {isRoomUnread(generalRoom) && (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#F0A184]" />
                )}
              </button>
            </div>
          )}

          {/* Direct Messages */}
          <div>
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#5C645E]">
              Direct Messages
            </p>
            {dmRooms.length === 0 ? (
              <p className="px-2 py-1 text-xs text-[#8A918C]">
                No DMs yet. Tap &ldquo;New DM&rdquo; or message someone from People.
              </p>
            ) : (
              <div className="space-y-0.5">
                {dmRooms.map((room) => {
                  const partner = getDmPartner(room.id);
                  const unread = isRoomUnread(room);
                  const selected = activeRoomId === room.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => handleSelectRoom(room.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#DDF3E3] text-[#285C3D] font-medium"
                          : "text-[#1F2421] hover:bg-[#E8F1E6]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          name={partner?.full_name || "Friend"}
                          src={partner?.avatar_url}
                          size="xs"
                        />
                        <span className="truncate">
                          {partner?.full_name || "Direct message"}
                        </span>
                      </span>
                      {unread && (
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#F0A184]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Domain Rooms */}
          <div>
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#5C645E]">
              Domain Rooms ({domainRooms.length})
            </p>
            <div className="space-y-0.5">
              {domainRooms.map((room) => {
                const unread = isRoomUnread(room);
                const selected = activeRoomId === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => handleSelectRoom(room.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#DDF3E3] text-[#285C3D] font-medium"
                        : "text-[#1F2421] hover:bg-[#E8F1E6]"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Hash className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      <span className="truncate">{room.name}</span>
                    </span>
                    {unread && (
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#F0A184]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      {/* Right Active Conversation */}
      <section
        className={`${
          mobileShowChat ? "flex" : "hidden md:flex"
        } flex-1 flex-col min-w-0 bg-white`}
      >
        {activeRoom ? (
          <>
            {/* Room Header */}
            <header className="flex items-center justify-between gap-3 border-b border-[#E3EBDD] px-4 py-3.5 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Back to rooms"
                  className="md:hidden rounded-lg p-1.5 text-[#1F2421] hover:bg-[#E8F1E6] cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                {activeRoom.type === "dm" && activePartner ? (
                  <>
                    <Avatar
                      name={activePartner.full_name}
                      src={activePartner.avatar_url}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <Link
                        href={`/people/${activePartner.id}`}
                        className="font-serif text-base font-semibold text-[#1F2421] hover:text-[#477D5A] truncate block"
                      >
                        {activePartner.full_name}
                      </Link>
                      <p className="text-xs text-[#5C645E] truncate">
                        {[activePartner.year_semester, activePartner.branch]
                          .filter(Boolean)
                          .join(" · ") || "Direct chat"}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="min-w-0">
                    <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1F2421] flex items-center gap-1.5 truncate">
                      <Hash className="h-4 w-4 text-[#477D5A] shrink-0" />
                      <span className="truncate">{activeRoom.name}</span>
                    </h2>
                    {activeRoom.description && (
                      <p className="text-xs text-[#5C645E] truncate">
                        {activeRoom.description}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {activeRoom.type === "domain" && activeRoom.slug && (
                <Link
                  href={`/materials?domain=${activeRoom.slug}`}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#E3EBDD] bg-white px-3 py-1.5 text-xs font-medium text-[#1F2421] hover:border-[#A9DAB6] hover:text-[#477D5A]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Materials</span>
                </Link>
              )}
            </header>

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
              {messages.length > 0 && <PushPromptCard variant="banner" />}
              {loadingMessages ? (
                <p className="text-sm text-[#5C645E] py-8 text-center">
                  Loading messages...
                </p>
              ) : messages.length === 0 ? (
                <div className="py-12 text-center space-y-1.5">
                  <p className="font-serif text-lg font-semibold text-[#1F2421]">
                    Start the conversation
                  </p>
                  <p className="text-sm text-[#5C645E]">
                    Say hi, ask a study doubt, or share a helpful resource!
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const prev = idx > 0 ? messages[idx - 1] : null;
                  const showDayDivider =
                    !prev ||
                    formatDayLabel(prev.created_at) !==
                      formatDayLabel(msg.created_at);

                  const isMine = msg.sender_id === currentUser.id;
                  const canDelete =
                    !msg.is_deleted &&
                    (isMine || currentUser.role === "admin");

                  // Group reactions by emoji
                  const groupedReactions = new Map<
                    string,
                    { count: number; mine: boolean }
                  >();
                  for (const r of msg.reactions ?? []) {
                    const entry = groupedReactions.get(r.emoji) ?? {
                      count: 0,
                      mine: false,
                    };
                    entry.count += 1;
                    if (r.user_id === currentUser.id) entry.mine = true;
                    groupedReactions.set(r.emoji, entry);
                  }

                  return (
                    <div key={msg.id} className="space-y-3">
                      {showDayDivider && (
                        <div className="flex items-center gap-3 py-1">
                          <div className="h-px flex-1 bg-[#E5DDD0]" />
                          <span className="text-[11px] font-medium text-[#5C645E]">
                            {formatDayLabel(msg.created_at)}
                          </span>
                          <div className="h-px flex-1 bg-[#E5DDD0]" />
                        </div>
                      )}

                      <div className="group relative flex items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-[#FBFCF7]">
                        <Link
                          href={`/people/${msg.sender_id}`}
                          className="shrink-0 mt-0.5"
                        >
                          <Avatar
                            name={msg.sender?.full_name || "Member"}
                            src={msg.sender?.avatar_url}
                            size="sm"
                          />
                        </Link>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <Link
                              href={`/people/${msg.sender_id}`}
                              className="text-sm font-semibold text-[#1F2421] hover:text-[#477D5A]"
                            >
                              {msg.sender?.full_name || "Member"}
                            </Link>
                            {msg.sender?.year_semester && (
                              <span className="text-[11px] text-[#8A918C]">
                                {msg.sender.branch}
                              </span>
                            )}
                            <span className="text-[11px] text-[#8A918C]">
                              {formatTime(msg.created_at)}
                            </span>
                          </div>

                          {/* Reply Preview */}
                          {msg.reply_to && (
                            <div className="rounded-lg border-l-2 border-[#A9DAB6] bg-[#F1F6EC]/70 px-2.5 py-1 text-xs text-[#5C645E]">
                              <span className="font-medium text-[#1F2421]">
                                {msg.reply_to.sender?.full_name || "Member"}:
                              </span>{" "}
                              {msg.reply_to.is_deleted
                                ? "Message removed"
                                : msg.reply_to.content ||
                                  msg.reply_to.attachment_name ||
                                  "Attachment"}
                            </div>
                          )}

                          {/* Body */}
                          {msg.is_deleted ? (
                            <p className="text-xs italic text-[#8A918C]">
                              This message was removed.
                            </p>
                          ) : (
                            <>
                              {msg.content && (
                                <p className="text-sm text-[#1F2421] whitespace-pre-wrap break-words leading-relaxed">
                                  {msg.content}
                                </p>
                              )}

                              {/* Attachment */}
                              {msg.attachment_url &&
                                msg.attachment_type === "image" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        url: buildStorageFileUrl(
                                          "chat-files",
                                          msg.attachment_url!
                                        ),
                                        name:
                                          msg.attachment_name || "Chat image",
                                      })
                                    }
                                    className="mt-1.5 block overflow-hidden rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] cursor-pointer"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={buildStorageFileUrl(
                                        "chat-files",
                                        msg.attachment_url
                                      )}
                                      alt={msg.attachment_name || "Image"}
                                      className="max-h-64 max-w-full object-contain"
                                    />
                                  </button>
                                )}

                              {msg.attachment_url &&
                                msg.attachment_type === "file" && (
                                  <a
                                    href={buildStorageFileUrl(
                                      "chat-files",
                                      msg.attachment_url,
                                      true
                                    )}
                                    download={msg.attachment_name || "file"}
                                    className="mt-1.5 inline-flex items-center gap-2.5 rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 text-xs hover:border-[#A9DAB6] transition-colors"
                                  >
                                    <FileText className="h-4 w-4 text-[#477D5A] shrink-0" />
                                    <div className="min-w-0">
                                      <p className="font-medium text-[#1F2421] truncate max-w-[220px]">
                                        {msg.attachment_name || "Attachment"}
                                      </p>
                                      {msg.attachment_size ? (
                                        <p className="text-[11px] text-[#5C645E]">
                                          {formatFileSize(msg.attachment_size)}
                                        </p>
                                      ) : null}
                                    </div>
                                    <Download className="h-3.5 w-3.5 text-[#5C645E]" />
                                  </a>
                                )}
                            </>
                          )}

                          {/* Reaction Pills */}
                          {groupedReactions.size > 0 && !msg.is_deleted && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {Array.from(groupedReactions.entries()).map(
                                ([emoji, info]) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() =>
                                      handleToggleReaction(msg, emoji)
                                    }
                                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors cursor-pointer ${
                                      info.mine
                                        ? "border-[#A9DAB6] bg-[#DDF3E3] text-[#355E43] font-medium"
                                        : "border-[#E3EBDD] bg-white text-[#5C645E] hover:border-[#A9DAB6]"
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    <span>{info.count}</span>
                                  </button>
                                )
                              )}
                            </div>
                          )}
                        </div>

                        {/* Message Actions */}
                        {!msg.is_deleted && (
                          <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() =>
                                setEmojiMenuMessageId((prev) =>
                                  prev === msg.id ? null : msg.id
                                )
                              }
                              title="React"
                              className="rounded-lg p-1.5 text-[#5C645E] hover:bg-[#E8F1E6] hover:text-[#1F2421] cursor-pointer"
                            >
                              <SmilePlus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              title="Reply"
                              className="rounded-lg p-1.5 text-[#5C645E] hover:bg-[#E8F1E6] hover:text-[#1F2421] cursor-pointer"
                            >
                              <Reply className="h-4 w-4" />
                            </button>
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() =>
                                  setReportTarget({
                                    id: msg.id,
                                    preview:
                                      msg.content ||
                                      msg.attachment_name ||
                                      "Attachment",
                                  })
                                }
                                title="Report message"
                                className="rounded-lg p-1.5 text-[#5C645E] hover:bg-[#E8F1E6] hover:text-[#AE5A42] cursor-pointer"
                              >
                                <Flag className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(msg)}
                                title="Delete message"
                                className="rounded-lg p-1.5 text-[#5C645E] hover:bg-[#F0A184]/10 hover:text-[#A94D37] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}

                        {/* Quick Emoji Picker Popover */}
                        {emojiMenuMessageId === msg.id && (
                          <div className="absolute right-4 top-8 z-20 flex items-center gap-1 rounded-full border border-[#E3EBDD] bg-white px-2 py-1">
                            {QUICK_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleToggleReaction(msg, emoji)}
                                className="rounded-full p-1 text-base hover:bg-[#F1F6EC] cursor-pointer"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <footer className="border-t border-[#E3EBDD] bg-[#FBFCF7]/60 p-3 space-y-2">
              {replyTo && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E3EBDD] bg-white px-3 py-2 text-xs">
                  <div className="min-w-0 truncate text-[#5C645E]">
                    Replying to{" "}
                    <span className="font-semibold text-[#1F2421]">
                      {replyTo.sender?.full_name || "Member"}
                    </span>
                    :{" "}
                    {replyTo.content ||
                      replyTo.attachment_name ||
                      "Attachment"}
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    aria-label="Cancel reply"
                    className="rounded p-0.5 text-[#5C645E] hover:bg-[#F1F6EC] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {pendingFile && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#A9DAB6]/30 bg-white px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {pendingFile.type.startsWith("image/") ? (
                      <ImageIcon className="h-4 w-4 text-[#477D5A] shrink-0" />
                    ) : (
                      <FileText className="h-4 w-4 text-[#477D5A] shrink-0" />
                    )}
                    <span className="truncate font-medium text-[#1F2421]">
                      {pendingFile.name}
                    </span>
                    <span className="text-[#5C645E] shrink-0">
                      ({formatFileSize(pendingFile.size)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingFile(null)}
                    aria-label="Remove attachment"
                    className="rounded p-0.5 text-[#5C645E] hover:bg-[#F1F6EC] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {sendError && (
                <p className="text-xs text-[#A94D37] px-1">{sendError}</p>
              )}

              <form
                onSubmit={handleSendMessage}
                className="flex items-end gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setPendingFile(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach image or file"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E3EBDD] bg-white text-[#5C645E] hover:border-[#A9DAB6] hover:text-[#1F2421] cursor-pointer"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={
                    activeRoom.type === "dm" && activePartner
                      ? `Message ${activePartner.full_name}...`
                      : `Message #${activeRoom.name}...`
                  }
                  className="min-h-[40px] max-h-32 flex-1 resize-none rounded-xl border border-[#E3EBDD] bg-white px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && !pendingFile)}
                  aria-label="Send message"
                  className="flex h-10 px-4 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#CDEBD4] text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {sending ? "Sending" : "Send"}
                  </span>
                </button>
              </form>
            </footer>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-center">
            <p className="text-sm text-[#5C645E]">
              Pick a room or start a DM from the left list.
            </p>
          </div>
        )}
      </section>

      {/* Context panel: room details and useful links, shown on wide screens. */}
      {activeRoom && (
        <aside className="hidden xl:flex w-72 shrink-0 flex-col border-l border-[#E3EBDD] bg-[#FAFCF7]">
          <div className="border-b border-[#E3EBDD] px-5 py-4">
            <p className="text-sm font-semibold text-[#1F2421]">Details</p>
            <p className="mt-0.5 text-xs text-[#7B827D]">Room information</p>
          </div>
          <div className="space-y-5 overflow-y-auto p-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7B827D]">{activeRoom.type === "dm" ? "Direct message" : activeRoom.type === "general" ? "Campus room" : "Study domain"}</p>
              <p className="mt-1 text-base font-semibold text-[#1F2421]">{activeRoom.type === "dm" ? activePartner?.full_name || activeRoom.name : activeRoom.name}</p>
              {activeRoom.description && <p className="mt-2 text-sm leading-relaxed text-[#68716B]">{activeRoom.description}</p>}
            </div>
            {activeRoom.type === "dm" && activePartner && (
              <div className="rounded-xl border border-[#E8E2D8] bg-white p-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={activePartner.full_name} src={activePartner.avatar_url} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1F2421]">{activePartner.full_name}</p>
                    <p className="truncate text-xs text-[#7B827D]">{[activePartner.year_semester, activePartner.branch].filter(Boolean).join(" · ") || "Campus member"}</p>
                  </div>
                </div>
                <Link href={`/people/${activePartner.id}`} className="mt-3 block rounded-lg bg-[#F4F2ED] px-3 py-2 text-center text-xs font-medium text-[#365D48] hover:bg-[#E9EFE8]">View profile</Link>
              </div>
            )}
            {activeRoom.type === "domain" && activeRoom.slug && (
              <Link href={`/materials?domain=${activeRoom.slug}`} className="flex items-center gap-3 rounded-xl border border-[#E8E2D8] bg-white p-3 text-sm font-medium text-[#365D48] hover:border-[#B8C9BB]">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF0E9]"><BookOpen className="h-4 w-4" /></span>
                Browse study materials
              </Link>
            )}
            <div className="border-t border-[#E8E2D8] pt-4">
              <p className="text-xs font-semibold text-[#1F2421]">A good place to</p>
              <p className="mt-2 text-xs leading-relaxed text-[#68716B]">Share questions, notes, and helpful resources with your campus community.</p>
            </div>
          </div>
        </aside>
      )}

      {/* New DM Modal */}
      {showNewDmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#53675A]/25 px-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E3EBDD] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-[#1F2421]">
                Start a direct chat
              </h2>
              <button
                type="button"
                onClick={() => setShowNewDmModal(false)}
                className="rounded-lg p-1 text-[#5C645E] hover:bg-[#F1F6EC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="search"
              value={dmUserSearch}
              onChange={(e) => setDmUserSearch(e.target.value)}
              placeholder="Search friend by name or branch..."
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            />
            <div className="max-h-72 overflow-y-auto divide-y divide-[#E5DDD0]">
              {otherMembers.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#5C645E]">
                  No other members found yet. Invite your friends!
                </p>
              ) : (
                otherMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => handleOpenDmWith(member.id)}
                    className="w-full flex items-center gap-3 py-2.5 px-2 text-left hover:bg-[#FBFCF7] rounded-xl cursor-pointer"
                  >
                    <Avatar
                      name={member.full_name}
                      src={member.avatar_url}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#1F2421] truncate">
                        {member.full_name}
                      </p>
                      <p className="text-xs text-[#5C645E] truncate">
                        {[member.year_semester, member.branch]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#53675A]/35 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[90vh] rounded-2xl bg-white p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-4 px-1">
              <span className="text-xs font-medium text-[#1F2421] truncate">
                {lightboxImage.name}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg p-1 text-[#5C645E] hover:bg-[#F1F6EC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              className="max-h-[80vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="message"
          targetId={reportTarget.id}
          targetPreview={reportTarget.preview}
          reporterId={currentUser.id}
        />
      )}
    </div>
  );
}
