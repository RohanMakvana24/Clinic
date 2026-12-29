"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Archive,
  ArrowLeft,
  Ban,
  FileCheck2,
  FilePenLine,
  GitBranch,
  History,
  Printer,
  RotateCcw,
} from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { GeneratedDocumentSheet } from "@/components/admin/documents/GeneratedDocumentSheet";
import {
  Button,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import type { InvestigationStatus } from "@/lib/admin-documents-types";
import { clinicActions } from "@/lib/admin-store";

export function CertificateDetailsClient({ documentId }: { documentId: string }) {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();

  const [reviseOpen, setReviseOpen] = useState(false);
  const [reviseReason, setReviseReason] = useState("");
  const [reviseStatement, setReviseStatement] = useState("");
  const [reviseRemarks, setReviseRemarks] = useState("");
  const [reviseConfirmed, setReviseConfirmed] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const [compareVersion, setCompareVersion] = useState<number | null>(null);

  const doc = (state?.generatedDocuments ?? []).find((d) => d.id === documentId);
  if (!doc) {
    return (
      <EmptyState
        icon={FileCheck2}
        title="Document not found"
        description="The requested certificate or clinical document does not exist in local storage."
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

  const patient = state?.patients.find((p) => p.id === doc.patientId) ?? null;
  const relatedCase = doc.relatedCaseId
    ? state?.clinicalCases?.find((c) => c.id === doc.relatedCaseId) ?? null
    : null;
  const relatedVisit = relatedCase
    ? state?.consultationVisits?.find((v) => v.caseId === relatedCase.id) ?? null
    : null;
  const relatedRx = doc.relatedPrescriptionId
    ? state?.digitalPrescriptions?.find((r) => r.id === doc.relatedPrescriptionId) ?? null
    : null;
  const uploadedDocs = (state?.documents ?? []).filter((d) => d.patientId === doc.patientId);

  const canEditDraft = doc.status === "Draft" || doc.status === "In Review";
  const canRevise = doc.status === "Finalized" || doc.status === "Revised";
  const canCancel = doc.status !== "Cancelled" && doc.status !== "Archived";

  const selectedRev = compareVersion !== null
    ? doc.revisions.find((r) => r.version === compareVersion) ?? null
    : null;

  const openReviseModal = () => {
    setReviseReason("");
    setReviseStatement(doc.fields.clinicalStatement ?? doc.fields.bodyPlainText ?? "");
    setReviseRemarks(doc.fields.remarks ?? "");
    setReviseConfirmed(false);
    setReviseOpen(true);
  };

  const handleRevise = () => {
    const isBodyDoc = doc.category === "custom_document" || doc.category === "patient_document";
    const res = clinicActions.reviseGeneratedDocument({
      id: doc.id,
      reason: reviseReason,
      reviewedByDoctor: reviseConfirmed,
      fields: {
        ...doc.fields,
        clinicalStatement: isBodyDoc ? doc.fields.clinicalStatement : reviseStatement,
        bodyPlainText: isBodyDoc ? reviseStatement : doc.fields.bodyPlainText,
        remarks: reviseRemarks,
      },
    });
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Revised to version v${res.document.version}. Prior snapshot preserved.`, "success");
    setReviseOpen(false);
  };

  const handleCancel = () => {
    const res = clinicActions.cancelGeneratedDocument(doc.id, cancelReason);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify("Document marked as Cancelled.", "success");
    setCancelOpen(false);
    setCancelReason("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={FileCheck2}
        title={doc.title}
        description={`${doc.documentNumber} · v${doc.version} · ${doc.patientName} (${doc.patientId})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/certificates">
              <Button variant="secondary" size="sm" icon={ArrowLeft}>
                Directory
              </Button>
            </Link>
            {canEditDraft && (
              <Link href={`/admin/certificates/${doc.id}/edit`}>
                <Button variant="secondary" size="sm" icon={FilePenLine}>
                  Edit Draft
                </Button>
              </Link>
            )}
            {canRevise && (
              <Button variant="secondary" size="sm" icon={GitBranch} onClick={openReviseModal}>
                Revise Document
              </Button>
            )}
            <Link href={`/admin/certificates/${doc.id}/print`}>
              <Button size="sm" icon={Printer}>
                Print Preview
              </Button>
            </Link>
            {canCancel && (
              <Button variant="danger" size="sm" icon={Ban} onClick={() => setCancelOpen(true)}>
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
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge status={doc.status} />
        <span className="text-xs text-[#5a696c]">
          Issued: <strong>{doc.issueDate}</strong> {doc.issueTime ? `at ${doc.issueTime}` : ""}
        </span>
        <span className="text-xs text-[#5a696c]">
          Language: <strong className="uppercase">{doc.language}</strong>
        </span>
        <span className="text-xs text-[#5a696c]">
          Prints initiated: <strong>{doc.printCount}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="overflow-auto rounded-xl border border-[#e5e9ec] bg-[#eef2f1] p-4 xl:col-span-8">
          <GeneratedDocumentSheet
            document={doc}
            snapshotOverride={selectedRev?.snapshot}
            patient={patient}
            relatedCase={relatedCase}
            relatedVisit={relatedVisit}
            relatedPrescription={relatedRx}
            scale={0.82}
          />
        </div>

        <div className="space-y-4 xl:col-span-4">
          {/* Investigation Tracking */}
          {(doc.fields.investigationItems ?? []).length > 0 && (
            <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-4">
              <h3 className="text-sm font-bold text-[#112420]">Investigation Status Tracking</h3>
              <ul className="space-y-2.5">
                {(doc.fields.investigationItems ?? []).map((item) => (
                  <li key={item.id} className="rounded-lg border border-[#eef2f3] p-2.5 text-xs">
                    <p className="font-semibold text-[#112420]">{item.name}</p>
                    <div className="mt-2 grid grid-cols-1 gap-2">
                      <Select
                        value={item.status}
                        onChange={(e) => {
                          clinicActions.updateInvestigationItemStatus(
                            doc.id,
                            item.id,
                            e.target.value as InvestigationStatus,
                          );
                          notify(`Updated ${item.name} to ${e.target.value}.`, "success");
                        }}
                        options={[
                          { value: "Requested", label: "Requested" },
                          { value: "Pending", label: "Pending" },
                          { value: "Sample Collected", label: "Sample Collected" },
                          { value: "Report Received", label: "Report Received" },
                          { value: "Reviewed", label: "Reviewed" },
                          { value: "Cancelled", label: "Cancelled" },
                        ]}
                      />
                      {uploadedDocs.length > 0 && (
                        <Select
                          value={item.linkedUploadedDocId ?? ""}
                          onChange={(e) => {
                            clinicActions.updateInvestigationItemStatus(
                              doc.id,
                              item.id,
                              item.status,
                              e.target.value || undefined,
                            );
                            notify("Linked uploaded report.", "success");
                          }}
                          options={[
                            { value: "", label: "Link uploaded report (optional)..." },
                            ...uploadedDocs.map((ud) => ({
                              value: ud.id,
                              label: ud.name,
                            })),
                          ]}
                        />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Revision History */}
          <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#112420]">
              <History className="size-4 text-[#046c4b]" /> Version & Revision History
            </h3>
            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={() => setCompareVersion(null)}
                className={`w-full rounded-lg border px-3 py-2 text-left ${
                  compareVersion === null
                    ? "border-[#046c4b] bg-[#eef7f3] text-[#046c4b]"
                    : "border-[#e5e9ec] hover:bg-slate-50"
                }`}
              >
                <p className="font-semibold">Current Version (v{doc.version})</p>
                <p className="text-[11px] opacity-80">{doc.status}</p>
              </button>
              {doc.revisions.map((rev) => (
                <button
                  key={rev.version}
                  type="button"
                  onClick={() => setCompareVersion(rev.version)}
                  className={`w-full rounded-lg border px-3 py-2 text-left ${
                    compareVersion === rev.version
                      ? "border-[#046c4b] bg-[#eef7f3] text-[#046c4b]"
                      : "border-[#e5e9ec] hover:bg-slate-50"
                  }`}
                >
                  <p className="font-semibold">Archived Snapshot (v{rev.version})</p>
                  <p className="text-[11px] opacity-80">Reason: {rev.reason}</p>
                </button>
              ))}
            </div>
          </section>

          {/* Activity Log */}
          <section className="space-y-2.5 rounded-xl border border-[#e5e9ec] bg-white p-4">
            <h3 className="text-sm font-bold text-[#112420]">Document Activity</h3>
            <ul className="space-y-2 text-xs">
              {doc.activity.map((entry) => (
                <li key={entry.id} className="border-b border-[#f0f3f4] pb-2 last:border-0">
                  <p className="font-medium text-[#112420]">{entry.action}</p>
                  {entry.details && <p className="text-[#5a696c]">{entry.details}</p>}
                  <p className="text-[10px] text-[#7c8c90]">
                    {entry.by} · {entry.at.slice(0, 16).replace("T", " ")}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Revise Modal */}
      <Modal
        open={reviseOpen}
        onClose={() => setReviseOpen(false)}
        title={`Revise ${doc.documentNumber} (v${doc.version} → v${doc.version + 1})`}
        description="The previous finalized snapshot will remain preserved in revision history."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviseOpen(false)}>Cancel</Button>
            <Button onClick={handleRevise}>Save Revision</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Revision Reason" required>
            <Input
              value={reviseReason}
              onChange={(e) => setReviseReason(e.target.value)}
              placeholder="e.g. Updated spelling / added clinical remark"
            />
          </FormField>
          <FormField label="Updated Statement / Body">
            <Textarea
              rows={4}
              value={reviseStatement}
              onChange={(e) => setReviseStatement(e.target.value)}
            />
          </FormField>
          <FormField label="Updated Remarks">
            <Textarea
              rows={2}
              value={reviseRemarks}
              onChange={(e) => setReviseRemarks(e.target.value)}
            />
          </FormField>
          <label className="flex items-center gap-2 text-xs text-[#112420]">
            <input
              type="checkbox"
              checked={reviseConfirmed}
              onChange={(e) => setReviseConfirmed(e.target.checked)}
            />
            I have reviewed and confirm this revised version.
          </label>
        </div>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`Cancel ${doc.documentNumber}`}
        description="Cancelled documents are kept for audit with a CANCELLED watermark."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelOpen(false)}>Back</Button>
            <Button variant="danger" onClick={handleCancel}>Confirm Cancel</Button>
          </>
        }
      >
        <FormField label="Cancellation Reason" required>
          <Input
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancelling document"
          />
        </FormField>
      </Modal>
    </div>
  );
}
