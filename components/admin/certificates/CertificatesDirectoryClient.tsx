"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Archive,
  Ban,
  Download,
  Eye,
  FileCheck2,
  FilePenLine,
  FilePlus2,
  FolderOpen,
  LayoutTemplate,
  Printer,
  RotateCcw,
  Search,
  Star,
} from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  Input,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Tabs,
} from "@/components/admin/ui";
import { triggerCsvDownload } from "@/lib/admin-billing";
import {
  buildDocumentRegisterCsv,
  DEMO_CERTIFICATE_WATERMARK,
  DOCUMENT_CATEGORY_META,
  getDocumentTypeDef,
} from "@/lib/admin-documents";
import type {
  DocumentCategory,
  GeneratedDocument,
  GeneratedDocumentStatus,
} from "@/lib/admin-documents-types";
import { clinicActions } from "@/lib/admin-store";

type TabValue = "all" | DocumentCategory | "archived";

export function CertificatesDirectoryClient() {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();

  const [tab, setTab] = useState<TabValue>("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | GeneratedDocumentStatus>("ALL");
  const [languageFilter, setLanguageFilter] = useState<"ALL" | "en" | "gu" | "hi">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [cancelTarget, setCancelTarget] = useState<GeneratedDocument | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const docs = useMemo(() => state?.generatedDocuments ?? [], [state?.generatedDocuments]);
  const meta = state?.documentMeta;

  const stats = useMemo(() => {
    const active = docs.filter((d) => d.status !== "Archived");
    return {
      total: active.length,
      finalized: active.filter((d) => d.status === "Finalized" || d.status === "Revised").length,
      drafts: active.filter((d) => d.status === "Draft" || d.status === "In Review").length,
      certificates: active.filter((d) => d.category === "medical_certificate").length,
      referrals: active.filter((d) => d.category === "clinical_letter").length,
      investigations: active.filter((d) => d.category === "investigation").length,
    };
  }, [docs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (tab === "archived") {
        if (d.status !== "Archived") return false;
      } else {
        if (d.status === "Archived") return false;
        if (tab !== "all" && d.category !== tab) return false;
      }
      if (statusFilter !== "ALL" && d.status !== statusFilter) return false;
      if (languageFilter !== "ALL" && d.language !== languageFilter) return false;
      if (dateFrom && d.issueDate < dateFrom) return false;
      if (dateTo && d.issueDate > dateTo) return false;
      if (q) {
        const hay = `${d.documentNumber} ${d.title} ${d.patientName} ${d.patientId} ${getDocumentTypeDef(d.type).title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [docs, tab, statusFilter, languageFilter, dateFrom, dateTo, search]);

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      notify("No documents match the current filters to export.", "info");
      return;
    }
    const csv = buildDocumentRegisterCsv(filtered);
    triggerCsvDownload(`aastha-document-register-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    notify(`Exported ${filtered.length} metadata row(s) to CSV (clinical text excluded).`, "success");
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const res = clinicActions.cancelGeneratedDocument(cancelTarget.id, cancelReason);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Document ${cancelTarget.documentNumber} marked as Cancelled.`, "success");
    setCancelTarget(null);
    setCancelReason("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={FileCheck2}
        title="Certificates & Clinical Documents"
        description="Generate medical certificates, referral letters, lab requests, and clinical summaries with immutable snapshots."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/documents">
              <Button variant="secondary" size="sm" icon={FolderOpen}>
                Uploaded Reports
              </Button>
            </Link>
            <Link href="/admin/certificates/templates">
              <Button variant="secondary" size="sm" icon={LayoutTemplate}>
                Templates & Directory
              </Button>
            </Link>
            <Button variant="secondary" size="sm" icon={Download} onClick={handleExportCsv}>
              Export Register CSV
            </Button>
            <Link href="/admin/certificates/new">
              <Button size="sm" icon={FilePlus2}>
                New Document
              </Button>
            </Link>
          </div>
        }
      />

      {/* Demo safety notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900">
        <strong>Demo Clinical Document Notice:</strong> Every generated medical certificate carries the unremovable watermark{" "}
        <span className="font-mono font-semibold">&ldquo;{DEMO_CERTIFICATE_WATERMARK}&rdquo;</span>. Medical statements and fitness conclusions are strictly doctor-entered — no conclusions are auto-generated.
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatCard label="Total Active" value={stats.total} icon={FileCheck2} />
        <StatCard label="Finalized / Revised" value={stats.finalized} icon={FileCheck2} />
        <StatCard label="Drafts / Review" value={stats.drafts} icon={FilePenLine} />
        <StatCard label="Certificates" value={stats.certificates} icon={FileCheck2} />
        <StatCard label="Referral Letters" value={stats.referrals} icon={FileCheck2} />
        <StatCard label="Investigations" value={stats.investigations} icon={FileCheck2} />
      </div>

      {/* Quick favourites / recent */}
      {meta && (meta.favouriteDocTypes.length > 0 || meta.recentDocTypes.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e5e9ec] bg-white px-4 py-3">
          <span className="flex items-center gap-1 text-xs font-semibold text-[#4d5c60]">
            <Star className="size-3.5 text-amber-500" /> Quick Create:
          </span>
          {(meta.favouriteDocTypes.length > 0 ? meta.favouriteDocTypes : meta.recentDocTypes.slice(0, 5)).map((t) => (
            <Link
              key={t}
              href={`/admin/certificates/new?type=${t}`}
              className="rounded-lg border border-[#d6e4df] bg-[#f4faf7] px-2.5 py-1 text-xs font-medium text-[#046c4b] transition hover:bg-[#e5f5ee]"
            >
              {getDocumentTypeDef(t).title}
            </Link>
          ))}
        </div>
      )}

      {/* Tabs */}
      <Tabs
        activeId={tab}
        onChange={(v) => setTab(v as TabValue)}
        items={[
          { id: "all", label: "All Documents", count: stats.total },
          ...DOCUMENT_CATEGORY_META.map((cat) => ({
            id: cat.id,
            label: cat.label,
            count: docs.filter((d) => d.status !== "Archived" && d.category === cat.id).length,
          })),
          {
            id: "archived",
            label: "Archived",
            count: docs.filter((d) => d.status === "Archived").length,
          },
        ]}
      />

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#e5e9ec] bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6d7a7d]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doc no., title, patient, ID..."
            className="pl-9"
          />
        </div>
        <div className="md:col-span-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | GeneratedDocumentStatus)}
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "Draft", label: "Draft" },
              { value: "In Review", label: "In Review" },
              { value: "Finalized", label: "Finalized" },
              { value: "Revised", label: "Revised" },
              { value: "Cancelled", label: "Cancelled" },
            ]}
          />
        </div>
        <div className="md:col-span-2">
          <Select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value as "ALL" | "en" | "gu" | "hi")}
            options={[
              { value: "ALL", label: "All Languages" },
              { value: "en", label: "English" },
              { value: "gu", label: "Gujarati (ગુજરાતી)" },
              { value: "hi", label: "Hindi (हिन्दी)" },
            ]}
          />
        </div>
        <div className="md:col-span-2">
          <DatePicker value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" />
        </div>
        <div className="md:col-span-2">
          <DatePicker value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" />
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No documents found"
          description="Try clearing your filters or create a new certificate, referral letter, or investigation request."
          action={
            <Link href="/admin/certificates/new">
              <Button size="sm" icon={FilePlus2}>
                New Document
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#e5e9ec] bg-white">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e5e9ec] bg-[#f7faf9] text-xs font-semibold uppercase tracking-wide text-[#5a696c]">
                <th className="px-4 py-3">Document No.</th>
                <th className="px-4 py-3">Title & Type</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Lang / Paper</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f3]">
              {filtered.map((doc) => {
                const def = getDocumentTypeDef(doc.type);
                const canEdit = doc.status === "Draft" || doc.status === "In Review";
                const canCancel = doc.status !== "Cancelled" && doc.status !== "Archived";
                return (
                  <tr key={doc.id} className="hover:bg-[#f9fcfb]">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0f2e26]">
                      <Link href={`/admin/certificates/${doc.id}`} className="hover:text-[#046c4b] hover:underline">
                        {doc.documentNumber}
                      </Link>
                      {doc.version > 1 && (
                        <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          v{doc.version}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/certificates/${doc.id}`} className="font-medium text-[#112420] hover:text-[#046c4b]">
                        {doc.title}
                      </Link>
                      <p className="text-xs text-[#6b7a7d]">{def.title}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/patients/${doc.patientId}`} className="font-medium text-[#112420] hover:text-[#046c4b]">
                        {doc.patientName}
                      </Link>
                      <p className="font-mono text-xs text-[#6b7a7d]">{doc.patientId}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4d5c60]">
                      <span className="uppercase">{doc.language}</span> · {doc.paperSize}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4d5c60]">{doc.issueDate}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link href={`/admin/certificates/${doc.id}`} title="View details">
                          <Button variant="ghost" size="sm" icon={Eye}>
                            View
                          </Button>
                        </Link>
                        {canEdit && (
                          <Link href={`/admin/certificates/${doc.id}/edit`} title="Edit draft">
                            <Button variant="ghost" size="sm" icon={FilePenLine}>
                              Edit
                            </Button>
                          </Link>
                        )}
                        <Link href={`/admin/certificates/${doc.id}/print`} title="Print preview">
                          <Button variant="ghost" size="sm" icon={Printer}>
                            Print
                          </Button>
                        </Link>
                        {canCancel && (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Ban}
                            onClick={() => {
                              setCancelTarget(doc);
                              setCancelReason("");
                            }}
                          >
                            Cancel
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={doc.status === "Archived" ? RotateCcw : Archive}
                          onClick={() => {
                            const archive = doc.status !== "Archived";
                            clinicActions.archiveGeneratedDocument(doc.id, archive);
                            notify(archive ? "Document archived." : "Document restored.", "success");
                          }}
                        >
                          {doc.status === "Archived" ? "Restore" : "Archive"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Document"
        description={
          cancelTarget
            ? `Mark ${cancelTarget.documentNumber} as Cancelled? Documents are never permanently deleted and remain auditable with a CANCELLED watermark.`
            : ""
        }
        confirmLabel="Cancel Document"
        tone="danger"
      />
      {cancelTarget && (
        <div className="fixed right-6 bottom-6 z-[110] w-80 rounded-xl border border-rose-200 bg-white p-3 shadow-lg">
          <label className="block text-xs font-semibold text-rose-900">
            Cancellation Reason (required)
          </label>
          <Input
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Issued in error / superseded"
            className="mt-1.5"
          />
        </div>
      )}
    </div>
  );
}
