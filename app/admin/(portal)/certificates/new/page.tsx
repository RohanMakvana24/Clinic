import { Suspense } from "react";
import { CertificateNewRouterClient } from "@/components/admin/certificates/CertificateNewRouterClient";

export const instant = false;

export default function NewCertificatePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#5a696c]">Loading document builder…</div>}>
      <CertificateNewRouterClient />
    </Suspense>
  );
}
