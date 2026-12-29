"use client";

import Link from "next/link";
import { ArrowLeft, FileCheck2 } from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { Button, EmptyState } from "@/components/admin/ui";
import { CertificateBuilderClient } from "./CertificateBuilderClient";

export function CertificateEditLoaderClient({ documentId }: { documentId: string }) {
  const { state } = useClinicStore();
  const doc = (state?.generatedDocuments ?? []).find((d) => d.id === documentId);

  if (!doc) {
    return (
      <EmptyState
        icon={FileCheck2}
        title="Draft not found"
        description="The document you tried to edit could not be found."
        action={
          <Link href="/admin/certificates">
            <Button size="sm" icon={ArrowLeft}>
              Back to Directory
            </Button>
          </Link>
        }
      />
    );
  }

  if (doc.status === "Finalized" || doc.status === "Revised" || doc.status === "Cancelled") {
    return (
      <EmptyState
        icon={FileCheck2}
        title="Document is locked"
        description={`${doc.documentNumber} is ${doc.status}. Open the document details page to create an audited revision instead of overwriting the snapshot.`}
        action={
          <Link href={`/admin/certificates/${doc.id}`}>
            <Button size="sm" icon={ArrowLeft}>
              Open Document
            </Button>
          </Link>
        }
      />
    );
  }

  return <CertificateBuilderClient initialType={doc.type} existingDocument={doc} />;
}
