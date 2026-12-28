"use client";

import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Pencil,
  Printer,
  RotateCw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormField,
  Input,
  Select,
  Textarea,
} from "@/components/admin/ui";
import {
  DOCUMENT_CATEGORIES,
  buildSampleDocumentPreviewDataUrl,
  deleteDocumentBlob,
  downloadPatientDocument,
  getDocumentBlob,
  isImageFileType,
} from "@/lib/admin-doc-db";
import { formatDate } from "@/lib/admin-format";
import type {
  PatientDocument,
  PatientDocumentCategory,
} from "@/lib/admin-types";

type DocumentViewerModalProps = {
  documents: PatientDocument[];
  initialIndex: number;
  resolvePatientName: (patientId: string) => string;
  onClose: () => void;
  onUpdateMetadata: (
    id: string,
    patch: Partial<Omit<PatientDocument, "id">>,
  ) => void;
  onDelete: (id: string) => void;
};

export function DocumentViewerModal({
  documents,
  initialIndex,
  resolvePatientName,
  onClose,
  onUpdateMetadata,
  onDelete,
}: DocumentViewerModalProps) {
  const [index, setIndex] = useState(
    Math.max(0, Math.min(initialIndex, documents.length - 1)),
  );
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [blobState, setBlobState] = useState<{ key: string; url: string } | null>(
    null,
  );
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const doc = documents[index] ?? null;
  const blobUrl =
    doc?.blobKey && blobState?.key === doc.blobKey ? blobState.url : null;
  const patientName = doc ? resolvePatientName(doc.patientId) : "";

  const [editName, setEditName] = useState(doc?.name ?? "");
  const [editCategory, setEditCategory] = useState<PatientDocumentCategory>(
    doc?.category ?? "Other Documents",
  );
  const [editDate, setEditDate] = useState(doc?.date ?? "");
  const [editLab, setEditLab] = useState(doc?.labName ?? "");
  const [editRemarks, setEditRemarks] = useState(doc?.doctorRemarks ?? "");
  const [editNotes, setEditNotes] = useState(doc?.notes ?? "");

  const resetEditDraft = (target: PatientDocument) => {
    setEditName(target.name);
    setEditCategory(target.category);
    setEditDate(target.date);
    setEditLab(target.labName ?? "");
    setEditRemarks(target.doctorRemarks ?? "");
    setEditNotes(target.notes ?? "");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editing || confirmDelete) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && index > 0) {
        const nextIdx = index - 1;
        setIndex(nextIdx);
        setZoom(1);
        setRotation(0);
      }
      if (e.key === "ArrowRight" && index < documents.length - 1) {
        const nextIdx = index + 1;
        setIndex(nextIdx);
        setZoom(1);
        setRotation(0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index, documents.length, editing, confirmDelete, onClose]);

  useEffect(() => {
    const key = doc?.blobKey;
    if (!key) return;
    let active = true;
    let url: string | null = null;
    getDocumentBlob(key).then((blob) => {
      if (!active || !blob) return;
      url = URL.createObjectURL(blob);
      setBlobState({ key, url });
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc?.blobKey]);

  if (!doc) return null;

  const hasRealPdfBlob =
    Boolean(doc.blobKey && blobUrl) && doc.fileType.toUpperCase() === "PDF";
  const hasRealImageBlob =
    Boolean(doc.blobKey && blobUrl) && isImageFileType(doc.fileType, doc.mimeType);
  const samplePreviewUrl =
    !doc.blobKey
      ? doc.previewDataUrl ?? buildSampleDocumentPreviewDataUrl(doc, patientName)
      : null;

  const goPrev = () => {
    if (index <= 0) return;
    setIndex(index - 1);
    setZoom(1);
    setRotation(0);
    setEditing(false);
  };

  const goNext = () => {
    if (index >= documents.length - 1) return;
    setIndex(index + 1);
    setZoom(1);
    setRotation(0);
    setEditing(false);
  };

  const handlePrint = () => {
    if (hasRealPdfBlob && blobUrl) {
      const win = window.open(blobUrl, "_blank");
      win?.focus();
      return;
    }
    const printUrl = hasRealImageBlob ? blobUrl : samplePreviewUrl;
    if (!printUrl) return;
    const printWin = window.open("", "_blank", "width=850,height=980");
    if (!printWin) return;
    printWin.document.write(
      `<html><head><title>${doc.name}</title><style>body{margin:0;display:flex;justify-content:center;padding:20px;}img{max-width:100%;height:auto;}</style></head><body><img src="${printUrl}" onload="window.print();window.close();" /></body></html>`,
    );
    printWin.document.close();
  };

  const handleDeleteConfirmed = async () => {
    if (doc.blobKey) {
      await deleteDocumentBlob(doc.blobKey);
    }
    const deletingId = doc.id;
    setConfirmDelete(false);
    if (documents.length <= 1) {
      onDelete(deletingId);
      onClose();
    } else {
      setIndex((prev) => Math.max(0, Math.min(prev, documents.length - 2)));
      onDelete(deletingId);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Viewing ${doc.name}`}
        className="fixed inset-0 z-50 flex flex-col bg-[#0d1618]/92 text-white backdrop-blur-sm"
      >
        {/* Top toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#101c1e] px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[15px] font-semibold text-white">
                {doc.name}
              </h2>
              <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#a7dfca]">
                {doc.id}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[12px] text-[#9eb0b3]">
              {patientName} ({doc.patientId}) · {doc.category} ·{" "}
              {formatDate(doc.date)} · {doc.fileType} · {doc.sizeLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!hasRealPdfBlob && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                  aria-label="Zoom out"
                  className="grid size-8 cursor-pointer place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                >
                  <ZoomOut className="size-4" aria-hidden="true" />
                </button>
                <span className="min-w-[44px] text-center font-mono text-[11.5px] tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                  aria-label="Zoom in"
                  className="grid size-8 cursor-pointer place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                >
                  <ZoomIn className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="Rotate 90 degrees"
                  className="grid size-8 cursor-pointer place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                >
                  <RotateCw className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setRotation(0);
                  }}
                  aria-label="Fit to screen"
                  className="grid size-8 cursor-pointer place-items-center rounded-lg bg-white/10 hover:bg-white/20"
                >
                  <Maximize2 className="size-4" aria-hidden="true" />
                </button>
                <span className="mx-1 h-5 w-px bg-white/15" aria-hidden="true" />
              </>
            )}

            <button
              type="button"
              onClick={() => downloadPatientDocument(doc, patientName)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-[12px] font-medium hover:bg-white/20"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Download</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-[12px] font-medium hover:bg-white/20"
            >
              <Printer className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Print</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!editing) resetEditDraft(doc);
                setEditing((prev) => !prev);
              }}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium ${
                editing
                  ? "bg-[#046c4b] text-white"
                  : "bg-white/10 hover:bg-white/20"
              }`}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Edit</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete document"
              className="grid size-8 cursor-pointer place-items-center rounded-lg bg-[#b42318]/25 text-[#fca5a5] hover:bg-[#b42318]/50"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="ml-1 grid size-8 cursor-pointer place-items-center rounded-lg bg-white/10 hover:bg-white/20"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Viewer body */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Main preview canvas */}
          <div className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
            {hasRealPdfBlob && blobUrl ? (
              <div className="flex size-full flex-col gap-2">
                <object
                  data={blobUrl}
                  type="application/pdf"
                  className="size-full rounded-xl bg-white"
                >
                  <div className="flex h-full flex-col items-center justify-center rounded-xl bg-[#162326] p-8 text-center">
                    <p className="text-[15px] font-semibold">
                      Browser PDF preview is unavailable
                    </p>
                    <p className="mt-1 max-w-[360px] text-[13px] text-[#9eb0b3]">
                      Download the original PDF file to inspect it with your device viewer.
                    </p>
                    <Button
                      size="sm"
                      icon={Download}
                      onClick={() => downloadPatientDocument(doc, patientName)}
                      className="mt-4"
                    >
                      Download Original PDF
                    </Button>
                  </div>
                </object>
              </div>
            ) : (hasRealImageBlob && blobUrl) || samplePreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={(hasRealImageBlob ? blobUrl : samplePreviewUrl) ?? ""}
                alt={doc.name}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: "center center",
                }}
                className="max-h-full max-w-full rounded-lg shadow-2xl transition-transform duration-150"
              />
            ) : (
              <div className="text-center text-[#9eb0b3]">
                <p className="text-[14px]">Loading file from browser storage…</p>
              </div>
            )}

            {/* Prev / Next arrows */}
            {documents.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={index <= 0}
                  onClick={goPrev}
                  aria-label="Previous document"
                  className="absolute left-4 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-[#101c1e]/85 text-white ring-1 ring-white/20 hover:bg-[#046c4b] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={index >= documents.length - 1}
                  onClick={goNext}
                  aria-label="Next document"
                  className="absolute right-4 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-[#101c1e]/85 text-white ring-1 ring-white/20 hover:bg-[#046c4b] disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="size-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {/* Metadata Editor Side Panel */}
          {editing && (
            <aside className="w-full max-w-[340px] shrink-0 overflow-y-auto border-l border-white/10 bg-white p-5 text-[#162123]">
              <div className="flex items-center justify-between">
                <h3 className="text-[14.5px] font-semibold">Edit Metadata</h3>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  aria-label="Close editor"
                  className="cursor-pointer rounded p-1 text-[#647175] hover:bg-[#f3f6f5]"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-4 space-y-3.5">
                <FormField label="Document Title" htmlFor="ed-name" required>
                  <Input
                    id="ed-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </FormField>
                <FormField label="Category" htmlFor="ed-cat">
                  <Select
                    id="ed-cat"
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as PatientDocumentCategory)
                    }
                    options={DOCUMENT_CATEGORIES.map((c) => ({
                      value: c,
                      label: c,
                    }))}
                  />
                </FormField>
                <FormField label="Report Date" htmlFor="ed-date">
                  <DatePicker
                    id="ed-date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                  />
                </FormField>
                <FormField label="Laboratory / Source" htmlFor="ed-lab">
                  <Input
                    id="ed-lab"
                    value={editLab}
                    onChange={(e) => setEditLab(e.target.value)}
                  />
                </FormField>
                <FormField label="Doctor Remarks" htmlFor="ed-remarks">
                  <Textarea
                    id="ed-remarks"
                    rows={2}
                    value={editRemarks}
                    onChange={(e) => setEditRemarks(e.target.value)}
                  />
                </FormField>
                <FormField label="Notes" htmlFor="ed-notes">
                  <Textarea
                    id="ed-notes"
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                  />
                </FormField>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    disabled={!editName.trim()}
                    onClick={() => {
                      onUpdateMetadata(doc.id, {
                        name: editName.trim(),
                        category: editCategory,
                        date: editDate || doc.date,
                        labName: editLab.trim() || undefined,
                        doctorRemarks: editRemarks.trim() || undefined,
                        notes: editNotes.trim() || undefined,
                      });
                      setEditing(false);
                    }}
                  >
                    Save Changes
                  </Button>
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* Footer index */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#101c1e] px-5 py-2 text-[11.5px] text-[#9eb0b3]">
          <span>
            {documents.length > 1
              ? `Document ${index + 1} of ${documents.length}`
              : "Single document view"}
          </span>
          <span>Press Esc to close · Arrow keys to navigate</span>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        tone="danger"
        title="Delete medical document?"
        description={`Permanently delete "${doc.name}" (${doc.id}) and remove any stored file blob from browser storage?`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDeleteConfirmed}
      />
    </>
  );
}
