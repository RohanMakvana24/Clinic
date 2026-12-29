import { Suspense } from "react";
import { CaseTemplatesClient } from "@/components/admin/cases/CaseTemplatesClient";

export const instant = false;

export default function CaseTemplatesPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <CaseTemplatesClient />
    </Suspense>
  );
}
