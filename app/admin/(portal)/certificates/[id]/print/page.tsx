import { CertificatePrintClient } from "@/components/admin/certificates/CertificatePrintClient";

export const instant = false;

export default async function PrintCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CertificatePrintClient documentId={id} />;
}
