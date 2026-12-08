import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Compass,
  GraduationCap,
  HeartHandshake,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/Avatar";
import { StartDmButton } from "@/components/StartDmButton";
import { ReportProfileButton } from "@/components/ReportProfileButton";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: member } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!member) {
    notFound();
  }

  let mainDomain = null;
  if (member.main_domain_id) {
    const { data: dom } = await supabase
      .from("domains")
      .select("*")
      .eq("id", member.main_domain_id)
      .maybeSingle();
    mainDomain = dom ?? null;
  }

  const profile: Profile = { ...(member as Profile), main_domain: mainDomain };
  const isMe = profile.id === user.id;

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        href="/people"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C645E] hover:text-[#1F2421]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to People
      </Link>

      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <Avatar
              name={profile.full_name || "Student"}
              src={profile.avatar_url}
              size="xl"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-2xl font-semibold text-[#1F2421]">
                  {profile.full_name}
                </h1>
                {profile.role === "admin" && (
                  <span className="rounded-full bg-[#3B6E57]/12 px-2.5 py-0.5 text-xs font-medium text-[#3B6E57]">
                    Admin
                  </span>
                )}
              </div>

              <p className="text-sm text-[#5C645E] flex flex-wrap items-center gap-x-3 gap-y-1">
                {profile.year_semester && (
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-4 w-4 text-[#8A918C]" />
                    {profile.year_semester}
                  </span>
                )}
                {profile.branch && <span>· {profile.branch}</span>}
              </p>

              {profile.main_domain && (
                <p className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD0] bg-[#FAF7F2] px-3 py-1 text-xs font-medium text-[#1F2421]">
                  <Compass className="h-3.5 w-3.5 text-[#3B6E57]" />
                  {profile.main_domain.name}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isMe ? (
              <Link
                href="/profile"
                className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-4 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3]"
              >
                Edit my profile
              </Link>
            ) : (
              <>
                <StartDmButton targetUserId={profile.id} className="px-4 py-2.5 text-sm" />
                <ReportProfileButton
                  targetUserId={profile.id}
                  targetName={profile.full_name}
                  reporterId={user.id}
                />
              </>
            )}
          </div>
        </div>

        {(profile.open_to_mentoring || profile.looking_for_guidance) && (
          <div className="flex flex-wrap gap-2">
            {profile.open_to_mentoring && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3B6E57]/12 px-3 py-1 text-xs font-medium text-[#2A5240]">
                <Sparkles className="h-3.5 w-3.5" />
                Open to mentoring
              </span>
            )}
            {profile.looking_for_guidance && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C46345]/12 px-3 py-1 text-xs font-medium text-[#9B3D22]">
                <HeartHandshake className="h-3.5 w-3.5" />
                Looking for guidance
              </span>
            )}
          </div>
        )}

        {profile.bio && (
          <div className="border-t border-[#E5DDD0] pt-5">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[#5C645E] mb-2">
              About
            </h2>
            <p className="text-sm text-[#1F2421] leading-relaxed whitespace-pre-line">
              {profile.bio}
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 border-t border-[#E5DDD0] pt-5">
          <div className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[#3B6E57] mb-1.5">
              What I can help with
            </h2>
            <p className="text-sm text-[#1F2421] leading-relaxed">
              {profile.can_help_with || "Not added yet."}
            </p>
          </div>

          <div className="rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-4">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[#C46345] mb-1.5">
              What I want to learn
            </h2>
            <p className="text-sm text-[#1F2421] leading-relaxed">
              {profile.want_to_learn || "Not added yet."}
            </p>
          </div>
        </div>

        <div className="border-t border-[#E5DDD0] pt-5">
          <h2 className="text-xs font-medium uppercase tracking-wider text-[#5C645E] mb-2.5">
            Skills &amp; tools
          </h2>
          {profile.skills && profile.skills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full border border-[#E5DDD0] bg-[#FAF7F2] px-3 py-1 text-xs font-medium text-[#1F2421]"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#5C645E]">No skills listed yet.</p>
          )}
        </div>

        {profile.main_domain && (
          <div className="border-t border-[#E5DDD0] pt-5 flex flex-wrap items-center gap-3">
            <Link
              href={`/materials?domain=${profile.main_domain.slug}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DDD0] bg-white px-3.5 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#3B6E57]" />
              Explore {profile.main_domain.name} materials
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
