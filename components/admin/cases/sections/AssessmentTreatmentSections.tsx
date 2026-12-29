"use client";

import { ClipboardPenLine, FileText, Lock, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import {
  Button,
  DatePicker,
  FormField,
  Input,
  Select,
} from "@/components/admin/ui";
import type {
  CaseAttachmentLink,
  ClinicalAssessment,
  DoctorTextSnippet,
  FollowUpPlan,
  InternalDoctorNotes,
  PatientAdvice,
  TreatmentPlan,
} from "@/lib/admin-case-types";
import { addDaysISO } from "@/lib/admin-format";
import { getSlotsForDate } from "@/lib/admin-slots";
import type { Appointment, PatientDocument } from "@/lib/admin-types";

export function ClinicalAssessmentSection({
  assessment,
  onChange,
}: {
  assessment: ClinicalAssessment;
  onChange: (next: ClinicalAssessment) => void;
}) {
  const addDiagnosis = () => {
    onChange({
      ...assessment,
      diagnoses: [
        ...assessment.diagnoses,
        { id: `dx-${Date.now()}`, label: "", type: "Primary" },
      ],
    });
  };

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <FormField label="Provisional / Working Diagnosis" htmlFor="ca-prov">
            <Input
              id="ca-prov"
              value={assessment.provisionalDiagnosis ?? ""}
              onChange={(e) =>
                onChange({ ...assessment, provisionalDiagnosis: e.target.value })
              }
              placeholder="Entered solely by clinician..."
            />
          </FormField>
        </div>
        <FormField label="Severity" htmlFor="ca-sev">
          <Select
            id="ca-sev"
            value={assessment.severity ?? "Not specified"}
            onChange={(e) =>
              onChange({
                ...assessment,
                severity: e.target.value as ClinicalAssessment["severity"],
              })
            }
            options={[
              { value: "Not specified", label: "Not specified" },
              { value: "Mild", label: "Mild" },
              { value: "Moderate", label: "Moderate" },
              { value: "Severe", label: "Severe" },
            ]}
          />
        </FormField>
      </div>

      <FormField label="Clinical Assessment Summary" htmlFor="ca-sum">
        <AutoTextarea
          id="ca-sum"
          value={assessment.summary ?? ""}
          onChange={(e) => onChange({ ...assessment, summary: e.target.value })}
          minRows={2}
        />
      </FormField>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-[#2c383b]">
            Additional / Differential Diagnoses
          </span>
          <Button variant="outline" size="sm" icon={Plus} onClick={addDiagnosis}>
            Add Diagnosis
          </Button>
        </div>
        {assessment.diagnoses.map((d) => (
          <div key={d.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <Input
                value={d.label}
                onChange={(e) =>
                  onChange({
                    ...assessment,
                    diagnoses: assessment.diagnoses.map((x) =>
                      x.id === d.id ? { ...x, label: e.target.value } : x,
                    ),
                  })
                }
                placeholder="Diagnosis label"
              />
            </div>
            <div className="sm:col-span-4">
              <Select
                value={d.type}
                onChange={(e) =>
                  onChange({
                    ...assessment,
                    diagnoses: assessment.diagnoses.map((x) =>
                      x.id === d.id
                        ? { ...x, type: e.target.value as "Primary" | "Secondary" | "Differential" }
                        : x,
                    ),
                  })
                }
                options={[
                  { value: "Primary", label: "Primary" },
                  { value: "Secondary", label: "Secondary" },
                  { value: "Differential", label: "Differential" },
                ]}
              />
            </div>
            <div className="flex justify-end sm:col-span-1">
              <button
                type="button"
                aria-label="Remove diagnosis"
                onClick={() =>
                  onChange({
                    ...assessment,
                    diagnoses: assessment.diagnoses.filter((x) => x.id !== d.id),
                  })
                }
                className="grid size-9 cursor-pointer place-items-center rounded-lg border border-[#fecdca] bg-white text-[#b42318]"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TreatmentPlanSection({
  plan,
  patientId,
  caseId,
  visitId,
  onChange,
}: {
  plan: TreatmentPlan;
  patientId: string;
  caseId: string;
  visitId: string;
  onChange: (next: TreatmentPlan) => void;
}) {
  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cce4d9] bg-[#edf6f2] px-3.5 py-2.5 text-[12.5px] text-[#046c4b]">
        <span>Medicine dispensing & prescriptions stay linked in the Rx module.</span>
        <Link
          href={`/admin/prescriptions/new?patientId=${encodeURIComponent(patientId)}&caseId=${encodeURIComponent(caseId)}&visitId=${encodeURIComponent(visitId)}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#046c4b] px-3 text-[12px] font-medium text-white hover:bg-[#03553b]"
        >
          <ClipboardPenLine className="size-3.5" />
          <span>Create Prescription</span>
        </Link>
      </div>

      <FormField label="Treatment Approach" htmlFor="tp-app">
        <Input
          id="tp-app"
          value={plan.approach ?? ""}
          onChange={(e) => onChange({ ...plan, approach: e.target.value })}
          placeholder="e.g. Individualized constitutional care, acute symptomatic plan..."
        />
      </FormField>
      <FormField label="Plan & Monitoring Notes" htmlFor="tp-notes">
        <AutoTextarea
          id="tp-notes"
          value={plan.planNotes ?? ""}
          onChange={(e) => onChange({ ...plan, planNotes: e.target.value })}
          minRows={2}
        />
      </FormField>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Non-Pharmacological Care" htmlFor="tp-non">
          <AutoTextarea
            id="tp-non"
            value={plan.nonPharmacological ?? ""}
            onChange={(e) => onChange({ ...plan, nonPharmacological: e.target.value })}
            minRows={2}
          />
        </FormField>
        <FormField label="Referrals / Escalation" htmlFor="tp-ref">
          <AutoTextarea
            id="tp-ref"
            value={plan.referrals ?? ""}
            onChange={(e) => onChange({ ...plan, referrals: e.target.value })}
            minRows={2}
          />
        </FormField>
      </div>
    </div>
  );
}

export function PatientAdviceSection({
  advice,
  snippets,
  onChange,
}: {
  advice: PatientAdvice;
  snippets: DoctorTextSnippet[];
  onChange: (next: PatientAdvice) => void;
}) {
  const adviceSnippets = snippets.filter((s) => s.section === "advice" || s.section === "general");

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select
          value={advice.language}
          onChange={(e) =>
            onChange({ ...advice, language: e.target.value as PatientAdvice["language"] })
          }
          options={[
            { value: "English", label: "English" },
            { value: "Gujarati", label: "ગુજરાતી (Gujarati)" },
            { value: "Hindi", label: "हिन्दी (Hindi)" },
            { value: "Multilingual", label: "Multilingual" },
          ]}
          className="h-9 w-[200px]"
        />
        <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#2c383b]">
          <input
            type="checkbox"
            checked={advice.includeInPrint}
            onChange={(e) => onChange({ ...advice, includeInPrint: e.target.checked })}
            className="admin-checkbox"
          />
          Include on patient-facing summary
        </label>
      </div>

      {adviceSnippets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {adviceSnippets.map((sn) => (
            <button
              key={sn.id}
              type="button"
              onClick={() =>
                onChange({
                  ...advice,
                  generalInstructions: advice.generalInstructions
                    ? `${advice.generalInstructions}\n${sn.content}`
                    : sn.content,
                })
              }
              className="cursor-pointer rounded-md border border-[#d5dcdf] bg-[#fafbfb] px-2.5 py-1 text-[11.5px] font-medium text-[#046c4b] hover:border-[#046c4b] hover:bg-[#edf6f2]"
            >
              + {sn.title}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Diet Advice" htmlFor="adv-diet">
          <AutoTextarea
            id="adv-diet"
            value={advice.dietAdvice ?? ""}
            onChange={(e) => onChange({ ...advice, dietAdvice: e.target.value })}
            placeholder="Supports English, ગુજરાતી, हिन्दी..."
            minRows={2}
          />
        </FormField>
        <FormField label="Lifestyle Advice" htmlFor="adv-life">
          <AutoTextarea
            id="adv-life"
            value={advice.lifestyleAdvice ?? ""}
            onChange={(e) => onChange({ ...advice, lifestyleAdvice: e.target.value })}
            minRows={2}
          />
        </FormField>
      </div>
      <FormField label="General Patient Instructions" htmlFor="adv-gen">
        <AutoTextarea
          id="adv-gen"
          value={advice.generalInstructions ?? ""}
          onChange={(e) => onChange({ ...advice, generalInstructions: e.target.value })}
          minRows={2}
        />
      </FormField>
    </div>
  );
}

export function CaseAttachmentsSection({
  patientId,
  attachments,
  documents,
  onChange,
}: {
  patientId: string;
  attachments: CaseAttachmentLink[];
  documents: PatientDocument[];
  onChange: (next: CaseAttachmentLink[]) => void;
}) {
  const patientDocs = documents.filter((d) => d.patientId === patientId);
  const linkedIds = new Set(attachments.map((a) => a.documentId));
  const available = patientDocs.filter((d) => !linkedIds.has(d.id));

  return (
    <div className="space-y-3">
      {available.length > 0 && (
        <Select
          value=""
          onChange={(e) => {
            const doc = available.find((d) => d.id === e.target.value);
            if (!doc) return;
            onChange([
              ...attachments,
              {
                documentId: doc.id,
                name: doc.name,
                category: doc.category,
                linkedAt: new Date().toISOString(),
              },
            ]);
          }}
          options={[
            { value: "", label: "Link existing patient document..." },
            ...available.map((d) => ({ value: d.id, label: `${d.name} (${d.category})` })),
          ]}
        />
      )}

      {attachments.length === 0 ? (
        <p className="text-[12.5px] text-[#7a878a]">
          No documents linked to this visit. Unlinking never deletes the document from Medical Documents.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {attachments.map((a) => (
            <li
              key={a.documentId}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-[12.5px]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FileText className="size-3.5 shrink-0 text-[#046c4b]" />
                <span className="truncate font-medium text-[#162123]">{a.name}</span>
                <span className="text-[11px] text-[#6d7a7d]">{a.category}</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange(attachments.filter((x) => x.documentId !== a.documentId))
                }
                className="cursor-pointer text-[11.5px] font-medium text-[#b42318] hover:underline"
              >
                Unlink
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FollowUpSchedulingSection({
  plan,
  appointments,
  todayISO,
  onChange,
}: {
  plan: FollowUpPlan;
  appointments: Appointment[];
  todayISO: string;
  onChange: (next: FollowUpPlan) => void;
}) {
  const presets: Array<{ id: FollowUpPlan["option"]; label: string; days?: number }> = [
    { id: "none", label: "None" },
    { id: "3days", label: "3 Days", days: 3 },
    { id: "7days", label: "7 Days", days: 7 },
    { id: "14days", label: "14 Days", days: 14 },
    { id: "30days", label: "30 Days", days: 30 },
    { id: "custom", label: "Custom" },
  ];

  const availableSlots = useMemo(() => {
    if (!plan.date) return [];
    return getSlotsForDate(plan.date, appointments).filter(
      (s) => !s.booked && !s.blocked && !s.isPastToday,
    );
  }, [plan.date, appointments]);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              const date =
                p.days !== undefined && todayISO
                  ? addDaysISO(new Date(`${todayISO}T12:00:00`), p.days)
                  : p.id === "none"
                    ? undefined
                    : plan.date;
              onChange({ ...plan, option: p.id, date });
            }}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[12px] font-medium ${
              plan.option === p.id
                ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                : "border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#f6f8fa]"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {plan.option !== "none" && (
        <div className="space-y-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField label="Follow-up Date" htmlFor="fu-date">
              <DatePicker
                id="fu-date"
                value={plan.date ?? ""}
                min={todayISO || undefined}
                onChange={(e) => onChange({ ...plan, date: e.target.value, time: undefined })}
              />
            </FormField>
            <FormField label="Available Slot" htmlFor="fu-time">
              <Select
                id="fu-time"
                value={plan.time ?? ""}
                onChange={(e) => onChange({ ...plan, time: e.target.value || undefined })}
                options={[
                  { value: "", label: "Select time (optional)" },
                  ...availableSlots.map((s) => ({
                    value: s.time,
                    label: `${s.label} (${s.session})`,
                  })),
                ]}
              />
            </FormField>
            <FormField label="Purpose" htmlFor="fu-purpose">
              <Input
                id="fu-purpose"
                value={plan.purpose ?? ""}
                onChange={(e) => onChange({ ...plan, purpose: e.target.value })}
                placeholder="Symptom review..."
              />
            </FormField>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#2c383b]">
            <input
              type="checkbox"
              checked={plan.bookAppointment}
              onChange={(e) => onChange({ ...plan, bookAppointment: e.target.checked })}
              className="admin-checkbox"
            />
            Also book confirmed appointment on completion (requires date & slot)
          </label>
        </div>
      )}
    </div>
  );
}

export function InternalNotesSection({
  notes,
  onChange,
}: {
  notes: InternalDoctorNotes;
  onChange: (next: InternalDoctorNotes) => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-[#fde68a] bg-[#fffbeb]/60 p-3.5">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#92400e]">
        <Lock className="size-3.5" />
        Internal Doctor Only — Strictly excluded from patient-facing printouts, CSV exports, TV displays & global search.
      </p>
      <FormField label="Private Clinical Notes" htmlFor="in-text">
        <AutoTextarea
          id="in-text"
          value={notes.text ?? ""}
          onChange={(e) => onChange({ ...notes, text: e.target.value })}
          minRows={2}
        />
      </FormField>
      <FormField label="Follow-up Reminders" htmlFor="in-rem">
        <Input
          id="in-rem"
          value={notes.followUpReminders ?? ""}
          onChange={(e) => onChange({ ...notes, followUpReminders: e.target.value })}
          placeholder="Private reminder for next consultation..."
        />
      </FormField>
    </div>
  );
}
