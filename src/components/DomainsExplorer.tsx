"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, MessageSquare, Plus, Search, Users } from "lucide-react";
import { AddDomainModal } from "@/components/AddDomainModal";
import type { Domain } from "@/types/database";

interface DomainWithStats extends Domain {
  memberCount: number;
  roomId: string | null;
}

interface DomainsExplorerProps {
  initialDomains: DomainWithStats[];
  userId: string;
}

export function DomainsExplorer({
  initialDomains,
  userId,
}: DomainsExplorerProps) {
  const [domains, setDomains] = useState<DomainWithStats[]>(initialDomains);
  const [query, setQuery] = useState("");
  const [showModal, setShowModal] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...domains].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return list;
    return list.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
    );
  }, [domains, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2421]">
            Engineering Domains
          </h1>
          <p className="mt-1 text-sm text-[#5C645E]">
            Every domain has its own chat room and study materials library.
            Missing your field? Add it below.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#DDF3E3] px-4 py-2.5 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add a domain
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A918C]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search domains (e.g. VLSI, Robotics, GATE)..."
          className="w-full rounded-xl border border-[#E3EBDD] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:outline-none"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((domain) => (
          <div
            key={domain.id}
            className="flex flex-col justify-between rounded-2xl border border-[#E3EBDD] bg-white p-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-serif text-lg font-semibold text-[#1F2421]">
                  {domain.name}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EDE3] px-2.5 py-0.5 text-xs font-medium text-[#5C645E]">
                  <Users className="h-3 w-3" />
                  {domain.memberCount}
                </span>
              </div>
              <p className="mt-2 text-sm text-[#5C645E] leading-relaxed">
                {domain.description}
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E3EBDD] flex flex-wrap items-center gap-2">
              <Link
                href={
                  domain.roomId
                    ? `/chats?room=${domain.roomId}`
                    : `/chats`
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBFCF7] border border-[#E3EBDD] px-3 py-1.5 text-xs font-medium text-[#1F2421] hover:border-[#A9DAB6] hover:text-[#477D5A] transition-colors"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat room
              </Link>
              <Link
                href={`/materials?domain=${domain.slug}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBFCF7] border border-[#E3EBDD] px-3 py-1.5 text-xs font-medium text-[#1F2421] hover:border-[#A9DAB6] hover:text-[#477D5A] transition-colors"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Materials
              </Link>
              <Link
                href={`/people?domain=${domain.id}`}
                className="ml-auto text-xs font-medium text-[#477D5A] hover:underline"
              >
                People &rarr;
              </Link>
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-[#E3EBDD] bg-white p-8 text-center space-y-3">
          <p className="text-sm text-[#5C645E]">
            No domains matched &ldquo;{query}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF3E3] px-4 py-2 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add &ldquo;{query.trim()}&rdquo; as a domain
          </button>
        </div>
      )}

      <AddDomainModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        existingDomains={domains}
        userId={userId}
        onDomainCreated={(newDomain) => {
          setDomains((prev) => [
            ...prev,
            { ...newDomain, memberCount: 0, roomId: null },
          ]);
        }}
      />
    </div>
  );
}

