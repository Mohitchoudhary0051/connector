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
            "Supabase is not configured yet. Please check .env.local.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter both your email and password." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError || !data.user) {
      return NextResponse.json(
        { error: signInError?.message || "Invalid email or password." },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, onboarding_completed, is_suspended")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profile?.is_suspended) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Your account has been suspended by an admin." },
        { status: 403 }
      );
    }

    const redirectTo =
      !profile || !profile.onboarding_completed ? "/onboarding" : "/chats";

    return NextResponse.json({
      ok: true,
      redirectTo,
      fullName: profile?.full_name || "",
    });
  } catch {
    return NextResponse.json(
      { error: "Could not sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
