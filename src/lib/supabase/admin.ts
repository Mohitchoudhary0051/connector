import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdminConfig } from "@/lib/env";

export function createAdminClient() {
  const { url, serviceRoleKey, isConfigured } = getSupabaseAdminConfig();
  if (!isConfigured) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not configured in .env.local."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
