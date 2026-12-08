"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Check, Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  findSimilarDomains,
  isExactDuplicateDomain,
  slugifyDomain,
} from "@/lib/domains";
import type { Domain } from "@/types/database";

interface AddDomainModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingDomains: Domain[];
  userId: string;
  onDomainCreated: (domain: Domain) => void;
  onSelectExisting?: (domain: Domain) => void;
}

export function AddDomainModal({
  isOpen,
  onClose,
  existingDomains,
  userId,
  onDomainCreated,
  onSelectExisting,
}: AddDomainModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const exactDuplicate = useMemo(
    () => isExactDuplicateDomain(name, existingDomains),
    [name, existingDomains]
  );

  const similarDomains = useMemo(
    () => findSimilarDomains(name, existingDomains),
    [name, existingDomains]
  );

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();

    if (trimmedName.length < 2) {
      setError("Domain name must be at least 2 characters.");
      return;
    }

    if (exactDuplicate) {
      setError(`"${exactDuplicate.name}" already exists.`);
      return;
    }

    const slug = slugifyDomain(trimmedName);
    if (!slug) {
      setError("Please use letters or numbers in the domain name.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error: insertError } = await supabase
        .from("domains")
        .insert({
          name: trimmedName,
          slug,
          description:
            trimmedDesc ||
            `Peer discussions, guidance, and study resources for ${trimmedName}.`,
          created_by: userId,
        })
        .select("*")
        .single();

      if (insertError) {
        if (insertError.code === "23505") {
          setError("A domain with that name already exists (case-insensitive).");
        } else {
          setError(insertError.message);
        }
        setSaving(false);
        return;
      }

      if (data) {
        onDomainCreated(data as Domain);
        setName("");
        setDescription("");
        setSaving(false);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add domain.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#53675A]/25 px-4 py-6">
      <div className="w-full max-w-md rounded-2xl border border-[#E3EBDD] bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1F2421]">
              Add a new domain
            </h2>
            <p className="mt-1 text-xs text-[#5C645E]">
              It automatically gets its own group chat room and materials library.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#5C645E] hover:bg-[#F3EDE3] hover:text-[#1F2421] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="new-domain-name"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Domain name
            </label>
            <input
              id="new-domain-name"
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Quantum Computing or Aerospace"
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            />

            {exactDuplicate && (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#C46345]/40 bg-[#C46345]/10 px-3 py-2 text-xs text-[#9B3D22]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-medium">&ldquo;{exactDuplicate.name}&rdquo;</span>{" "}
                  already exists.
                  {onSelectExisting && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectExisting(exactDuplicate);
                        onClose();
                      }}
                      className="ml-1.5 font-semibold underline cursor-pointer"
                    >
                      Select it instead
                    </button>
                  )}
                </div>
              </div>
            )}

            {!exactDuplicate && similarDomains.length > 0 && (
              <div className="mt-2 rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] p-3">
                <p className="text-xs font-medium text-[#5C645E] mb-2">
                  Similar existing domains:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {similarDomains.map((sim) => (
                    <button
                      key={sim.id}
                      type="button"
                      onClick={() => {
                        if (onSelectExisting) {
                          onSelectExisting(sim);
                          onClose();
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E3EBDD] bg-white px-2.5 py-1 text-xs font-medium text-[#1F2421] hover:border-[#A9DAB6] hover:text-[#477D5A] cursor-pointer"
                    >
                      <Check className="h-3 w-3 text-[#477D5A]" />
                      {sim.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="new-domain-desc"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Short description
            </label>
            <textarea
              id="new-domain-desc"
              rows={3}
              maxLength={220}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What topics, tools, or projects belong in this field?"
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#C46345]/40 bg-[#C46345]/10 px-3.5 py-2.5 text-xs text-[#9B3D22]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E3EBDD] bg-white px-4 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(exactDuplicate) || name.trim().length < 2}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF3E3] px-4 py-2 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {saving ? "Creating..." : "Create domain"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

