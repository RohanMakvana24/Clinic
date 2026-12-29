import { Suspense } from "react";
import { FollowUpWorkspaceClient } from "@/components/admin/cases/FollowUpWorkspaceClient";

export const instant = false;

export default async function CaseFollowUpPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <FollowUpWorkspaceClient caseId={decodeURIComponent(id)} />
    </Suspense>
  );
}
