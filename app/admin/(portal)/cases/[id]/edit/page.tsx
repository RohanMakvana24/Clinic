import { Suspense } from "react";
import { CaseWorkspaceClient } from "@/components/admin/cases/CaseWorkspaceClient";

export const instant = false;

export default async function CaseEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <CaseWorkspaceClient caseId={decodeURIComponent(id)} />
    </Suspense>
  );
}
