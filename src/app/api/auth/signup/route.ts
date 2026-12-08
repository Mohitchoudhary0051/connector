import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabaseAdminConfig, getSupabaseConfig } from "@/lib/env";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request) {
  try {
    const { isConfigured, urlError } = getSupabaseConfig();
    if (!isConfigured) {
      return NextResponse.json(
        {
          error:
            urlError ||
            "Supabase is not configured yet. Please check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
        },
        { status: 503 }
      );
    }

    if (!getSupabaseAdminConfig().isConfigured) {
      return NextResponse.json(
        {
          error:
            "Server signup key (SUPABASE_SERVICE_ROLE_KEY) is not configured yet. Add it to .env.local so invite-only signup can be enforced safely.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const fullName = String(body?.fullName ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");
    const inviteCode = String(body?.inviteCode ?? "").trim();

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const expectedCode = (process.env.INVITE_CODE ?? "").trim();
    if (!expectedCode) {
      return NextResponse.json(
        { error: "Server invite code is not set in .env.local (INVITE_CODE)." },
        { status: 500 }
      );
    }

    if (!safeCompare(inviteCode, expectedCode)) {
      return NextResponse.json(
        {
          error:
            "That invite code doesn't match. Ask your campus friend or admin for the current code.",
        },
        { status: 403 }
      );
    }

    const adminSupabase = createAdminClient();
    const { data: createdUser, error: createError } =
      await adminSupabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
        },
      });

    if (createError || !createdUser.user) {
      return NextResponse.json(
        { error: createError?.message || "Could not create account." },
        { status: 400 }
      );
    }

    // Establish the user's SSR session cookies immediately after creating the invited user
    const supabase = await createClient();
    const { data: sessionData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (signInError) {
      return NextResponse.json(
        {
          ok: true,
          needsSignIn: true,
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      ok: true,
      needsEmailConfirmation: !sessionData.session,
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong while creating your account." },
      { status: 500 }
    );
  }
}
