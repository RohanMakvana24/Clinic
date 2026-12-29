import { CertificateDetailsClient } from "@/components/admin/certificates/CertificateDetailsClient";

export const instant = false;

export default async function CertificateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CertificateDetailsClient documentId={id} />;
}
