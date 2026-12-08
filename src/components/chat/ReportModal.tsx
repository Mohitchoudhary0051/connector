"use client";

import { useState } from "react";
import { Flag, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: "message" | "material" | "profile";
  targetId: string;
  targetPreview?: string;
  reporterId: string;
}

const REASONS = [
  "Spam or off-topic promotion",
  "Harassment or disrespectful behavior",
  "Inappropriate or misleading content",
  "Copyright / unauthorized exam leak",
  "Other",
] as const;

export function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetPreview,
  reporterId,
}: ReportModalProps) {
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: insertError } = await supabase.from("reports").insert({
        reporter_id: reporterId,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details.trim(),
      });

      if (insertError) {
        setError(insertError.message);
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
      setSubmitting(false);
      setTimeout(() => {
        setSubmitted(false);
        setDetails("");
        onClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send report.");
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#53675A]/25 px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E3EBDD] bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-[#C46345]" />
            <h2 className="font-serif text-lg font-semibold text-[#1F2421]">
              Report {targetType}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-[#5C645E] hover:bg-[#F3EDE3] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {targetPreview && (
          <p className="mt-3 rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2 text-xs text-[#5C645E] line-clamp-2">
            {targetPreview}
          </p>
        )}

        {submitted ? (
          <div className="mt-5 rounded-xl border border-[#A9DAB6]/30 bg-[#E7F5EA] p-4 text-sm text-[#355E43]">
            Report sent to campus admins. Thank you for keeping Connector safe.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1F2421] mb-1.5">
                Reason
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421] mb-1.5">
                Extra details (optional)
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Any context that helps an admin review this..."
                className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
              />
            </div>

            {error && (
              <p className="text-xs text-[#9B3D22]">{error}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E3EBDD] bg-white px-4 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#F9DDD2] text-[#914B37] px-4 py-2 text-xs font-medium text-white hover:bg-[#F4C8B6] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Sending..." : "Submit report"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

