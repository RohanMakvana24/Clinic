"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Lock, Printer } from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  EmptyState,
  FormField,
  Select,
} from "@/components/admin/ui";
import type {
  CasePrintDocType,
  CasePrintSections,
  ConsultationVisit,
} from "@/lib/admin-case-types";
import {
  SYSTEMIC_EXAM_META,
  getDocTypeDefaultSections,
  getPrintPresetSections,
  getVisitPrimaryComplaintText,
} from "@/lib/admin-cases";
import { formatDate, formatTime } from "@/lib/admin-format";

const DOC_TYPES: Array<{ value: CasePrintDocType; label: string }> = [
  { value: "complete-case", label: "Complete Clinical Case Paper" },
  { value: "quick-opd", label: "Quick OPD Consultation Sheet" },
  { value: "detailed-homeopathy", label: "Detailed Homeopathy Case Sheet" },
  { value: "follow-up-report", label: "Follow-up Visit Report" },
  { value: "patient-summary", label: "Patient Consultation Summary" },
  { value: "investigation-request", label: "Investigation Request Slip" },
  { value: "blank-case", label: "Blank Case Sheet (Printable)" },
  { value: "blank-homeopathy", label: "Blank Homeopathy Intake Form" },
];

const SECTION_LABELS: Array<{ key: keyof CasePrintSections; label: string; privateNote?: boolean }> = [
  { key: "patientDetails", label: "Patient Header & Demographics" },
  { key: "complaints", label: "Chief Complaints" },
  { key: "hpi", label: "History of Present Illness" },
  { key: "vitals", label: "Vital Signs" },
  { key: "medicalHistory", label: "Past Medical History" },
  { key: "familyHistory", label: "Family History" },
  { key: "personalHistory", label: "Personal History" },
  { key: "examination", label: "Physical & Systemic Exam" },
  { key: "homeopathyGenerals", label: "Homeopathy: Physical Generals" },
  { key: "homeopathyMental", label: "Homeopathy: Mental & Emotional", privateNote: true },
  { key: "homeopathyModalities", label: "Homeopathy: Modalities" },
  { key: "homeopathyAdditional", label: "Homeopathy: Additional Notes" },
  { key: "investigations", label: "Investigations" },
  { key: "clinicalAssessment", label: "Clinical Assessment" },
  { key: "treatmentPlan", label: "Treatment Plan" },
  { key: "advice", label: "Patient Advice (EN/GU/HI)" },
  { key: "followUp", label: "Follow-up Schedule" },
  { key: "internalNotes", label: "Internal Doctor Notes (Private)", privateNote: true },
  { key: "signatureSpace", label: "Doctor Signature Space" },
];

export function CasePrintClient({ caseId }: { caseId: string }) {
  const { state } = useClinicStore();
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialDocType = (searchParams.get("docType") as CasePrintDocType) || "complete-case";
  const requestedVisitId = searchParams.get("visitId") || "";

  const [docType, setDocType] = useState<CasePrintDocType>(
    DOC_TYPES.some((d) => d.value === initialDocType) ? initialDocType : "complete-case",
  );
  const [sections, setSections] = useState<CasePrintSections>(() =>
    getDocTypeDefaultSections(
      DOC_TYPES.some((d) => d.value === initialDocType) ? initialDocType : "complete-case",
    ),
  );
  const [selectedVisitId, setSelectedVisitId] = useState(requestedVisitId);
  const [pageSize, setPageSize] = useState<"A4" | "A5">("A4");
  const [colorMode, setColorMode] = useState<"color" | "mono">("color");
  const [margins, setMargins] = useState<"normal" | "compact" | "wide">("normal");
  const [prePrinted, setPrePrinted] = useState(false);

  const activeCase = useMemo(
    () => (state?.clinicalCases ?? []).find((c) => c.id === caseId) ?? null,
    [state, caseId],
  );

  const caseVisits = useMemo(
    () =>
      (state?.consultationVisits ?? [])
        .filter((v) => v.caseId === caseId)
        .sort((a, b) => b.visitNumber - a.visitNumber),
    [state, caseId],
  );

  const activeVisit: ConsultationVisit | null = useMemo(() => {
    if (caseVisits.length === 0) return null;
    if (selectedVisitId) {
      return caseVisits.find((v) => v.id === selectedVisitId) ?? caseVisits[0];
    }
    return caseVisits[0];
  }, [caseVisits, selectedVisitId]);

  const patient = useMemo(
    () =>
      activeCase
        ? (state?.patients ?? []).find((p) => p.id === activeCase.patientId) ?? null
        : null,
    [state, activeCase],
  );

  if (!state) {
    return <div className="h-96 animate-pulse rounded-2xl bg-white" />;
  }

  if (!activeCase || !activeVisit) {
    return (
      <EmptyState
        icon={Printer}
        title="Printable case not found"
        description="Unable to locate the clinical case or consultation visit to print."
        action={
          <Button variant="outline" icon={ArrowLeft} onClick={() => router.push("/admin/cases")}>
            Back to Cases
          </Button>
        }
      />
    );
  }

  const isBlankTemplate =
    docType === "blank-case" || docType === "blank-homeopathy";
  const isPatientFacing = docType === "patient-summary" || docType === "investigation-request";

  const handleDocTypeChange = (next: CasePrintDocType) => {
    setDocType(next);
    setSections(getDocTypeDefaultSections(next));
  };

  const applyPreset = (preset: "internal" | "patient") => {
    setSections(getPrintPresetSections(preset));
  };

  const marginPad =
    margins === "compact" ? "p-5" : margins === "wide" ? "p-12" : "p-8";
  const accentColor = colorMode === "mono" ? "#111827" : "#046c4b";
  const softBg = colorMode === "mono" ? "#f9fafb" : "#edf6f2";
  const borderCol = colorMode === "mono" ? "#d1d5db" : "#cce4d9";

  // Safety guard: never print internal notes on patient summary / investigation request unless explicitly NOT patient-facing
  const showInternalNotes = sections.internalNotes && !isPatientFacing;
  const showMentalHistory =
    sections.homeopathyMental &&
    (!isPatientFacing || Boolean(activeVisit.homeopathy.mentalEmotional.includeInPatientPrint));

  return (
    <div className="space-y-4 pb-12">
      {/* Dynamic @page rule for A4 / A5 */}
      <style>{`
        @media print {
          @page {
            size: ${pageSize};
            margin: ${margins === "compact" ? "8mm" : margins === "wide" ? "18mm" : "12mm"};
          }
          body {
            background: #ffffff !important;
          }
        }
      `}</style>

      {/* Non-print toolbar */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() =>
                router.push(`/admin/cases/${encodeURIComponent(activeCase.id)}`)
              }
            >
              Back to Case
            </Button>
            <div>
              <h1 className="text-[16px] font-semibold text-[#162123]">
                Print Studio · {activeCase.caseNumber}
              </h1>
              <p className="text-[12px] text-[#647175]">
                Configure layout, sections, and patient privacy before printing or saving as PDF.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              onClick={() => window.print()}
            >
              Save as PDF
            </Button>
            <Button size="sm" icon={Printer} onClick={() => window.print()}>
              Print Now
            </Button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#eef1f3] pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <FormField label="Document Type" htmlFor="pr-doc">
            <Select
              id="pr-doc"
              value={docType}
              onChange={(e) => handleDocTypeChange(e.target.value as CasePrintDocType)}
              options={DOC_TYPES}
            />
          </FormField>
          <FormField label="Visit" htmlFor="pr-visit">
            <Select
              id="pr-visit"
              value={activeVisit.id}
              onChange={(e) => setSelectedVisitId(e.target.value)}
              options={caseVisits.map((v) => ({
                value: v.id,
                label: `Visit #${v.visitNumber} (${formatDate(v.date)})`,
              }))}
            />
          </FormField>
          <FormField label="Paper Size" htmlFor="pr-size">
            <Select
              id="pr-size"
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as "A4" | "A5")}
              options={[
                { value: "A4", label: "A4 (210 × 297 mm)" },
                { value: "A5", label: "A5 (148 × 210 mm)" },
              ]}
            />
          </FormField>
          <FormField label="Color Mode" htmlFor="pr-color">
            <Select
              id="pr-color"
              value={colorMode}
              onChange={(e) => setColorMode(e.target.value as "color" | "mono")}
              options={[
                { value: "color", label: "Emerald Brand Color" },
                { value: "mono", label: "Black & White / Mono" },
              ]}
            />
          </FormField>
          <FormField label="Margins" htmlFor="pr-margin">
            <Select
              id="pr-margin"
              value={margins}
              onChange={(e) => setMargins(e.target.value as "normal" | "compact" | "wide")}
              options={[
                { value: "compact", label: "Compact" },
                { value: "normal", label: "Standard" },
                { value: "wide", label: "Wide" },
              ]}
            />
          </FormField>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => applyPreset("patient")}>
              Patient Copy Preset
            </Button>
            <Button variant="outline" size="sm" onClick={() => applyPreset("internal")}>
              Internal Record Preset
            </Button>
            <label className="ml-2 flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#2c383b]">
              <input
                type="checkbox"
                checked={prePrinted}
                onChange={(e) => setPrePrinted(e.target.checked)}
                className="admin-checkbox"
              />
              Pre-printed Letterhead (hide clinic header)
            </label>
          </div>
          {isPatientFacing && (
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#92400e]">
              <Lock className="size-3.5" />
              Internal doctor notes are locked out on patient-facing documents.
            </span>
          )}
        </div>

        <details className="mt-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] px-3.5 py-2">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-[#162123]">
            Customize Included Sections
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-2 pb-1 sm:grid-cols-2 lg:grid-cols-4">
            {SECTION_LABELS.map((item) => {
              const disabled = isPatientFacing && item.key === "internalNotes";
              return (
                <label
                  key={item.key}
                  className={`flex items-center gap-2 text-[12px] ${
                    disabled ? "text-[#9ca7aa]" : "cursor-pointer text-[#2c383b]"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={disabled ? false : sections[item.key]}
                    onChange={(e) =>
                      setSections((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="admin-checkbox"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        </details>
      </div>

      {/* Printable Sheet */}
      <div
        className={`mx-auto w-full rounded-xl border border-[#dce4e2] bg-white shadow-sm print:m-0 print:max-w-none print:rounded-none print:border-0 print:shadow-none ${
          pageSize === "A5" ? "max-w-[595px]" : "max-w-[820px]"
        } ${marginPad}`}
        style={{
          fontFamily:
            'var(--font-sans), "Noto Sans Gujarati", "Noto Sans Devanagari", system-ui, sans-serif',
        }}
      >
        {/* Clinic Letterhead */}
        {!prePrinted ? (
          <header
            className="mb-5 border-b-2 pb-3.5"
            style={{ borderColor: accentColor }}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2
                  className="text-[22px] font-bold tracking-tight"
                  style={{ color: accentColor }}
                >
                  {state.doctor.clinicName}
                </h2>
                <p className="text-[12px] text-[#4b5563]">
                  {state.doctor.specialization}
                </p>
                <p className="mt-1 text-[11px] text-[#6b7280]">
                  {state.doctor.city} · {state.doctor.phone}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[14px] font-semibold text-[#111827]">
                  {state.doctor.name}
                </p>
                <p className="text-[11.5px] text-[#4b5563]">
                  {state.doctor.degree}
                </p>
                {state.doctor.registrationNo && (
                  <p className="text-[11px] text-[#6b7280]">
                    Reg: {state.doctor.registrationNo}
                  </p>
                )}
              </div>
            </div>
          </header>
        ) : (
          <div className="mb-6 h-20" aria-hidden="true" />
        )}

        {/* Document Title */}
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2"
          style={{ backgroundColor: softBg, borderColor: borderCol }}
        >
          <p
            className="text-[12.5px] font-bold uppercase tracking-wider"
            style={{ color: accentColor }}
          >
            {DOC_TYPES.find((d) => d.value === docType)?.label}
          </p>
          <p className="font-mono text-[11.5px] font-semibold text-[#374151]">
            {activeCase.caseNumber} · Visit #{activeVisit.visitNumber} ·{" "}
            {formatDate(activeVisit.date)}
          </p>
        </div>

        {/* Patient Details */}
        {sections.patientDetails && (
          <section className="mb-4 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-lg border border-[#e5e7eb] px-3.5 py-2.5 text-[12px] sm:grid-cols-3">
            <div>
              <span className="text-[#6b7280]">Patient:</span>{" "}
              <strong className="text-[#111827]">
                {isBlankTemplate ? "____________________" : patient?.name ?? activeCase.patientName}
              </strong>
            </div>
            <div>
              <span className="text-[#6b7280]">Patient ID:</span>{" "}
              <strong className="font-mono text-[#111827]">
                {isBlankTemplate ? "____________" : activeCase.patientId}
              </strong>
            </div>
            <div>
              <span className="text-[#6b7280]">Age / Gender:</span>{" "}
              <strong className="text-[#111827]">
                {isBlankTemplate
                  ? "____ / ____"
                  : patient
                    ? `${patient.age}y / ${patient.gender}`
                    : "—"}
              </strong>
            </div>
            <div>
              <span className="text-[#6b7280]">Phone:</span>{" "}
              <span className="text-[#111827]">
                {isBlankTemplate ? "______________" : patient?.phone ?? "—"}
              </span>
            </div>
            <div>
              <span className="text-[#6b7280]">Visit Time:</span>{" "}
              <span className="text-[#111827]">
                {isBlankTemplate ? "________" : formatTime(activeVisit.time)}
              </span>
            </div>
            <div>
              <span className="text-[#6b7280]">Category:</span>{" "}
              <span className="text-[#111827]">{activeCase.category}</span>
            </div>
          </section>
        )}

        {/* Blank Form Mode */}
        {isBlankTemplate ? (
          <div className="space-y-4 text-[12px]">
            {[
              "Chief Complaints & Duration",
              "History of Present Illness",
              "Vital Signs (BP / Pulse / Temp / SpO2 / Wt)",
              "Past Medical & Family History",
              "Physical & Systemic Examination",
              ...(docType === "blank-homeopathy"
                ? [
                    "Homeopathy: Physical Generals (Appetite, Thirst, Sleep, Thermal, Desires/Aversions)",
                    "Homeopathy: Mental & Emotional Observations",
                    "Modalities (Aggravation < / Amelioration >)",
                  ]
                : []),
              "Clinical Assessment & Plan",
              "Patient Advice & Next Follow-up",
            ].map((heading) => (
              <div key={heading} className="rounded-lg border border-[#d1d5db] p-3">
                <p
                  className="mb-2 text-[11.5px] font-bold uppercase tracking-wider"
                  style={{ color: accentColor }}
                >
                  {heading}
                </p>
                <div className="space-y-4 pt-1">
                  <div className="border-b border-dashed border-[#d1d5db]" />
                  <div className="border-b border-dashed border-[#d1d5db]" />
                  <div className="border-b border-dashed border-[#d1d5db]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3.5 text-[12px] text-[#111827]">
            {sections.complaints && (
              <PrintBlock title="Chief Complaints" accentColor={accentColor}>
                <p>{getVisitPrimaryComplaintText(activeVisit)}</p>
              </PrintBlock>
            )}

            {sections.hpi && activeVisit.historyPresentIllness.description && (
              <PrintBlock title="History of Present Illness" accentColor={accentColor}>
                <p className="whitespace-pre-wrap">
                  {activeVisit.historyPresentIllness.description}
                </p>
              </PrintBlock>
            )}

            {sections.vitals && (
              <PrintBlock title="Vital Signs" accentColor={accentColor}>
                <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11.5px]">
                  {activeVisit.vitals.bpSystolic && activeVisit.vitals.bpDiastolic && (
                    <span>
                      BP: {activeVisit.vitals.bpSystolic}/{activeVisit.vitals.bpDiastolic} mmHg
                    </span>
                  )}
                  {activeVisit.vitals.pulse && <span>Pulse: {activeVisit.vitals.pulse} bpm</span>}
                  {activeVisit.vitals.temperature && (
                    <span>
                      Temp: {activeVisit.vitals.temperature}°{activeVisit.vitals.temperatureUnit}
                    </span>
                  )}
                  {activeVisit.vitals.spo2 && <span>SpO2: {activeVisit.vitals.spo2}%</span>}
                  {activeVisit.vitals.weightKg && <span>Weight: {activeVisit.vitals.weightKg} kg</span>}
                  {activeVisit.vitals.heightCm && <span>Height: {activeVisit.vitals.heightCm} cm</span>}
                  {activeVisit.vitals.bmi && <span>BMI: {activeVisit.vitals.bmi}</span>}
                  {activeVisit.vitals.bloodSugar && (
                    <span>
                      Sugar: {activeVisit.vitals.bloodSugar} mg/dL{" "}
                      {activeVisit.vitals.bloodSugarType ? `(${activeVisit.vitals.bloodSugarType})` : ""}
                    </span>
                  )}
                </div>
              </PrintBlock>
            )}

            {sections.medicalHistory &&
              (activeVisit.pastMedicalHistory.conditions.some((c) => c.state !== "Not recorded") ||
                activeVisit.pastMedicalHistory.previousIllnesses ||
                activeVisit.pastMedicalHistory.allergies) && (
                <PrintBlock title="Past Medical History" accentColor={accentColor}>
                  <p>
                    {activeVisit.pastMedicalHistory.conditions
                      .filter((c) => c.state !== "Not recorded")
                      .map((c) => `${c.name}: ${c.state}`)
                      .join(" · ")}
                  </p>
                  {activeVisit.pastMedicalHistory.allergies && (
                    <p className="mt-1">
                      <strong>Allergies:</strong> {activeVisit.pastMedicalHistory.allergies}
                    </p>
                  )}
                </PrintBlock>
              )}

            {sections.familyHistory && activeVisit.familyHistory.length > 0 && (
              <PrintBlock title="Family History" accentColor={accentColor}>
                <ul className="list-disc pl-4">
                  {activeVisit.familyHistory.map((fh) => (
                    <li key={fh.id}>
                      <strong>{fh.relation}:</strong> {fh.condition}
                      {fh.notes ? ` (${fh.notes})` : ""}
                    </li>
                  ))}
                </ul>
              </PrintBlock>
            )}

            {sections.personalHistory &&
              Object.values(activeVisit.personalHistory).some((v) => Boolean(v?.trim())) && (
                <PrintBlock title="Personal History" accentColor={accentColor}>
                  <p>
                    {activeVisit.personalHistory.diet ? `Diet: ${activeVisit.personalHistory.diet} · ` : ""}
                    {activeVisit.personalHistory.sleepPattern
                      ? `Sleep: ${activeVisit.personalHistory.sleepPattern} · `
                      : ""}
                    {activeVisit.personalHistory.occupation
                      ? `Occupation: ${activeVisit.personalHistory.occupation}`
                      : ""}
                  </p>
                </PrintBlock>
              )}

            {sections.examination && (
              <PrintBlock title="Physical & Systemic Examination" accentColor={accentColor}>
                {activeVisit.physicalExamination.generalAppearance && (
                  <p>
                    <strong>General:</strong> {activeVisit.physicalExamination.generalAppearance}
                  </p>
                )}
                <p className="mt-1">
                  {SYSTEMIC_EXAM_META.filter(
                    (s) =>
                      activeVisit.systemicExamination[s.key].state !== "Not examined" ||
                      activeVisit.systemicExamination[s.key].findings,
                  )
                    .map(
                      (s) =>
                        `${s.label}: ${activeVisit.systemicExamination[s.key].state}${
                          activeVisit.systemicExamination[s.key].findings
                            ? ` (${activeVisit.systemicExamination[s.key].findings})`
                            : ""
                        }`,
                    )
                    .join(" | ") || "No specific findings recorded."}
                </p>
              </PrintBlock>
            )}

            {sections.homeopathyGenerals && (
              <PrintBlock title="Homeopathy: Physical Generals" accentColor={accentColor}>
                <p>
                  Appetite: {activeVisit.homeopathy.physicalGenerals.appetite?.status || "—"} · Thirst:{" "}
                  {activeVisit.homeopathy.physicalGenerals.thirst?.pattern || "—"} · Thermal:{" "}
                  {activeVisit.homeopathy.physicalGenerals.thermalPreference?.weatherPreference || "—"} ·
                  Sleep: {activeVisit.homeopathy.physicalGenerals.sleep?.quality || "—"}
                </p>
              </PrintBlock>
            )}

            {showMentalHistory &&
              Object.values(activeVisit.homeopathy.mentalEmotional).some(
                (v) => typeof v === "string" && v.trim(),
              ) && (
                <PrintBlock title="Homeopathy: Mental & Emotional History" accentColor={accentColor}>
                  <p>
                    {activeVisit.homeopathy.mentalEmotional.temperament
                      ? `Temperament: ${activeVisit.homeopathy.mentalEmotional.temperament}. `
                      : ""}
                    {activeVisit.homeopathy.mentalEmotional.stressHistory
                      ? `Stress: ${activeVisit.homeopathy.mentalEmotional.stressHistory}. `
                      : ""}
                    {activeVisit.homeopathy.mentalEmotional.anxietyObservations
                      ? `Observations: ${activeVisit.homeopathy.mentalEmotional.anxietyObservations}.`
                      : ""}
                  </p>
                </PrintBlock>
              )}

            {sections.homeopathyModalities &&
              activeVisit.homeopathy.modalities.length > 0 && (
                <PrintBlock title="Homeopathy: Modalities" accentColor={accentColor}>
                  <ul className="list-disc pl-4">
                    {activeVisit.homeopathy.modalities.map((m) => (
                      <li key={m.id}>
                        <strong>{m.type}:</strong> {[...m.tags, m.notes].filter(Boolean).join(", ")}
                      </li>
                    ))}
                  </ul>
                </PrintBlock>
              )}

            {sections.homeopathyAdditional &&
              Object.values(activeVisit.homeopathy.additionalDocs).some((v) => Boolean(v?.trim())) && (
                <PrintBlock title="Homeopathy: Additional Notes" accentColor={accentColor}>
                  <p className="whitespace-pre-wrap">
                    {[
                      activeVisit.homeopathy.additionalDocs.constitutionalObservations,
                      activeVisit.homeopathy.additionalDocs.characteristicSymptoms,
                      activeVisit.homeopathy.additionalDocs.practitionerObservations,
                    ]
                      .filter(Boolean)
                      .join("\n")}
                  </p>
                </PrintBlock>
              )}

            {sections.investigations && activeVisit.investigations.length > 0 && (
              <PrintBlock title="Investigations" accentColor={accentColor}>
                <ul className="list-disc pl-4">
                  {activeVisit.investigations.map((inv) => (
                    <li key={inv.id}>
                      <strong>{inv.name}</strong> ({inv.category}) — {inv.status}
                      {inv.resultSummary ? `: ${inv.resultSummary}` : ""}
                    </li>
                  ))}
                </ul>
              </PrintBlock>
            )}

            {sections.clinicalAssessment && (
              <PrintBlock title="Clinical Assessment" accentColor={accentColor}>
                <p className="font-medium">
                  {activeVisit.clinicalAssessment.provisionalDiagnosis || "—"}
                </p>
                {activeVisit.clinicalAssessment.summary && (
                  <p className="mt-1 whitespace-pre-wrap">
                    {activeVisit.clinicalAssessment.summary}
                  </p>
                )}
              </PrintBlock>
            )}

            {sections.treatmentPlan &&
              (activeVisit.treatmentPlan.approach || activeVisit.treatmentPlan.planNotes) && (
                <PrintBlock title="Treatment Plan" accentColor={accentColor}>
                  <p className="whitespace-pre-wrap">
                    {[activeVisit.treatmentPlan.approach, activeVisit.treatmentPlan.planNotes]
                      .filter(Boolean)
                      .join("\n")}
                  </p>
                </PrintBlock>
              )}

            {sections.advice &&
              activeVisit.advice.includeInPrint &&
              (activeVisit.advice.dietAdvice ||
                activeVisit.advice.lifestyleAdvice ||
                activeVisit.advice.generalInstructions) && (
                <PrintBlock
                  title={`Patient Advice (${activeVisit.advice.language})`}
                  accentColor={accentColor}
                >
                  {activeVisit.advice.dietAdvice && (
                    <p>
                      <strong>Diet:</strong> {activeVisit.advice.dietAdvice}
                    </p>
                  )}
                  {activeVisit.advice.lifestyleAdvice && (
                    <p>
                      <strong>Lifestyle:</strong> {activeVisit.advice.lifestyleAdvice}
                    </p>
                  )}
                  {activeVisit.advice.generalInstructions && (
                    <p className="mt-1 whitespace-pre-wrap">
                      {activeVisit.advice.generalInstructions}
                    </p>
                  )}
                </PrintBlock>
              )}

            {sections.followUp && activeVisit.followUpPlan.date && (
              <PrintBlock title="Follow-up Schedule" accentColor={accentColor}>
                <p>
                  Next Follow-up: <strong>{formatDate(activeVisit.followUpPlan.date)}</strong>
                  {activeVisit.followUpPlan.time ? ` at ${formatTime(activeVisit.followUpPlan.time)}` : ""}
                  {activeVisit.followUpPlan.purpose ? ` — ${activeVisit.followUpPlan.purpose}` : ""}
                </p>
              </PrintBlock>
            )}

            {showInternalNotes && activeVisit.internalNotes.text && (
              <section className="rounded-lg border border-amber-300 bg-amber-50 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  Internal Doctor Notes (Confidential — Not for Patient Distribution)
                </p>
                <p className="mt-1 whitespace-pre-wrap text-amber-950">
                  {activeVisit.internalNotes.text}
                </p>
              </section>
            )}
          </div>
        )}

        {/* Signature Footer */}
        {sections.signatureSpace && (
          <footer className="mt-10 flex items-end justify-between border-t border-[#e5e7eb] pt-6 text-[11px] text-[#6b7280]">
            <div>
              <p>Generated from {state.doctor.clinicName} Digital Case Paper System</p>
              <p>Case Ref: {activeCase.caseNumber} · Visit #{activeVisit.visitNumber}</p>
            </div>
            <div className="min-w-[190px] text-center">
              <div className="mb-1 h-10 border-b border-[#9ca3af]" />
              <p className="font-semibold text-[#111827]">{state.doctor.name}</p>
              <p>{state.doctor.degree}</p>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}

function PrintBlock({
  title,
  accentColor,
  children,
}: {
  title: string;
  accentColor: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-[#eef1f3] pb-2.5 last:border-b-0">
      <h3
        className="mb-1 text-[11px] font-bold uppercase tracking-wider"
        style={{ color: accentColor }}
      >
        {title}
      </h3>
      <div className="leading-relaxed text-[#1f2937]">{children}</div>
    </section>
  );
}
