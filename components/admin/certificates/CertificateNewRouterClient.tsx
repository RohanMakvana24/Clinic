"use client";

import { useSearchParams } from "next/navigation";
import { DOCUMENT_TYPE_CATALOG } from "@/lib/admin-documents";
import type { GeneratedDocumentType } from "@/lib/admin-documents-types";
import { CertificateBuilderClient } from "./CertificateBuilderClient";
import { CertificateTypeGalleryClient } from "./CertificateTypeGalleryClient";

export function CertificateNewRouterClient() {
  const sp = useSearchParams();
  const typeParam = sp.get("type");
  const patientId = sp.get("patientId") ?? undefined;
  const caseId = sp.get("caseId") ?? undefined;
  const rxId = sp.get("rxId") ?? undefined;
  const templateId = sp.get("templateId") ?? undefined;

  const isValidType =
    Boolean(typeParam) &&
    DOCUMENT_TYPE_CATALOG.some((d) => d.type === typeParam);

  if (!isValidType) {
    return (
      <CertificateTypeGalleryClient
        preselectedPatientId={patientId}
        preselectedCaseId={caseId}
        preselectedRxId={rxId}
      />
    );
  }

  return (
    <CertificateBuilderClient
      initialType={typeParam as GeneratedDocumentType}
      preselectedPatientId={patientId}
      preselectedCaseId={caseId}
      preselectedRxId={rxId}
      templateId={templateId}
    />
  );
}
