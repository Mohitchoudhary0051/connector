"use client";

import { SerwistProvider } from "@serwist/turbopack/react";

export function PwaProvider({ children }: { children: React.ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      register={true}
      cacheOnNavigation={true}
      reloadOnOnline={false}
      options={{ scope: "/" }}
    >
      {children}
    </SerwistProvider>
  );
}

