"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton({ className = "" }: { className?: string }) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      className={`inline-flex items-center gap-2 rounded-xl border border-[#E3EBDD] bg-white px-3.5 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#F3EDE3] transition-colors cursor-pointer ${className}`}
    >
      <LogOut className="h-4 w-4 text-[#5C645E]" />
      <span>Sign out</span>
    </button>
  );
}

