"use client";

import { FileImage, FileText, FlaskConical } from "lucide-react";
import { useEffect, useState } from "react";
import {
  buildSampleDocumentPreviewDataUrl,
  getDocumentBlob,
  isImageFileType,
  isLabCategory,
} from "@/lib/admin-doc-db";
import type { PatientDocument } from "@/lib/admin-types";

type DocumentThumbnailProps = {
  doc: PatientDocument;
  patientName: string;
  className?: string;
};

export function DocumentThumbnail({
  doc,
  patientName,
  className = "h-36 w-full",
}: DocumentThumbnailProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const isImage = isImageFileType(doc.fileType, doc.mimeType);

  useEffect(() => {
    if (!doc.blobKey || !isImage) return;
    let active = true;
    let objectUrl: string | null = null;
    getDocumentBlob(doc.blobKey).then((blob) => {
      if (!active || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setBlobUrl(objectUrl);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc.blobKey, isImage]);

  const effectiveUrl =
    blobUrl ??
    doc.previewDataUrl ??
    (!doc.blobKey ? buildSampleDocumentPreviewDataUrl(doc, patientName) : null);

  if (effectiveUrl) {
    return (
      <div
        className={`relative overflow-hidden bg-[#f3f6f5] ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={effectiveUrl}
          alt={doc.name}
          className="size-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.02]"
        />
        <span className="absolute right-2 top-2 rounded bg-[#162123]/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-xs">
          {doc.fileType}
        </span>
      </div>
    );
  }

  const isLab = isLabCategory(doc.category);
  const FallbackIcon = isImage ? FileImage : isLab ? FlaskConical : FileText;

  return (
    <div
      className={`relative grid place-items-center bg-[#f3f6f5] text-[#046c4b] ${className}`}
    >
      <FallbackIcon className="size-9 opacity-80" strokeWidth={1.6} aria-hidden="true" />
      <span className="absolute right-2 top-2 rounded bg-[#162123]/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
        {doc.fileType}
      </span>
    </div>
  );
}
