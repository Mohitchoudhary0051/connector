import Link from "next/link";
import { ConnectorLogo } from "@/components/ConnectorLogo";
import { getSupabaseConfig } from "@/lib/env";

export default function SetupPage() {
  const { isConfigured, urlError } = getSupabaseConfig();

  return (
    <main className="min-h-screen bg-[#FBFCF7] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-xl rounded-2xl border border-[#E3EBDD] bg-white p-8">
        <div className="flex items-center gap-3 mb-6">
          <ConnectorLogo size={36} />
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#5C645E]">
              Connector Setup
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#1F2421]">
              {isConfigured ? "Supabase is connected!" : "Connect your Supabase project"}
            </h1>
          </div>
        </div>

        {isConfigured ? (
          <div className="space-y-4">
            <p className="text-sm text-[#5C645E] leading-relaxed">
              Your environment variables look ready. You can now sign up as the first
              user (you&apos;ll automatically become the campus admin).
            </p>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center rounded-xl bg-[#DDF3E3] px-5 py-2.5 text-sm font-medium text-[#285C3D] hover:bg-[#B9E2C3] transition-colors"
            >
              Go to Sign Up
            </Link>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-[#1F2421] leading-relaxed">
            <p className="text-[#5C645E]">
              {urlError ? (
                <span className="block mb-2 rounded-xl border border-[#C46345]/35 bg-[#C46345]/10 px-3.5 py-2.5 text-[#9B3D22]">
                  {urlError}
                </span>
              ) : null}
              Open the <code className="rounded bg-[#F3EDE3] px-1.5 py-0.5 text-xs">.env.local</code> file
              in your project folder and check the two lines from
              your Supabase dashboard (<strong>Project Settings &rarr; Data API / API</strong>):
            </p>

            <pre className="overflow-x-auto rounded-xl border border-[#E3EBDD] bg-[#FBFCF7] p-4 text-xs text-[#1F2421]">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
INVITE_CODE=your-secret-invite-code`}
            </pre>

            <ol className="list-decimal pl-5 space-y-1.5 text-[#5C645E]">
              <li>Save <code className="rounded bg-[#F3EDE3] px-1.5 py-0.5 text-xs">.env.local</code>.</li>
              <li>Make sure you already ran <code className="rounded bg-[#F3EDE3] px-1.5 py-0.5 text-xs">supabase/schema.sql</code> in Supabase SQL Editor.</li>
              <li>Restart the dev server (<code className="rounded bg-[#F3EDE3] px-1.5 py-0.5 text-xs">npm run dev</code>) and refresh this page.</li>
            </ol>
          </div>
        )}
      </div>
    </main>
  );
}

