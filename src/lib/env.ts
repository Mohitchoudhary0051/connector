export function getSupabaseConfig() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const url = rawUrl.replace(/\/+$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  let urlError: string | null = null;
  let isValidUrl = false;

  if (!url || url.includes("your-supabase-project-url")) {
    urlError = "NEXT_PUBLIC_SUPABASE_URL is still a placeholder.";
  } else {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        urlError = "NEXT_PUBLIC_SUPABASE_URL must start with https://";
      } else if (parsed.hostname === "supabase.com") {
        urlError =
          "You pasted the Supabase dashboard webpage link instead of the Project URL. Copy the Project URL from Project Settings -> Data API / API (it looks like https://abcdefg.supabase.co).";
      } else if (parsed.pathname && parsed.pathname !== "/") {
        urlError =
          "NEXT_PUBLIC_SUPABASE_URL should only be the base URL (like https://abcdefg.supabase.co) with no extra path after .supabase.co.";
      } else {
        isValidUrl = true;
      }
    } catch {
      urlError = "NEXT_PUBLIC_SUPABASE_URL is not a valid URL.";
    }
  }

  const isValidKey =
    anonKey.length > 20 && !anonKey.includes("your-supabase-anon");

  return {
    url,
    anonKey,
    urlError,
    isConfigured: isValidUrl && isValidKey,
  };
}

export function getSupabaseAdminConfig() {
  const { url, isConfigured: baseConfigured, urlError } = getSupabaseConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const isValidServiceKey =
    serviceRoleKey.length > 20 &&
    !serviceRoleKey.includes("your-supabase-service-role");

  return {
    url,
    serviceRoleKey,
    urlError,
    isConfigured: baseConfigured && isValidServiceKey,
  };
}
