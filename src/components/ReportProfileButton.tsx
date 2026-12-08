"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { ReportModal } from "@/components/chat/ReportModal";

export function ReportProfileButton({
  targetUserId,
  targetName,
  reporterId,
}: {
  targetUserId: string;
  targetName: string;
  reporterId: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DDD0] bg-white px-3.5 py-2 text-xs font-medium text-[#5C645E] hover:border-[#C46345] hover:text-[#9B3D22] cursor-pointer"
      >
        <Flag className="h-3.5 w-3.5" />
        Report user
      </button>

      <ReportModal
        isOpen={open}
        onClose={() => setOpen(false)}
        targetType="profile"
        targetId={targetUserId}
        targetPreview={`Profile: ${targetName}`}
        reporterId={reporterId}
      />
    </>
  );
}

