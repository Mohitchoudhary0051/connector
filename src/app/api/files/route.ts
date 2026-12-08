import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_BUCKETS = new Set(["chat-files", "materials"]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bucket = searchParams.get("bucket") ?? "";
  const path = searchParams.get("path") ?? "";
  const download = searchParams.get("download") === "1";

  if (!ALLOWED_BUCKETS.has(bucket) || !path || path.includes("..")) {
    return NextResponse.json({ error: "Invalid file request." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: blob, error } = await supabase.storage
    .from(bucket)
    .download(path);

  if (error || !blob) {
    return NextResponse.json(
      { error: error?.message || "File not found." },
      { status: 404 }
    );
  }

  const fileName = path.split("/").pop() || "file";
  const contentType = blob.type || "application/octet-stream";
  const arrayBuffer = await blob.arrayBuffer();

  return new NextResponse(arrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": download
        ? `attachment; filename="${encodeURIComponent(fileName)}"`
        : `inline; filename="${encodeURIComponent(fileName)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}

