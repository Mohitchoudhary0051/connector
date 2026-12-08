"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Image as ImageIcon,
  Link2,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { buildStorageFileUrl, formatFileSize } from "@/lib/format";
import { ReportModal } from "@/components/chat/ReportModal";
import type { Domain, Material, MaterialType, Profile } from "@/types/database";

const MATERIAL_TYPES: Array<{
  value: MaterialType;
  label: string;
  hint: string;
}> = [
  { value: "pdf", label: "PDF / Document", hint: "Question papers, slides, lab manuals" },
  { value: "note", label: "Written Note", hint: "Quick markdown/text notes or attached doc" },
  { value: "image", label: "Image / Diagram", hint: "Handwritten whiteboard or circuit photos" },
  { value: "link", label: "External Link", hint: "YouTube playlist, GitHub repo, or article" },
];

const SUGGESTED_TAGS = [
  "Lecture Notes",
  "PYQs",
  "Cheat Sheet",
  "Lab Manual",
  "Roadmap",
  "Interview Prep",
  "Reference Book",
];

interface MaterialsLibraryProps {
  currentUser: Profile;
  domains: Domain[];
  initialMaterials: Material[];
  initialBookmarkIds: string[];
  initialDomainSlug?: string;
}

export function MaterialsLibrary({
  currentUser,
  domains,
  initialMaterials,
  initialBookmarkIds,
  initialDomainSlug = "",
}: MaterialsLibraryProps) {
  const supabase = useMemo(() => createClient(), []);

  const [materials, setMaterials] = useState<Material[]>(initialMaterials);
  const [bookmarkIds, setBookmarkIds] = useState<Set<string>>(
    () => new Set(initialBookmarkIds)
  );

  const initialDomain = domains.find((d) => d.slug === initialDomainSlug);
  const [selectedDomainId, setSelectedDomainId] = useState<string>(
    initialDomain?.id ?? ""
  );
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  // Upload modal state
  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [uploadDomainId, setUploadDomainId] = useState(
    initialDomain?.id ?? domains[0]?.id ?? ""
  );
  const [materialType, setMaterialType] = useState<MaterialType>("pdf");
  const [externalUrl, setExternalUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<{
    id: string;
    preview: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        "connector_cached_materials",
        JSON.stringify(materials.slice(0, 60))
      );
    } catch {
      // ignore quota errors
    }
  }, [materials]);

  const sortedDomains = useMemo(
    () => [...domains].sort((a, b) => a.name.localeCompare(b.name)),
    [domains]
  );

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of materials) {
      if (selectedDomainId && m.domain_id !== selectedDomainId) continue;
      for (const t of m.tags ?? []) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t);
  }, [materials, selectedDomainId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (selectedDomainId && m.domain_id !== selectedDomainId) return false;
      if (onlyBookmarked && !bookmarkIds.has(m.id)) return false;
      if (
        selectedTag &&
        !(m.tags ?? []).some((t) => t.toLowerCase() === selectedTag.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        m.title,
        m.description,
        m.domain?.name ?? "",
        m.uploader?.full_name ?? "",
        ...(m.tags ?? []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [
    materials,
    selectedDomainId,
    onlyBookmarked,
    bookmarkIds,
    selectedTag,
    search,
  ]);

  function addTag(raw: string) {
    const cleaned = raw.trim().replace(/,+$/, "");
    if (!cleaned) return;
    if (
      tags.some((t) => t.toLowerCase() === cleaned.toLowerCase()) ||
      tags.length >= 8
    ) {
      setTagInput("");
      return;
    }
    setTags((prev) => [...prev, cleaned]);
    setTagInput("");
  }

  async function handleToggleBookmark(materialId: string) {
    const isSaved = bookmarkIds.has(materialId);
    setBookmarkIds((prev) => {
      const next = new Set(prev);
      if (isSaved) next.delete(materialId);
      else next.add(materialId);
      return next;
    });

    if (isSaved) {
      await supabase
        .from("material_bookmarks")
        .delete()
        .eq("material_id", materialId)
        .eq("user_id", currentUser.id);
    } else {
      await supabase.from("material_bookmarks").insert({
        material_id: materialId,
        user_id: currentUser.id,
      });
    }
  }

  async function handleDeleteMaterial(material: Material) {
    await supabase
      .from("materials")
      .update({ is_removed: true })
      .eq("id", material.id);

    setMaterials((prev) => prev.filter((m) => m.id !== material.id));
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setUploadError(null);

    if (!title.trim()) {
      setUploadError("Please give this material a clear title.");
      return;
    }
    if (!uploadDomainId) {
      setUploadError("Please select a domain.");
      return;
    }

    if (materialType === "link") {
      try {
        const parsed = new URL(externalUrl.trim());
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          setUploadError("Link must start with https:// or http://");
          return;
        }
      } catch {
        setUploadError("Please enter a valid web link (starting with https://).");
        return;
      }
    } else if (materialType !== "note" && !file) {
      setUploadError("Please choose a file to upload.");
      return;
    } else if (materialType === "note" && !file && !description.trim()) {
      setUploadError("Write your note in the description or attach a file.");
      return;
    }

    setUploading(true);
    try {
      let fileUrl: string | null = null;
      let fileName: string | null = null;
      let fileSize: number | null = null;

      if (file) {
        if (file.size > 25 * 1024 * 1024) {
          setUploadError("File must be smaller than 25 MB.");
          setUploading(false);
          return;
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${currentUser.id}/${uploadDomainId}/${Date.now()}-${safeName}`;
        const { error: storageError } = await supabase.storage
          .from("materials")
          .upload(path, file);

        if (storageError) {
          setUploadError(storageError.message);
          setUploading(false);
          return;
        }

        fileUrl = path;
        fileName = file.name;
        fileSize = file.size;
      }

      const { data: created, error: insertError } = await supabase
        .from("materials")
        .insert({
          domain_id: uploadDomainId,
          uploader_id: currentUser.id,
          title: title.trim(),
          description: description.trim(),
          material_type: materialType,
          file_url: fileUrl,
          file_name: fileName,
          file_size: fileSize,
          external_url: materialType === "link" ? externalUrl.trim() : null,
          tags,
        })
        .select("*")
        .single();

      if (insertError) {
        setUploadError(insertError.message);
        setUploading(false);
        return;
      }

      if (created) {
        const domainObj = domains.find((d) => d.id === uploadDomainId) ?? null;
        const hydrated: Material = {
          ...(created as Material),
          uploader: {
            id: currentUser.id,
            full_name: currentUser.full_name,
            avatar_url: currentUser.avatar_url,
            year_semester: currentUser.year_semester,
            branch: currentUser.branch,
          },
          domain: domainObj
            ? { id: domainObj.id, name: domainObj.name, slug: domainObj.slug }
            : null,
        };
        setMaterials((prev) => [hydrated, ...prev]);
      }

      setTitle("");
      setDescription("");
      setExternalUrl("");
      setFile(null);
      setTags([]);
      setShowUpload(false);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not upload material."
      );
    } finally {
      setUploading(false);
    }
  }

  function renderTypeIcon(type: MaterialType) {
    switch (type) {
      case "pdf":
        return <FileText className="h-4 w-4 text-[#C46345]" />;
      case "image":
        return <ImageIcon className="h-4 w-4 text-[#2D6F74]" />;
      case "link":
        return <Link2 className="h-4 w-4 text-[#477D5A]" />;
      case "note":
        return <StickyNote className="h-4 w-4 text-[#8B6F47]" />;
    }
  }

  const activeDomainObj = domains.find((d) => d.id === selectedDomainId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F2421]">
            {activeDomainObj
              ? `${activeDomainObj.name} Library`
              : "Materials Library"}
          </h1>
          <p className="mt-1 text-sm text-[#5C645E]">
            {activeDomainObj
              ? activeDomainObj.description
              : "Shared lecture notes, PYQs, PDFs, diagrams, and useful study links across every domain."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (selectedDomainId) setUploadDomainId(selectedDomainId);
            setShowUpload(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#DDF3E3] px-4 py-2.5 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Share material
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-[#E3EBDD] bg-white p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A918C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, topics, notes, or uploader..."
              className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] pl-10 pr-3.5 py-2.5 text-sm text-[#1F2421] placeholder:text-[#8A918C] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Filter by domain"
              value={selectedDomainId}
              onChange={(e) => {
                setSelectedDomainId(e.target.value);
                setSelectedTag("");
              }}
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

          <div className="md:col-span-3 flex items-center">
            <button
              type="button"
              onClick={() => setOnlyBookmarked((prev) => !prev)}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                onlyBookmarked
                  ? "border-[#A9DAB6] bg-[#DDF3E3] text-[#355E43]"
                  : "border-[#E3EBDD] bg-[#FBFCF7] text-[#1F2421] hover:bg-[#F3EDE3]"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${onlyBookmarked ? "fill-current" : ""}`}
              />
              Bookmarked ({bookmarkIds.size})
            </button>
          </div>
        </div>

        {availableTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-medium text-[#5C645E] mr-1">
              Tags:
            </span>
            <button
              type="button"
              onClick={() => setSelectedTag("")}
              className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                selectedTag === ""
                  ? "bg-[#E7EDF7] text-[#355B8A]"
                  : "border border-[#E3EBDD] bg-[#FBFCF7] text-[#5C645E]"
              }`}
            >
              All
            </button>
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setSelectedTag((prev) => (prev === tag ? "" : tag))
                }
                className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer ${
                  selectedTag === tag
                    ? "bg-[#DDF3E3] text-[#285C3D]"
                    : "border border-[#E3EBDD] bg-[#FBFCF7] text-[#1F2421] hover:border-[#A9DAB6]"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Materials Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E3EBDD] bg-white p-10 text-center space-y-3">
          <BookOpen className="mx-auto h-8 w-8 text-[#8A918C]" />
          <h2 className="font-serif text-lg font-semibold text-[#1F2421]">
            No study materials here yet
          </h2>
          <p className="text-sm text-[#5C645E] max-w-md mx-auto">
            Be the first in your batch to upload notes, past papers, or a helpful playlist link!
          </p>
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF3E3] px-4 py-2 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Upload first material
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E3EBDD] bg-white divide-y divide-[#E5DDD0]">
          {filtered.map((item) => {
            const isBookmarked = bookmarkIds.has(item.id);
            const canDelete =
              item.uploader_id === currentUser.id ||
              currentUser.role === "admin";

            return (
              <article
                key={item.id}
                className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-[#FBFCF7]/60 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E3EBDD] bg-[#FBFCF7] px-2.5 py-0.5 text-xs font-medium text-[#1F2421]">
                      {renderTypeIcon(item.material_type)}
                      <span className="capitalize">{item.material_type}</span>
                    </span>
                    {item.domain && (
                      <span className="text-xs font-medium text-[#477D5A]">
                        {item.domain.name}
                      </span>
                    )}
                    <span className="text-xs text-[#8A918C]">
                      · Shared by{" "}
                      <Link
                        href={`/people/${item.uploader_id}`}
                        className="font-medium text-[#5C645E] hover:text-[#1F2421] hover:underline"
                      >
                        {item.uploader?.full_name || "Member"}
                      </Link>
                    </span>
                    {item.file_size ? (
                      <span className="text-xs text-[#8A918C]">
                        · {formatFileSize(item.file_size)}
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#1F2421] leading-snug">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="mt-1 text-sm text-[#5C645E] whitespace-pre-line leading-relaxed max-w-3xl">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {item.tags && item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {item.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSelectedTag(tag)}
                          className="rounded-md bg-[#F3EDE3] px-2.5 py-0.5 text-xs font-medium text-[#1F2421] hover:bg-[#E8F1E6] cursor-pointer"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleBookmark(item.id)}
                      title={isBookmarked ? "Remove bookmark" : "Bookmark"}
                      className={`rounded-lg p-2 transition-colors cursor-pointer ${
                        isBookmarked
                          ? "text-[#477D5A] bg-[#E7F5EA]"
                          : "text-[#5C645E] hover:bg-[#F3EDE3]"
                      }`}
                    >
                      <Bookmark
                        className={`h-4 w-4 ${isBookmarked ? "fill-current" : ""}`}
                      />
                    </button>
                    {item.uploader_id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({
                            id: item.id,
                            preview: item.title,
                          })
                        }
                        title="Report material"
                        className="rounded-lg p-2 text-[#5C645E] hover:bg-[#F3EDE3] hover:text-[#C46345] cursor-pointer"
                      >
                        <Flag className="h-4 w-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMaterial(item)}
                        title="Remove material"
                        className="rounded-lg p-2 text-[#5C645E] hover:bg-[#C46345]/10 hover:text-[#9B3D22] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {item.external_url && (
                      <a
                        href={item.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF3E3] px-3.5 py-2 text-xs font-medium text-[#285C3D] hover:bg-[#B9E2C3]"
                      >
                        Open link
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}

                    {item.file_url && (
                      <>
                        <a
                          href={buildStorageFileUrl("materials", item.file_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3]"
                        >
                          View
                        </a>
                        <a
                          href={buildStorageFileUrl(
                            "materials",
                            item.file_url,
                            true
                          )}
                          download={item.file_name || "material"}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF3E3] px-3.5 py-2 text-xs font-medium text-[#285C3D] hover:bg-[#B9E2C3]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#53675A]/25 px-4 py-6 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#E3EBDD] bg-white p-6 space-y-5 my-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1F2421]">
                  Share study material
                </h2>
                <p className="mt-0.5 text-xs text-[#5C645E]">
                  Upload PDFs, notes, images, or helpful links to a domain library.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-lg p-1.5 text-[#5C645E] hover:bg-[#F3EDE3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1F2421] mb-1">
                    Domain
                  </label>
                  <select
                    value={uploadDomainId}
                    onChange={(e) => setUploadDomainId(e.target.value)}
                    className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
                  >
                    {sortedDomains.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1F2421] mb-1">
                    Material type
                  </label>
                  <select
                    value={materialType}
                    onChange={(e) => {
                      setMaterialType(e.target.value as MaterialType);
                      setFile(null);
                      setExternalUrl("");
                    }}
                    className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
                  >
                    {MATERIAL_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F2421] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Digital Design Verilog Cheatsheet & PYQs"
                  className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
                />
              </div>

              {materialType === "link" ? (
                <div>
                  <label className="block text-xs font-medium text-[#1F2421] mb-1">
                    URL
                  </label>
                  <input
                    type="url"
                    required
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[#1F2421] mb-1">
                    File {materialType === "note" ? "(optional for text notes)" : ""}
                  </label>
                  <input
                    type="file"
                    accept={
                      materialType === "pdf"
                        ? ".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
                        : materialType === "image"
                        ? "image/*"
                        : "*"
                    }
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-[#5C645E] file:mr-3 file:rounded-xl file:border file:border-[#E3EBDD] file:bg-[#FBFCF7] file:px-3 file:py-2 file:text-xs file:font-medium file:text-[#1F2421] hover:file:bg-[#F3EDE3]"
                  />
                  {file && (
                    <p className="mt-1 text-[11px] text-[#477D5A]">
                      Selected: {file.name} ({formatFileSize(file.size)})
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1F2421] mb-1">
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is covered, which semester/subject it helps with, or paste quick notes..."
                  className="w-full rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3.5 py-2 text-sm text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F2421] mb-1">
                  Topic tags
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addTag(tagInput);
                      }
                    }}
                    placeholder="Type tag & press Enter"
                    className="flex-1 rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] px-3 py-2 text-xs text-[#1F2421] focus:border-[#A9DAB6] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => addTag(tagInput)}
                    className="rounded-xl border border-[#E3EBDD] bg-white px-3 py-2 text-xs font-medium hover:bg-[#F3EDE3] cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                {tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-full bg-[#DDF3E3] px-2.5 py-0.5 text-xs font-medium text-[#355E43]"
                      >
                        #{t}
                        <button
                          type="button"
                          onClick={() =>
                            setTags((prev) => prev.filter((x) => x !== t))
                          }
                          className="cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUGGESTED_TAGS.filter((t) => !tags.includes(t))
                    .slice(0, 5)
                    .map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => addTag(t)}
                        className="rounded-full border border-[#E3EBDD] bg-[#FBFCF7] px-2.5 py-0.5 text-[11px] text-[#5C645E] hover:border-[#A9DAB6] cursor-pointer"
                      >
                        + {t}
                      </button>
                    ))}
                </div>
              </div>

              {uploadError && (
                <div className="rounded-xl border border-[#C46345]/40 bg-[#C46345]/10 px-3 py-2 text-xs text-[#9B3D22]">
                  {uploadError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="rounded-xl border border-[#E3EBDD] bg-white px-4 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3EDE3] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="rounded-xl bg-[#DDF3E3] px-4 py-2 text-xs font-medium text-[#285C3D] hover:bg-[#B9E2C3] disabled:opacity-60 cursor-pointer"
                >
                  {uploading ? "Uploading..." : "Publish material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportTarget && (
        <ReportModal
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType="material"
          targetId={reportTarget.id}
          targetPreview={reportTarget.preview}
          reporterId={currentUser.id}
        />
      )}
    </div>
  );
}

