import { CaseDetailsClient } from "@/components/admin/cases/CaseDetailsClient";

export const instant = false;

export default async function CaseDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CaseDetailsClient caseId={decodeURIComponent(id)} />;
}
