"use client";

import {
  Download,
  Eye,
  FileCheck2,
  FlaskConical,
  FolderOpen,
  LayoutGrid,
  List,
  Printer,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { DocumentThumbnail } from "@/components/admin/documents/DocumentThumbnail";
import { DocumentUploadModal } from "@/components/admin/documents/DocumentUploadModal";
import { DocumentViewerModal } from "@/components/admin/documents/DocumentViewerModal";
import { LabResultsComparisonPanel } from "@/components/admin/documents/LabResultsComparisonPanel";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Select,
} from "@/components/admin/ui";
import {
  DOCUMENT_CATEGORIES,
  LAB_REPORT_CATEGORIES,
  buildSampleDocumentPreviewDataUrl,
  downloadPatientDocument,
  isLabCategory,
} from "@/lib/admin-doc-db";
import { formatDate } from "@/lib/admin-format";
import type {
  LabTestResult,
  Patient,
  PatientDocument,
} from "@/lib/admin-types";

const VIEW_PREF_KEY = "aastha_docs_view_mode_v1";

function subscribeViewPref(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === VIEW_PREF_KEY) cb();
  };
  const onCustom = () => cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener("aastha-docs-view-change", onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("aastha-docs-view-change", onCustom);
  };
}

function getViewPrefSnapshot(): "grid" | "list" {
  try {
    const val = window.localStorage.getItem(VIEW_PREF_KEY);
    return val === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

function setViewPref(mode: "grid" | "list") {
  try {
    window.localStorage.setItem(VIEW_PREF_KEY, mode);
    window.dispatchEvent(new Event("aastha-docs-view-change"));
  } catch {
    // ignore storage errors
  }
}

type DocumentsTabProps = {
  patient: Patient;
  documents: PatientDocument[];
  variant: "labs" | "all";
  isArchived?: boolean;
  uploadedBy: string;
  initialOpenDocId?: string | null;
  onClearInitialDoc?: () => void;
  onUpdateDocument: (
    id: string,
    patch: Partial<Omit<PatientDocument, "id">>,
  ) => void;
  onDeleteDocument: (doc: PatientDocument) => void;
  onNotify?: (message: string, tone?: "success" | "info" | "error") => void;
};

export function DocumentsTab({
  patient,
  documents,
  variant,
  isArchived = false,
  uploadedBy,
  initialOpenDocId,
  onClearInitialDoc,
  onUpdateDocument,
  onDeleteDocument,
  onNotify,
}: DocumentsTabProps) {
  const viewMode = useSyncExternalStore(
    subscribeViewPref,
    getViewPrefSnapshot,
    () => "grid",
  );
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewerDocId, setViewerDocId] = useState<string | null>(
    initialOpenDocId ?? null,
  );
  const [deleteTarget, setDeleteTarget] = useState<PatientDocument | null>(null);

  const availableCategories =
    variant === "labs"
      ? Array.from(LAB_REPORT_CATEGORIES)
      : [...DOCUMENT_CATEGORIES];

  const baseItems = useMemo(() => {
    const list =
      variant === "labs"
        ? documents.filter((d) => isLabCategory(d.category))
        : documents;
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [documents, variant]);

  const items = useMemo(() => {
    if (categoryFilter === "ALL") return baseItems;
    return baseItems.filter((d) => d.category === categoryFilter);
  }, [baseItems, categoryFilter]);

  const activeDocId = viewerDocId ?? initialOpenDocId ?? null;
  const viewerIndex = activeDocId
    ? items.findIndex((d) => d.id === activeDocId)
    : -1;
  // Fallback: if filtered out, look in baseItems
  const viewerList = viewerIndex >= 0 ? items : baseItems;
  const resolvedViewerIndex =
    viewerIndex >= 0
      ? viewerIndex
      : activeDocId
        ? baseItems.findIndex((d) => d.id === activeDocId)
        : -1;

  const closeViewer = () => {
    setViewerDocId(null);
    onClearInitialDoc?.();
  };

  const handleSaveTestResult = (reportId: string, result: LabTestResult) => {
    const target = documents.find((d) => d.id === reportId);
    if (!target) return;
    const nextResults = [...(target.testResults ?? []), result];
    onUpdateDocument(reportId, { testResults: nextResults });
    onNotify?.(`Added ${result.testName} reading to ${target.name}`);
  };

  const handlePrintDoc = (doc: PatientDocument) => {
    if (doc.blobKey) {
      setViewerDocId(doc.id);
      return;
    }
    const url =
      doc.previewDataUrl ?? buildSampleDocumentPreviewDataUrl(doc, patient.name);
    const win = window.open("", "_blank", "width=850,height=1100");
    if (!win) {
      setViewerDocId(doc.id);
      return;
    }
    win.document.write(`
      <html>
        <head>
          <title>${doc.name}</title>
          <style>body{margin:0;padding:24px;display:flex;justify-content:center;background:#fff}img{max-width:100%;height:auto}</style>
        </head>
        <body><img src="${url}" alt="${doc.name}" onload="window.print();window.close()" /></body>
      </html>
    `);
    win.document.close();
  };

  const handleDownload = async (doc: PatientDocument) => {
    await downloadPatientDocument(doc, patient.name);
  };

  const title =
    variant === "labs" ? "Lab Reports & Diagnostic Imaging" : "Patient Documents";
  const Icon = variant === "labs" ? FlaskConical : FolderOpen;

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="text-[15px] font-semibold text-[#162123]">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-[#647175]">
            {items.length} of {baseItems.length} file
            {baseItems.length === 1 ? "" : "s"} linked to {patient.name}.
            Uploaded binaries stay stored safely in browser IndexedDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[190px]">
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter documents by category"
              options={[
                { value: "ALL", label: `All Categories (${baseItems.length})` },
                ...availableCategories.map((cat) => {
                  const count = baseItems.filter((d) => d.category === cat).length;
                  return { value: cat, label: `${cat} (${count})` };
                }),
              ]}
            />
          </div>

          <div
            className="inline-flex h-9 items-center rounded-lg border border-[#d5dcdf] bg-[#f7faf9] p-0.5"
            role="group"
            aria-label="View layout"
          >
            <button
              type="button"
              onClick={() => setViewPref("grid")}
              aria-pressed={viewMode === "grid"}
              aria-label="Grid view"
              className={`grid size-8 cursor-pointer place-items-center rounded-md transition-colors ${
                viewMode === "grid"
                  ? "bg-white text-[#046c4b] shadow-sm"
                  : "text-[#647175] hover:text-[#162123]"
              }`}
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewPref("list")}
              aria-pressed={viewMode === "list"}
              aria-label="List view"
              className={`grid size-8 cursor-pointer place-items-center rounded-md transition-colors ${
                viewMode === "list"
                  ? "bg-white text-[#046c4b] shadow-sm"
                  : "text-[#647175] hover:text-[#162123]"
              }`}
            >
              <List className="size-4" aria-hidden="true" />
            </button>
          </div>

          {variant === "all" && (
            <Link href={`/admin/certificates/new?patientId=${encodeURIComponent(patient.id)}`}>
              <Button size="sm" variant="secondary" icon={FileCheck2} className="h-9">
                Generate Certificate
              </Button>
            </Link>
          )}
          <Button
            size="sm"
            icon={Upload}
            disabled={isArchived}
            onClick={() => setUploadOpen(true)}
            className="h-9"
          >
            {variant === "labs" ? "Upload Report" : "Upload Document"}
          </Button>
        </div>
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <EmptyState
          icon={Icon}
          title={
            categoryFilter !== "ALL"
              ? `No files in "${categoryFilter}"`
              : variant === "labs"
                ? "No lab reports linked yet"
                : "No documents linked yet"
          }
          description={`Uploaded ${
            variant === "labs"
              ? "pathology reports, blood tests, and imaging scans"
              : "medical documents, prescriptions, and certificates"
          } for ${patient.name} will appear here.`}
          action={
            categoryFilter !== "ALL" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCategoryFilter("ALL")}
              >
                Show All Categories
              </Button>
            ) : !isArchived ? (
              <Button size="sm" icon={Upload} onClick={() => setUploadOpen(true)}>
                {variant === "labs" ? "Upload Report" : "Upload Document"}
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((doc) => (
            <article
              key={doc.id}
              className="group flex flex-col overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white transition-colors hover:border-[#b9d4c9]"
            >
              <button
                type="button"
                onClick={() => setViewerDocId(doc.id)}
                className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden border-b border-[#edf1f2] bg-[#f4f7f6] text-left"
              >
                <DocumentThumbnail doc={doc} patientName={patient.name} />
                <span className="absolute right-2 top-2 rounded-md border border-white/60 bg-[#162123]/75 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-xs">
                  {doc.fileType}
                </span>
              </button>

              <div className="flex flex-1 flex-col p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md border border-[#e2e8e6] bg-[#f4f7f6] px-2 py-0.5 text-[10.5px] font-semibold text-[#2c383b]">
                    {doc.category}
                  </span>
                  <span className="text-[11px] font-medium text-[#6d7a7d] tabular-nums">
                    {doc.sizeLabel}
                  </span>
                </div>

                <h4 className="mt-2 line-clamp-1 text-[13.5px] font-semibold text-[#162123]">
                  {doc.name}
                </h4>
                <p className="mt-0.5 truncate text-[11.5px] text-[#6d7a7d]">
                  {doc.fileName || doc.id}
                </p>
                {doc.labName && (
                  <p className="mt-1 truncate text-[11.5px] text-[#475458]">
                    Lab: {doc.labName}
                  </p>
                )}

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#f0f3f4] pt-3">
                  <span className="text-[11.5px] text-[#647175] tabular-nums">
                    {formatDate(doc.date)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewerDocId(doc.id)}
                      aria-label={`View ${doc.name}`}
                      className="grid size-7 cursor-pointer place-items-center rounded-md text-[#046c4b] hover:bg-[#edf6f2]"
                    >
                      <Eye className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownload(doc)}
                      aria-label={`Download ${doc.name}`}
                      className="grid size-7 cursor-pointer place-items-center rounded-md text-[#475458] hover:bg-[#f3f6f5]"
                    >
                      <Download className="size-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(doc)}
                      aria-label={`Delete ${doc.name}`}
                      className="grid size-7 cursor-pointer place-items-center rounded-md text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
              <thead className="border-b border-[#e5e9ec] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
                <tr>
                  <th className="px-5 py-3">
                    {variant === "labs" ? "Report Name" : "Document Name"}
                  </th>
                  <th className="px-3 py-3">Category</th>
                  {variant === "labs" && <th className="px-3 py-3">Laboratory</th>}
                  <th className="px-3 py-3">Date</th>
                  {variant === "labs" && (
                    <th className="px-3 py-3">Related Case</th>
                  )}
                  <th className="px-3 py-3">
                    {variant === "labs" ? "Doctor Remarks" : "Type / Size"}
                  </th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f3f4]">
                {items.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#f7faf9]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setViewerDocId(doc.id)}
                          className="h-10 w-12 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-[#e5e9ec] bg-[#f4f7f6]"
                          aria-label={`Preview ${doc.name}`}
                        >
                          <DocumentThumbnail doc={doc} patientName={patient.name} />
                        </button>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setViewerDocId(doc.id)}
                            className="cursor-pointer truncate text-left font-semibold text-[#162123] hover:text-[#046c4b]"
                          >
                            {doc.name}
                          </button>
                          <p className="truncate font-mono text-[11px] text-[#6d7a7d]">
                            {doc.fileName || doc.id} · {doc.sizeLabel}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="whitespace-nowrap rounded-md border border-[#e2e8e6] bg-[#f4f7f6] px-2 py-0.5 text-[11.5px] font-medium text-[#2c383b]">
                        {doc.category}
                      </span>
                    </td>
                    {variant === "labs" && (
                      <td className="px-3 py-3 text-[#475458]">
                        {doc.labName || "—"}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-[#475458]">
                      {formatDate(doc.date)}
                    </td>
                    {variant === "labs" && (
                      <td className="px-3 py-3 font-mono text-[12px] text-[#046c4b]">
                        {doc.relatedCaseId || "—"}
                      </td>
                    )}
                    <td className="max-w-[210px] px-3 py-3 text-[#475458]">
                      {variant === "labs" ? (
                        <span className="line-clamp-2 text-[12px]">
                          {doc.doctorRemarks || doc.notes || "—"}
                        </span>
                      ) : (
                        <>
                          <span className="font-mono text-[11.5px] font-semibold">
                            {doc.fileType}
                          </span>{" "}
                          · {doc.sizeLabel}
                        </>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Eye}
                          onClick={() => setViewerDocId(doc.id)}
                        >
                          View
                        </Button>
                        {variant === "labs" && (
                          <button
                            type="button"
                            onClick={() => handlePrintDoc(doc)}
                            aria-label={`Print ${doc.name}`}
                            className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                          >
                            <Printer className="size-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDownload(doc)}
                          aria-label={`Download ${doc.name}`}
                          className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#475458] hover:bg-[#f3f6f5]"
                        >
                          <Download className="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(doc)}
                          aria-label={`Delete ${doc.name}`}
                          className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lab Test Structured Entry & Matching-Unit Historical Comparison */}
      {variant === "labs" && baseItems.length > 0 && (
        <LabResultsComparisonPanel
          labReports={baseItems}
          isArchived={isArchived}
          onSaveTestResult={handleSaveTestResult}
        />
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <DocumentUploadModal
          prefilledPatientId={patient.id}
          defaultCategory={
            variant === "labs" ? "Blood Reports" : "Other Documents"
          }
          uploadedBy={uploadedBy}
          onClose={() => setUploadOpen(false)}
          onUploaded={(created) => {
            setUploadOpen(false);
            onNotify?.(
              `Uploaded ${created.length} file${created.length === 1 ? "" : "s"} for ${patient.name}`,
            );
          }}
          onError={(msg) => onNotify?.(msg, "error")}
        />
      )}

      {/* Full-Screen Viewer */}
      {resolvedViewerIndex >= 0 && (
        <DocumentViewerModal
          documents={viewerList}
          initialIndex={resolvedViewerIndex}
          resolvePatientName={() => patient.name}
          onClose={closeViewer}
          onUpdateMetadata={(id, patch) => {
            onUpdateDocument(id, patch);
            onNotify?.("Updated document details");
          }}
          onDelete={(id) => {
            const target = documents.find((d) => d.id === id);
            if (target) onDeleteDocument(target);
            closeViewer();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Delete document?"
        description={
          deleteTarget
            ? `Permanently remove "${deleteTarget.name}" (${deleteTarget.id}) from ${patient.name}'s profile? Any stored file copy will also be cleared.`
            : ""
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteDocument(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
