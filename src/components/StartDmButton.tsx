"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface StartDmButtonProps {
  targetUserId: string;
  label?: string;
  className?: string;
}

export function StartDmButton({
  targetUserId,
  label = "Message",
  className = "",
}: StartDmButtonProps) {
  const router = useRouter();
  const [opening, setOpening] = useState(false);

  async function handleStartDm() {
    setOpening(true);
    try {
      const supabase = createClient();
      const { data: roomId, error } = await supabase.rpc(
        "get_or_create_dm_room",
        { other_user_id: targetUserId }
      );

      if (error || !roomId) {
        router.push(`/chats?dm=${targetUserId}`);
        return;
      }

      router.push(`/chats?room=${roomId}`);
    } catch {
      router.push(`/chats?dm=${targetUserId}`);
    } finally {
      setOpening(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleStartDm}
      disabled={opening}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#DDF3E3] px-3.5 py-2 text-xs font-medium text-[#285C3D] hover:bg-[#B9E2C3] disabled:opacity-60 transition-colors cursor-pointer ${className}`}
    >
      <MessageSquare className="h-3.5 w-3.5" />
      <span>{opening ? "Opening..." : label}</span>
    </button>
  );
}

