import { Suspense } from "react";
import { CasePrintClient } from "@/components/admin/cases/CasePrintClient";

export const instant = false;

export default async function CasePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <CasePrintClient caseId={decodeURIComponent(id)} />
    </Suspense>
  );
}
