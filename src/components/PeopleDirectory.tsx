"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Compass,
  HeartHandshake,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { StartDmButton } from "@/components/StartDmButton";
import { BRANCH_OPTIONS, YEAR_SEMESTER_OPTIONS } from "@/lib/constants";
import type { Domain, Profile } from "@/types/database";

interface PeopleDirectoryProps {
  profiles: Profile[];
  domains: Domain[];
  currentUserId: string;
  initialDomainId?: string;
}

type MentoringFilter = "all" | "mentors" | "guidance";

export function PeopleDirectory({
  profiles,
  domains,
  currentUserId,
  initialDomainId = "",
}: PeopleDirectoryProps) {
  const [search, setSearch] = useState("");
  const [domainId, setDomainId] = useState(initialDomainId);
  const [year, setYear] = useState("");
  const [branch, setBranch] = useState("");
  const [mentoringFilter, setMentoringFilter] =
    useState<MentoringFilter>("all");

  const sortedDomains = useMemo(
    () => [...domains].sort((a, b) => a.name.localeCompare(b.name)),
    [domains]
  );

  const availableYears = useMemo(() => {
    const set = new Set<string>(YEAR_SEMESTER_OPTIONS);
    for (const p of profiles) {
      if (p.year_semester) set.add(p.year_semester);
    }
    return Array.from(set);
  }, [profiles]);

  const availableBranches = useMemo(() => {
    const set = new Set<string>(BRANCH_OPTIONS);
    for (const p of profiles) {
      if (p.branch) set.add(p.branch);
    }
    return Array.from(set);
  }, [profiles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return profiles.filter((p) => {
      if (domainId && p.main_domain_id !== domainId) return false;
      if (year && p.year_semester !== year) return false;
      if (branch && p.branch !== branch) return false;
      if (mentoringFilter === "mentors" && !p.open_to_mentoring) return false;
      if (mentoringFilter === "guidance" && !p.looking_for_guidance)
        return false;

      if (!q) return true;

      const haystack = [
        p.full_name,
        p.branch,
        p.year_semester,
        p.bio,
        p.can_help_with,
        p.want_to_learn,
        p.main_domain?.name ?? "",
        ...(p.skills ?? []),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [profiles, search, domainId, year, branch, mentoringFilter]);

  const hasActiveFilters =
    Boolean(search) ||
    Boolean(domainId) ||
    Boolean(year) ||
    Boolean(branch) ||
    mentoringFilter !== "all";

  function clearAll() {
    setSearch("");
    setDomainId("");
    setYear("");
    setBranch("");
    setMentoringFilter("all");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2421]">
            Find People
          </h1>
          <p className="mt-1 text-sm text-[#5C645E]">
            Discover seniors and batchmates by field, skills, or mentoring availability.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E3EBDD] bg-white px-3.5 py-1.5 text-xs font-medium text-[#5C645E]">
          <Users className="h-3.5 w-3.5 text-[#477D5A]" />
          <span>
            {filtered.length} of {profiles.length}{" "}
            {profiles.length === 1 ? "member" : "members"}
          </span>
        </div>
      </div>

      {/* Search and Filter Bar */}
      <div className="rounded-2xl border border-[#E3EBDD] bg-white p-4 sm:p-5 space-y-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A918C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or skill (e.g. React, Verilog, GATE)..."
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] pl-10 pr-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by domain"
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2.5 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            >
              <option value="">All domains</option>
              {sortedDomains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2.5 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            >
              <option value="">All years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2.5 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            >
              <option value="">All branches</option>
              {availableBranches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMentoringFilter("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mentoringFilter === "all"
                  ? "bg-[#E7EDF7] text-[#355B8A]"
                  : "border border-[#E3EBDD] bg-[#FBFCF7] text-[#5C645E] hover:text-[#1F2421]"
              }`}
            >
              Everyone
            </button>
            <button
              type="button"
              onClick={() =>
                setMentoringFilter((prev) =>
                  prev === "mentors" ? "all" : "mentors"
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mentoringFilter === "mentors"
                  ? "bg-[#DDF3E3] text-[#285C3D]"
                  : "border border-[#E3EBDD] bg-[#FBFCF7] text-[#355E43] hover:border-[#A9DAB6]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Open to mentoring
            </button>
            <button
              type="button"
              onClick={() =>
                setMentoringFilter((prev) =>
                  prev === "guidance" ? "all" : "guidance"
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mentoringFilter === "guidance"
                  ? "bg-[#F9DDD2] text-[#914B37]"
                  : "border border-[#E3EBDD] bg-[#FBFCF7] text-[#9B3D22] hover:border-[#E99B7D]"
              }`}
            >
              <HeartHandshake className="h-3.5 w-3.5" />
              Looking for guidance
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5C645E] hover:text-[#1F2421] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E3EBDD] bg-white p-10 text-center space-y-3">
          <p className="font-serif text-lg font-semibold text-[#1F2421]">
            No matching profiles yet
          </p>
          <p className="text-sm text-[#5C645E]">
            Try clearing a filter or searching for a broader skill or domain.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAll}
              className="rounded-xl bg-[#DDF3E3] px-4 py-2 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] cursor-pointer"
            >
              Show all members
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((member) => {
            const isMe = member.id === currentUserId;
            const visibleSkills = (member.skills ?? []).slice(0, 4);
            const extraSkills = Math.max(
              0,
              (member.skills?.length ?? 0) - visibleSkills.length
            );

            return (
              <article
                key={member.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E3EBDD] bg-white p-5 space-y-4 hover:border-[#CFC4B2] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <Link href={`/people/${member.id}`} className="shrink-0">
                      <Avatar
                        name={member.full_name || "Student"}
                        src={member.avatar_url}
                        size="md"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/people/${member.id}`}
                        className="font-serif text-lg font-semibold text-[#1F2421] hover:text-[#477D5A] truncate block leading-snug"
                      >
                        {member.full_name}
                      </Link>
                      <p className="text-xs text-[#5C645E] truncate">
                        {[member.year_semester, member.branch]
                          .filter(Boolean)
                          .join(" · ") || "Engineering Student"}
                      </p>
                    </div>
                  </div>

                  {/* Domain & Status Badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {member.main_domain && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#E3EBDD] bg-[#FBFCF7] px-2.5 py-0.5 text-xs font-medium text-[#1F2421]">
                        <Compass className="h-3 w-3 text-[#477D5A]" />
                        {member.main_domain.name}
                      </span>
                    )}
                    {member.open_to_mentoring && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF3E3] px-2.5 py-0.5 text-xs font-medium text-[#355E43]">
                        <Sparkles className="h-3 w-3" />
                        Open to mentoring
                      </span>
                    )}
                    {member.looking_for_guidance && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#C46345]/12 px-2.5 py-0.5 text-xs font-medium text-[#9B3D22]">
                        Looking for guidance
                      </span>
                    )}
                  </div>

                  {/* Bio or Help snippet */}
                  {(member.can_help_with || member.bio) && (
                    <p className="text-sm text-[#5C645E] line-clamp-2 leading-relaxed">
                      {member.can_help_with
                        ? `Can help with: ${member.can_help_with}`
                        : member.bio}
                    </p>
                  )}

                  {/* Skills */}
                  {visibleSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {visibleSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-[#F3EDE3] px-2 py-0.5 text-[11px] font-medium text-[#1F2421]"
                        >
                          {skill}
                        </span>
                      ))}
                      {extraSkills > 0 && (
                        <span className="rounded-md bg-[#FBFCF7] px-2 py-0.5 text-[11px] text-[#5C645E]">
                          +{extraSkills}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E3EBDD] flex items-center justify-between gap-2">
                  <Link
                    href={`/people/${member.id}`}
                    className="text-xs font-medium text-[#5C645E] hover:text-[#1F2421] py-1"
                  >
                    View full profile
                  </Link>

                  {isMe ? (
                    <Link
                      href="/profile"
                      className="rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-1.5 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3]"
                    >
                      Edit profile
                    </Link>
                  ) : (
                    <StartDmButton targetUserId={member.id} />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

