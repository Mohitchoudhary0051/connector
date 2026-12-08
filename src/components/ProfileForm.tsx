"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Plus, Sparkles, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  BRANCH_OPTIONS,
  SUGGESTED_SKILLS,
  YEAR_SEMESTER_OPTIONS,
} from "@/lib/constants";
import { Avatar } from "@/components/Avatar";
import { AddDomainModal } from "@/components/AddDomainModal";
import type { Domain, Profile } from "@/types/database";

interface ProfileFormProps {
  profile: Profile;
  initialDomains: Domain[];
  mode: "onboarding" | "edit";
}

export function ProfileForm({
  profile,
  initialDomains,
  mode,
}: ProfileFormProps) {
  const router = useRouter();
  const [domains, setDomains] = useState<Domain[]>(initialDomains);
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [yearSemester, setYearSemester] = useState(
    profile.year_semester || YEAR_SEMESTER_OPTIONS[1]
  );
  const [branch, setBranch] = useState(profile.branch || BRANCH_OPTIONS[0]);
  const [mainDomainId, setMainDomainId] = useState<string>(
    profile.main_domain_id ?? ""
  );
  const [skills, setSkills] = useState<string[]>(profile.skills ?? []);
  const [skillInput, setSkillInput] = useState("");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [canHelpWith, setCanHelpWith] = useState(profile.can_help_with ?? "");
  const [wantToLearn, setWantToLearn] = useState(profile.want_to_learn ?? "");
  const [openToMentoring, setOpenToMentoring] = useState(
    profile.open_to_mentoring
  );
  const [lookingForGuidance, setLookingForGuidance] = useState(
    profile.looking_for_guidance
  );

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showDomainModal, setShowDomainModal] = useState(false);

  const sortedDomains = useMemo(
    () => [...domains].sort((a, b) => a.name.localeCompare(b.name)),
    [domains]
  );

  function addSkill(raw: string) {
    const cleaned = raw.trim().replace(/,+$/, "");
    if (!cleaned) return;
    if (
      skills.some((s) => s.toLowerCase() === cleaned.toLowerCase()) ||
      skills.length >= 20
    ) {
      setSkillInput("");
      return;
    }
    setSkills((prev) => [...prev, cleaned]);
    setSkillInput("");
  }

  function removeSkill(skillToRemove: string) {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please pick an image file (JPG, PNG, or WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profile photo must be smaller than 5 MB.");
      return;
    }

    setError(null);
    setUploadingAvatar(true);

    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${profile.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        setError(uploadError.message);
        setUploadingAvatar(false);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);

      setAvatarUrl(publicUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not upload photo."
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!mainDomainId) {
      setError("Please pick your main domain / field of interest.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          avatar_url: avatarUrl,
          year_semester: yearSemester,
          branch,
          main_domain_id: mainDomainId,
          skills,
          bio: bio.trim(),
          can_help_with: canHelpWith.trim(),
          want_to_learn: wantToLearn.trim(),
          open_to_mentoring: openToMentoring,
          looking_for_guidance: lookingForGuidance,
          onboarding_completed: true,
        })
        .eq("id", profile.id);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }

      if (mode === "onboarding") {
        router.push("/chats");
        router.refresh();
      } else {
        setSavedNotice(true);
        setSaving(false);
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your profile."
      );
      setSaving(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Photo & Identity */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2] p-5">
          <div className="relative w-fit">
            <Avatar name={fullName || "Student"} src={avatarUrl} size="xl" />
            <label
              htmlFor="avatar-upload"
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#E5DDD0] bg-white text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
              title="Upload profile photo"
            >
              <Camera className="h-4 w-4" />
              <input
                id="avatar-upload"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="sr-only"
              />
            </label>
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#1F2421]">Profile photo</p>
            <p className="text-xs text-[#5C645E]">
              {uploadingAvatar
                ? "Uploading photo..."
                : "Helps seniors and batchmates recognize you around campus. Max 5 MB."}
            </p>
          </div>
        </div>

        {/* Basic Info */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="fullName"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Rohan Kulkarni"
              className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="yearSemester"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Year / Semester
            </label>
            <select
              id="yearSemester"
              value={yearSemester}
              onChange={(e) => setYearSemester(e.target.value)}
              className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
            >
              {YEAR_SEMESTER_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="branch"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Branch
            </label>
            <select
              id="branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
            >
              {BRANCH_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Main Domain */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="mainDomain"
              className="block text-sm font-medium text-[#1F2421]"
            >
              Main domain / field
            </label>
            <button
              type="button"
              onClick={() => setShowDomainModal(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3B6E57] hover:underline cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add missing domain
            </button>
          </div>
          <select
            id="mainDomain"
            required
            value={mainDomainId}
            onChange={(e) => setMainDomainId(e.target.value)}
            className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
          >
            <option value="">Select your primary domain...</option>
            {sortedDomains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {/* Skills */}
        <div>
          <label
            htmlFor="skill-input"
            className="block text-sm font-medium text-[#1F2421] mb-1.5"
          >
            Skills &amp; tools
          </label>
          <div className="flex gap-2">
            <input
              id="skill-input"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addSkill(skillInput);
                }
              }}
              placeholder="Type a skill (e.g. React, Verilog, PyTorch) and press Enter"
              className="flex-1 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addSkill(skillInput)}
              className="rounded-xl border border-[#E5DDD0] bg-white px-4 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
            >
              Add
            </button>
          </div>

          {skills.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 rounded-full border border-[#3B6E57]/25 bg-[#3B6E57]/10 px-3 py-1 text-xs font-medium text-[#2A5240]"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="rounded-full p-0.5 hover:bg-[#3B6E57]/20 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#5C645E] mr-1">Quick add:</span>
            {SUGGESTED_SKILLS.filter(
              (s) => !skills.some((existing) => existing.toLowerCase() === s.toLowerCase())
            )
              .slice(0, 8)
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addSkill(s)}
                  className="rounded-full border border-[#E5DDD0] bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] text-[#5C645E] hover:border-[#3B6E57] hover:text-[#1F2421] cursor-pointer"
                >
                  + {s}
                </button>
              ))}
          </div>
        </div>

        {/* Bio, Help & Learn */}
        <div className="space-y-4">
          <div>
            <label
              htmlFor="bio"
              className="block text-sm font-medium text-[#1F2421] mb-1.5"
            >
              Short bio
            </label>
            <textarea
              id="bio"
              rows={2}
              maxLength={280}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell friends what you're currently building, studying, or exploring this semester."
              className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="canHelpWith"
                className="block text-sm font-medium text-[#1F2421] mb-1.5"
              >
                What I can help with
              </label>
              <textarea
                id="canHelpWith"
                rows={3}
                maxLength={240}
                value={canHelpWith}
                onChange={(e) => setCanHelpWith(e.target.value)}
                placeholder="e.g. Lab doubts in Signals, Next.js project reviews, internship resume tips"
                className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="wantToLearn"
                className="block text-sm font-medium text-[#1F2421] mb-1.5"
              >
                What I want to learn
              </label>
              <textarea
                id="wantToLearn"
                rows={3}
                maxLength={240}
                value={wantToLearn}
                onChange={(e) => setWantToLearn(e.target.value)}
                placeholder="e.g. System design basics, Verilog testbenches, GATE math prep"
                className="w-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#3B6E57] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Mentoring / Guidance Badges */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label
            className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
              openToMentoring
                ? "border-[#3B6E57] bg-[#3B6E57]/8"
                : "border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#F3EDE3]/60"
            }`}
          >
            <input
              type="checkbox"
              checked={openToMentoring}
              onChange={(e) => setOpenToMentoring(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#3B6E57]"
            />
            <div>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1F2421]">
                <Sparkles className="h-3.5 w-3.5 text-[#3B6E57]" />
                Open to mentoring
              </span>
              <p className="mt-0.5 text-xs text-[#5C645E]">
                Juniors and peers can reach out to you for advice or project guidance.
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-colors ${
              lookingForGuidance
                ? "border-[#C46345] bg-[#C46345]/8"
                : "border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#F3EDE3]/60"
            }`}
          >
            <input
              type="checkbox"
              checked={lookingForGuidance}
              onChange={(e) => setLookingForGuidance(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#C46345]"
            />
            <div>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1F2421]">
                Looking for guidance
              </span>
              <p className="mt-0.5 text-xs text-[#5C645E]">
                Shows mentors you&apos;re eager to learn and looking for study direction.
              </p>
            </div>
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-[#C46345]/40 bg-[#C46345]/10 px-4 py-3 text-sm text-[#9B3D22]">
            {error}
          </div>
        )}

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-[#3B6E57]/35 bg-[#3B6E57]/10 px-4 py-3 text-sm text-[#244737]">
            <Check className="h-4 w-4" />
            Profile saved! Your changes are now visible to everyone on Connector.
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || uploadingAvatar}
            className="rounded-xl bg-[#3B6E57] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#2E5744] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving
              ? "Saving..."
              : mode === "onboarding"
              ? "Save profile & enter Connector"
              : "Save changes"}
          </button>
        </div>
      </form>

      <AddDomainModal
        isOpen={showDomainModal}
        onClose={() => setShowDomainModal(false)}
        existingDomains={domains}
        userId={profile.id}
        onDomainCreated={(newDomain) => {
          setDomains((prev) => [...prev, newDomain]);
          setMainDomainId(newDomain.id);
        }}
        onSelectExisting={(existing) => {
          setMainDomainId(existing.id);
        }}
      />
    </>
  );
}

