import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/env";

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

    if (inviteCode !== expectedCode) {
      return NextResponse.json(
        {
          error:
            "That invite code doesn't match. Ask your campus friend or admin for the current code.",
        },
        { status: 403 }
      );
    }

    const supabase = await createClient();
    const origin = new URL(request.url).origin;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      needsEmailConfirmation: !data.session,
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong while creating your account." },
      { status: 500 }
    );
  }
}

