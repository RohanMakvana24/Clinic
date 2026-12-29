import { Suspense } from "react";
import { NewCaseClient } from "@/components/admin/cases/NewCaseClient";

export const instant = false;

export default function NewCasePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <NewCaseClient />
    </Suspense>
  );
}
