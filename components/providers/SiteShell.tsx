"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BrandLoader } from "@/components/loading/BrandLoader";
import { Navbar } from "@/components/navigation/Navbar";
import {
  BrandTransitionProvider,
  IntroContent,
} from "@/components/providers/BrandTransitionProvider";

/**
 * Keeps the public website chrome (intro loader, navbar, brand choreography)
 * completely isolated from `/admin` routes while preserving existing public
 * pages and animations untouched.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname?.startsWith("/admin")) {
    return <>{children}</>;
  }

  return (
    <BrandTransitionProvider>
      <BrandLoader />
      <Navbar />
      <IntroContent>{children}</IntroContent>
    </BrandTransitionProvider>
  );
}
