import { CertificateEditLoaderClient } from "@/components/admin/certificates/CertificateEditLoaderClient";

export const instant = false;

export default async function EditCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CertificateEditLoaderClient documentId={id} />;
}
