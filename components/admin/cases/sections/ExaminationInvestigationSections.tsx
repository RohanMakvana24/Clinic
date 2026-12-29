"use client";

import { ChevronDown, ChevronUp, Eye, Plus, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import { DocumentUploadModal } from "@/components/admin/documents/DocumentUploadModal";
import { DocumentViewerModal } from "@/components/admin/documents/DocumentViewerModal";
import {
  Button,
  DatePicker,
  FormField,
  Input,
  Select,
  StatusBadge,
} from "@/components/admin/ui";
import type {
  ExamFindingState,
  InvestigationRecord,
  InvestigationStatus,
  PhysicalExamination,
  SystemicExamKey,
  SystemicExamination,
} from "@/lib/admin-case-types";
import { SYSTEMIC_EXAM_META } from "@/lib/admin-cases";
import { clinicActions } from "@/lib/admin-store";
import type { PatientDocument } from "@/lib/admin-types";

export function PhysicalExaminationSection({
  exam,
  onChange,
}: {
  exam: PhysicalExamination;
  onChange: (next: PhysicalExamination) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="General Appearance" htmlFor="pe-gen">
          <Input
            id="pe-gen"
            value={exam.generalAppearance ?? ""}
            onChange={(e) => onChange({ ...exam, generalAppearance: e.target.value })}
            placeholder="Conscious, cooperative, comfort level..."
          />
        </FormField>
        <FormField label="Build / Nourishment" htmlFor="pe-build">
          <Input
            id="pe-build"
            value={exam.buildNourishment ?? ""}
            onChange={(e) => onChange({ ...exam, buildNourishment: e.target.value })}
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {exam.findings.map((f, idx) => (
          <div
            key={f.name}
            className="flex items-center justify-between gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-[12.5px]"
          >
            <span className="truncate font-medium text-[#162123]">{f.name}</span>
            <Select
              aria-label={f.name}
              value={f.state}
              onChange={(e) =>
                onChange({
                  ...exam,
                  findings: exam.findings.map((item, i) =>
                    i === idx ? { ...item, state: e.target.value as ExamFindingState } : item,
                  ),
                })
              }
              options={[
                { value: "Not examined", label: "Not examined" },
                { value: "Finding present", label: "Finding present" },
                { value: "Finding absent", label: "Finding absent" },
              ]}
              className="h-8 w-[138px] text-[12px]"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Local Examination" htmlFor="pe-loc">
          <AutoTextarea
            id="pe-loc"
            value={exam.localExamination ?? ""}
            onChange={(e) => onChange({ ...exam, localExamination: e.target.value })}
            minRows={2}
          />
        </FormField>
        <FormField label="Additional Physical Findings" htmlFor="pe-add">
          <AutoTextarea
            id="pe-add"
            value={exam.additionalFindings ?? ""}
            onChange={(e) => onChange({ ...exam, additionalFindings: e.target.value })}
            minRows={2}
          />
        </FormField>
      </div>
    </div>
  );
}

export function SystemicExaminationSection({
  exam,
  onChange,
}: {
  exam: SystemicExamination;
  onChange: (next: SystemicExamination) => void;
}) {
  const [openKey, setOpenKey] = useState<SystemicExamKey | null>("respiratory");

  return (
    <div className="space-y-2">
      {SYSTEMIC_EXAM_META.map(({ key, label }) => {
        const entry = exam[key];
        const isOpen = openKey === key;
        return (
          <div
            key={key}
            className="overflow-hidden rounded-xl border border-[#e5e9ec] bg-white"
          >
            <button
              type="button"
              onClick={() => setOpenKey(isOpen ? null : key)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 bg-[#fafbfb] px-3.5 py-2.5 text-left text-[13px] font-medium text-[#162123] hover:bg-[#f2f6f4]"
            >
              <span>{label}</span>
              <div className="flex items-center gap-2">
                <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-[#526063] ring-1 ring-[#e5e9ec]">
                  {entry.state}
                </span>
                {isOpen ? (
                  <ChevronUp className="size-4 text-[#647175]" />
                ) : (
                  <ChevronDown className="size-4 text-[#647175]" />
                )}
              </div>
            </button>
            {isOpen && (
              <div className="space-y-3 border-t border-[#eef1f3] p-3.5">
                <div className="w-full sm:w-[220px]">
                  <FormField label="Examination State" htmlFor={`sys-${key}`}>
                    <Select
                      id={`sys-${key}`}
                      value={entry.state}
                      onChange={(e) =>
                        onChange({
                          ...exam,
                          [key]: { ...entry, state: e.target.value as ExamFindingState },
                        })
                      }
                      options={[
                        { value: "Not examined", label: "Not examined" },
                        { value: "Finding present", label: "Finding present" },
                        { value: "Finding absent", label: "Finding absent" },
                      ]}
                    />
                  </FormField>
                </div>
                <FormField label="Clinical Findings" htmlFor={`sys-f-${key}`}>
                  <AutoTextarea
                    id={`sys-f-${key}`}
                    value={entry.findings ?? ""}
                    onChange={(e) =>
                      onChange({
                        ...exam,
                        [key]: { ...entry, findings: e.target.value },
                      })
                    }
                    minRows={2}
                  />
                </FormField>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function InvestigationsSection({
  patientId,
  patientName,
  investigations,
  documents,
  todayISO,
  onChange,
}: {
  patientId: string;
  patientName: string;
  investigations: InvestigationRecord[];
  documents: PatientDocument[];
  todayISO: string;
  onChange: (next: InvestigationRecord[]) => void;
}) {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const patientDocs = documents.filter((d) => d.patientId === patientId);

  const addInvestigation = () => {
    onChange([
      ...investigations,
      {
        id: `inv-${Date.now()}`,
        name: "",
        category: "Blood Reports",
        advisedDate: todayISO,
        status: "Ordered",
      },
    ]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="outline" size="sm" icon={Plus} onClick={addInvestigation}>
          Add Investigation
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon={Upload}
          onClick={() => setUploadOpen(true)}
        >
          Upload Lab Report
        </Button>
      </div>

      {investigations.length === 0 ? (
        <p className="text-[12.5px] text-[#7a878a]">
          No investigations advised or linked for this visit.
        </p>
      ) : (
        <div className="space-y-2.5">
          {investigations.map((inv) => {
            const linkedIdx = inv.documentId
              ? patientDocs.findIndex((d) => d.id === inv.documentId)
              : -1;
            return (
              <div
                key={inv.id}
                className="space-y-2.5 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <Input
                      value={inv.name}
                      onChange={(e) =>
                        onChange(
                          investigations.map((x) =>
                            x.id === inv.id ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="Test / investigation name"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <DatePicker
                      value={inv.advisedDate}
                      onChange={(e) =>
                        onChange(
                          investigations.map((x) =>
                            x.id === inv.id ? { ...x, advisedDate: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      value={inv.status}
                      onChange={(e) =>
                        onChange(
                          investigations.map((x) =>
                            x.id === inv.id
                              ? { ...x, status: e.target.value as InvestigationStatus }
                              : x,
                          ),
                        )
                      }
                      options={[
                        { value: "Ordered", label: "Ordered" },
                        { value: "Pending", label: "Pending" },
                        { value: "Received", label: "Received" },
                        { value: "Reviewed", label: "Reviewed" },
                      ]}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-1.5 sm:col-span-3">
                    <StatusBadge status={inv.status} />
                    {linkedIdx >= 0 && (
                      <button
                        type="button"
                        onClick={() => setViewerIndex(linkedIdx)}
                        aria-label="View linked report"
                        className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] bg-white text-[#046c4b] hover:bg-[#edf6f2]"
                      >
                        <Eye className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onChange(investigations.filter((x) => x.id !== inv.id))
                      }
                      aria-label="Remove investigation"
                      className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#fecdca] bg-white text-[#b42318] hover:bg-[#fef2f2]"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Input
                    value={inv.resultSummary ?? ""}
                    onChange={(e) =>
                      onChange(
                        investigations.map((x) =>
                          x.id === inv.id ? { ...x, resultSummary: e.target.value } : x,
                        ),
                      )
                    }
                    placeholder="Clinician-entered result summary..."
                  />
                  <Select
                    value={inv.documentId ?? ""}
                    onChange={(e) =>
                      onChange(
                        investigations.map((x) =>
                          x.id === inv.id
                            ? { ...x, documentId: e.target.value || undefined }
                            : x,
                        ),
                      )
                    }
                    options={[
                      { value: "", label: "Link uploaded document (optional)" },
                      ...patientDocs.map((d) => ({ value: d.id, label: d.name })),
                    ]}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {uploadOpen && (
        <DocumentUploadModal
          prefilledPatientId={patientId}
          defaultCategory="Blood Reports"
          uploadedBy="Dr. Vijay J. Sagar"
          onClose={() => setUploadOpen(false)}
          onUploaded={(docs) => {
            setUploadOpen(false);
            if (docs.length > 0) {
              const first = docs[0];
              onChange([
                ...investigations,
                {
                  id: `inv-${Date.now()}`,
                  name: first.name,
                  category: first.category,
                  advisedDate: first.date || todayISO,
                  status: "Received",
                  documentId: first.id,
                },
              ]);
            }
          }}
        />
      )}

      {viewerIndex !== null && patientDocs.length > 0 && (
        <DocumentViewerModal
          documents={patientDocs}
          initialIndex={viewerIndex}
          resolvePatientName={() => patientName}
          onClose={() => setViewerIndex(null)}
          onUpdateMetadata={(id, patch) => clinicActions.updateDocument(id, patch)}
          onDelete={(docId) => {
            clinicActions.deleteDocument(docId);
            setViewerIndex(null);
          }}
        />
      )}
    </div>
  );
}
