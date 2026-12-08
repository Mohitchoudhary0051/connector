"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { BookOpen, MessageSquare, RefreshCw, WifiOff } from "lucide-react";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import type { ChatMessage, Material } from "@/types/database";

const emptySubscribe = () => () => {};
const getTrue = () => true;
const getFalse = () => false;

function readOfflineCache(): {
  materials: Material[];
  chats: Array<{ roomId: string; messages: ChatMessage[] }>;
} {
  try {
    const rawMats = localStorage.getItem("connector_cached_materials");
    const materials: Material[] = rawMats ? JSON.parse(rawMats) : [];

    const chats: Array<{ roomId: string; messages: ChatMessage[] }> = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("connector_msgs_")) {
        const roomId = key.replace("connector_msgs_", "");
        const parsed = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(parsed) && parsed.length > 0) {
          chats.push({ roomId, messages: parsed.slice(-15) });
        }
      }
    }
    return { materials, chats };
  } catch {
    return { materials: [], chats: [] };
  }
}

export default function OfflinePage() {
  const mounted = useSyncExternalStore(emptySubscribe, getTrue, getFalse);
  const { materials: cachedMaterials, chats: cachedChats } = mounted
    ? readOfflineCache()
    : { materials: [], chats: [] };

  return (
    <main className="min-h-screen bg-[#FBFCF7] px-4 py-10 text-[#1F2421]">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-2xl border border-[#E3EBDD] bg-white p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ConnectorLogo size={32} />
              <span className="font-serif text-xl font-semibold">Connector</span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C46345]/12 px-3 py-1 text-xs font-medium text-[#9B3D22]">
              <WifiOff className="h-3.5 w-3.5" />
              Offline mode
            </span>
          </div>

          <h1 className="font-serif text-2xl font-semibold">
            You&apos;re currently offline
          </h1>
          <p className="text-sm text-[#5C645E] leading-relaxed">
            No internet connection right now — you can still read your recently
            viewed study materials and chats cached on this device below.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#DDF3E3] px-4 py-2.5 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Try reconnecting
            </button>
            <Link
              href="/chats"
              className="rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-4 py-2.5 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3]"
            >
              Open cached chats
            </Link>
          </div>
        </div>

        {cachedMaterials.length > 0 && (
          <section className="rounded-2xl border border-[#E3EBDD] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#477D5A]" />
              <h2 className="font-serif text-lg font-semibold">
                Cached Study Materials ({cachedMaterials.length})
              </h2>
            </div>
            <div className="divide-y divide-[#E5DDD0]">
              {cachedMaterials.slice(0, 12).map((mat) => (
                <div key={mat.id} className="py-3 space-y-1">
                  <p className="text-sm font-semibold text-[#1F2421]">
                    {mat.title}
                  </p>
                  {mat.description && (
                    <p className="text-xs text-[#5C645E] line-clamp-2">
                      {mat.description}
                    </p>
                  )}
                  <p className="text-[11px] text-[#8A918C]">
                    {mat.domain?.name} · {mat.material_type}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {cachedChats.length > 0 && (
          <section className="rounded-2xl border border-[#E3EBDD] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#477D5A]" />
              <h2 className="font-serif text-lg font-semibold">
                Recent Cached Chats
              </h2>
            </div>
            <div className="space-y-4">
              {cachedChats.slice(0, 3).map((room) => (
                <div
                  key={room.roomId}
                  className="rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] p-4 space-y-2"
                >
                  {room.messages.slice(-5).map((m) => (
                    <p key={m.id} className="text-xs text-[#1F2421]">
                      <span className="font-semibold">
                        {m.sender?.full_name || "Member"}:
                      </span>{" "}
                      {m.content || m.attachment_name || "Attachment"}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
