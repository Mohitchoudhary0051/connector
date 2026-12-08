"use client";

import { useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Flag,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/Avatar";
import { formatDayLabel, formatTime } from "@/lib/format";
import type { Domain, Material, Profile, Report } from "@/types/database";

export interface EnrichedReport extends Report {
  reporter_name: string;
  target_preview: string;
  target_author_id: string | null;
  target_author_name: string | null;
}

interface AdminConsoleProps {
  currentAdminId: string;
  initialReports: EnrichedReport[];
  initialMembers: Profile[];
  initialMaterials: Material[];
  initialDomains: Domain[];
}

export function AdminConsole({
  currentAdminId,
  initialReports,
  initialMembers,
  initialMaterials,
  initialDomains,
}: AdminConsoleProps) {
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<"reports" | "members" | "content">("reports");
  const [reports, setReports] = useState<EnrichedReport[]>(initialReports);
  const [members, setMembers] = useState<Profile[]>(initialMembers);
  const [materials, setMaterials] = useState<Material[]>(initialMaterials);
  const [domains, setDomains] = useState<Domain[]>(initialDomains);
  const [memberSearch, setMemberSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const openReportCount = reports.filter((r) => r.status === "open").length;

  async function handleResolveReport(
    report: EnrichedReport,
    action: "remove_content" | "dismiss"
  ) {
    setBusyId(report.id);
    try {
      if (action === "remove_content") {
        if (report.target_type === "message") {
          await supabase
            .from("messages")
            .update({
              is_deleted: true,
              deleted_by: currentAdminId,
              content: "",
            })
            .eq("id", report.target_id);
        } else if (report.target_type === "material") {
          await supabase
            .from("materials")
            .update({ is_removed: true })
            .eq("id", report.target_id);
          setMaterials((prev) => prev.filter((m) => m.id !== report.target_id));
        } else if (report.target_type === "profile") {
          await supabase
            .from("profiles")
            .update({ is_suspended: true })
            .eq("id", report.target_id);
          setMembers((prev) =>
            prev.map((m) =>
              m.id === report.target_id ? { ...m, is_suspended: true } : m
            )
          );
        }
      }

      const status = action === "remove_content" ? "resolved" : "dismissed";
      await supabase
        .from("reports")
        .update({
          status,
          resolved_by: currentAdminId,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", report.id);

      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status } : r))
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleSuspend(member: Profile) {
    if (member.id === currentAdminId) return;
    setBusyId(member.id);
    const nextVal = !member.is_suspended;
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ is_suspended: nextVal })
        .eq("id", member.id);

      if (!error) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === member.id ? { ...m, is_suspended: nextVal } : m
          )
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleRole(member: Profile) {
    if (member.id === currentAdminId) return;
    setBusyId(member.id);
    const nextRole = member.role === "admin" ? "member" : "admin";
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ role: nextRole })
        .eq("id", member.id);

      if (!error) {
        setMembers((prev) =>
          prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m))
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveMaterial(materialId: string) {
    setBusyId(materialId);
    try {
      await supabase
        .from("materials")
        .update({ is_removed: true })
        .eq("id", materialId);
      setMaterials((prev) => prev.filter((m) => m.id !== materialId));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteDomain(domainId: string) {
    setBusyId(domainId);
    try {
      const { error } = await supabase
        .from("domains")
        .delete()
        .eq("id", domainId);
      if (!error) {
        setDomains((prev) => prev.filter((d) => d.id !== domainId));
      }
    } finally {
      setBusyId(null);
    }
  }

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        (m.email ?? "").toLowerCase().includes(q) ||
        (m.branch ?? "").toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2421]">
          Admin &amp; Safety Tools
        </h1>
        <p className="mt-1 text-sm text-[#5C645E]">
          Review reports, remove inappropriate messages or materials, and manage member access.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E3EBDD] pb-3">
        <button
          type="button"
          onClick={() => setTab("reports")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium cursor-pointer ${
            tab === "reports"
              ? "bg-[#DDF3E3] text-[#285C3D]"
              : "border border-[#E3EBDD] bg-white text-[#1F2421] hover:bg-[#F3EDE3]"
          }`}
        >
          <Flag className="h-4 w-4" />
          Reports
          {openReportCount > 0 && (
            <span className="rounded-full bg-[#F9DDD2] text-[#914B37] px-2 py-0.5 text-[11px] font-semibold text-white">
              {openReportCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab("members")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium cursor-pointer ${
            tab === "members"
              ? "bg-[#DDF3E3] text-[#285C3D]"
              : "border border-[#E3EBDD] bg-white text-[#1F2421] hover:bg-[#F3EDE3]"
          }`}
        >
          <Users className="h-4 w-4" />
          Members ({members.length})
        </button>

        <button
          type="button"
          onClick={() => setTab("content")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium cursor-pointer ${
            tab === "content"
              ? "bg-[#DDF3E3] text-[#285C3D]"
              : "border border-[#E3EBDD] bg-white text-[#1F2421] hover:bg-[#F3EDE3]"
          }`}
        >
          <ShieldAlert className="h-4 w-4" />
          Materials &amp; Domains
        </button>
      </div>

      {/* Tab 1: Reports */}
      {tab === "reports" && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="rounded-2xl border border-[#E3EBDD] bg-white p-8 text-center text-sm text-[#5C645E]">
              No reports submitted yet. Everything looks calm on campus!
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl border border-[#E3EBDD] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#E3EBDD] bg-[#FBFCF7] px-2.5 py-0.5 text-xs font-medium capitalize text-[#1F2421]">
                      {rep.target_type}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        rep.status === "open"
                          ? "bg-[#C46345]/15 text-[#9B3D22]"
                          : rep.status === "resolved"
                          ? "bg-[#DDF3E3] text-[#355E43]"
                          : "bg-[#F3EDE3] text-[#5C645E]"
                      }`}
                    >
                      {rep.status}
                    </span>
                    <span className="text-xs text-[#5C645E]">
                      Reported by <strong>{rep.reporter_name}</strong> ·{" "}
                      {formatDayLabel(rep.created_at)} at{" "}
                      {formatTime(rep.created_at)}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium text-[#1F2421]">
                    Reason: {rep.reason}
                  </p>
                  {rep.details && (
                    <p className="mt-1 text-xs text-[#5C645E]">{rep.details}</p>
                  )}
                </div>

                <div className="rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] p-3 text-xs text-[#1F2421]">
                  <p className="font-medium text-[#5C645E] mb-1">
                    Reported content
                    {rep.target_author_name
                      ? ` (by ${rep.target_author_name})`
                      : ""}
                    :
                  </p>
                  <p className="whitespace-pre-wrap">{rep.target_preview}</p>
                </div>

                {rep.status === "open" && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => handleResolveReport(rep, "remove_content")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F9DDD2] text-[#914B37] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#F4C8B6] disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {rep.target_type === "profile"
                        ? "Suspend user"
                        : "Remove content"}
                    </button>

                    {rep.target_author_id &&
                      rep.target_author_id !== currentAdminId && (
                        <button
                          type="button"
                          disabled={busyId === rep.target_author_id}
                          onClick={() => {
                            const author = members.find(
                              (m) => m.id === rep.target_author_id
                            );
                            if (author && !author.is_suspended) {
                              handleToggleSuspend(author);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#C46345]/40 bg-white px-3.5 py-2 text-xs font-medium text-[#9B3D22] hover:bg-[#C46345]/10 cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Suspend author
                        </button>
                      )}

                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => handleResolveReport(rep, "dismiss")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3EBDD] bg-white px-3.5 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#477D5A]" />
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Members */}
      {tab === "members" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A918C]" />
            <input
              type="search"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search members by name, email, or branch..."
              className="w-full rounded-xl border border-[#E3EBDD] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-[#E3EBDD] bg-white divide-y divide-[#E5DDD0]">
            {filteredMembers.map((member) => {
              const isSelf = member.id === currentAdminId;
              return (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={member.full_name}
                      src={member.avatar_url}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-[#1F2421] truncate">
                          {member.full_name}
                        </p>
                        {member.role === "admin" && (
                          <span className="rounded-full bg-[#DDF3E3] px-2 py-0.5 text-[11px] font-medium text-[#477D5A]">
                            Admin
                          </span>
                        )}
                        {member.is_suspended && (
                          <span className="rounded-full bg-[#C46345]/15 px-2 py-0.5 text-[11px] font-medium text-[#9B3D22]">
                            Suspended
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5C645E] truncate">
                        {[member.email, member.year_semester, member.branch]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === member.id}
                        onClick={() => handleToggleRole(member)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-1.5 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        {member.role === "admin" ? "Make member" : "Make admin"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === member.id}
                        onClick={() => handleToggleSuspend(member)}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          member.is_suspended
                            ? "bg-[#DDF3E3] text-[#285C3D] hover:bg-[#B9E2C3]"
                            : "border border-[#C46345]/40 bg-white text-[#9B3D22] hover:bg-[#C46345]/10"
                        }`}
                      >
                        {member.is_suspended ? (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            Reactivate
                          </>
                        ) : (
                          <>
                            <Ban className="h-3.5 w-3.5" />
                            Suspend
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Materials & Domains */}
      {tab === "content" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E3EBDD] bg-white p-5 space-y-3">
            <h2 className="font-serif text-lg font-semibold text-[#1F2421]">
              Recent Materials ({materials.length})
            </h2>
            <div className="divide-y divide-[#E5DDD0] max-h-96 overflow-y-auto">
              {materials.length === 0 ? (
                <p className="py-4 text-xs text-[#5C645E]">
                  No active materials.
                </p>
              ) : (
                materials.map((mat) => (
                  <div
                    key={mat.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1F2421] truncate">
                        {mat.title}
                      </p>
                      <p className="text-xs text-[#5C645E] truncate">
                        {mat.domain?.name} · {mat.uploader?.full_name}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === mat.id}
                      onClick={() => handleRemoveMaterial(mat.id)}
                      className="shrink-0 rounded-lg border border-[#C46345]/30 px-2.5 py-1 text-xs font-medium text-[#9B3D22] hover:bg-[#C46345]/10 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E3EBDD] bg-white p-5 space-y-3">
            <h2 className="font-serif text-lg font-semibold text-[#1F2421]">
              Domains ({domains.length})
            </h2>
            <div className="divide-y divide-[#E5DDD0] max-h-96 overflow-y-auto">
              {domains.map((dom) => (
                <div
                  key={dom.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1F2421] truncate">
                      {dom.name}
                    </p>
                    <p className="text-xs text-[#5C645E] truncate">
                      {dom.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === dom.id}
                    onClick={() => handleDeleteDomain(dom.id)}
                    className="shrink-0 rounded-lg border border-[#C46345]/30 px-2.5 py-1 text-xs font-medium text-[#9B3D22] hover:bg-[#C46345]/10 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

