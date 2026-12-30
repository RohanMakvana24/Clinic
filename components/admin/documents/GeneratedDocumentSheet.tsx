"use client";

import "../print/clinical-print.css";
import {
  buildOpaqueDocumentRef,
  createDefaultLetterhead,
  DEMO_CERTIFICATE_WATERMARK,
  DOC_LABELS,
  FONT_FAMILY_STACKS,
  getDocumentTypeDef,
  getExtendedPaperMm,
  sanitizeDocumentHtml,
  stripHtmlToPlainText,
  TYPOGRAPHY_PRESETS,
} from "@/lib/admin-documents";
import type {
  CustomPrintTemplate,
  DocumentPatientSnapshot,
  DocumentSnapshot,
  GeneratedDocument,
  LetterheadConfiguration,
  TypographyConfig,
} from "@/lib/admin-documents-types";
import type { ClinicalCase, ConsultationVisit } from "@/lib/admin-case-types";
import type { DigitalPrescription } from "@/lib/admin-rx-types";
import type { Patient, VitalRecord } from "@/lib/admin-types";
import { Barcode128, QrCodeImage } from "@/components/admin/print/BarcodeSvg";
import { useClinicLogoUrl } from "./useClinicLogoUrl";

export type GeneratedDocumentSheetProps = {
  document: GeneratedDocument;
  snapshotOverride?: DocumentSnapshot;
  patient?: Patient | null;
  relatedCase?: ClinicalCase | null;
  relatedVisit?: ConsultationVisit | null;
  relatedPrescription?: DigitalPrescription | null;
  latestVital?: VitalRecord | null;
  templateOverride?: CustomPrintTemplate | null;
  letterheadOverride?: LetterheadConfiguration | null;
  typographyOverride?: TypographyConfig | null;
  colorModeOverride?: "color" | "monochrome";
  showPrePrintedGuides?: boolean;
  prePrintedOverride?: {
    enabled: boolean;
    headerMm: number;
    footerMm: number;
    offsetTopMm: number;
    offsetBottomMm: number;
    offsetLeftMm: number;
    offsetRightMm: number;
    showReferenceNote?: boolean;
  } | null;
  scale?: number;
  pageLabelText?: string;
  className?: string;
};

function formatDateDisplay(iso?: string): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function GeneratedDocumentSheet({
  document: doc,
  snapshotOverride,
  patient,
  relatedCase,
  relatedVisit,
  relatedPrescription,
  latestVital,
  templateOverride,
  letterheadOverride,
  typographyOverride,
  colorModeOverride,
  showPrePrintedGuides = false,
  prePrintedOverride,
  scale = 1,
  pageLabelText,
  className = "",
}: GeneratedDocumentSheetProps) {
  const snap = snapshotOverride ?? doc.currentSnapshot;
  const effectiveType = snap?.type ?? doc.type;
  const def = getDocumentTypeDef(effectiveType);
  const language = snap?.language ?? doc.language;
  const labels = DOC_LABELS[language];

  const letterhead: LetterheadConfiguration =
    letterheadOverride ??
    templateOverride?.letterhead ??
    snap?.letterhead ??
    doc.letterheadSnapshot ??
    createDefaultLetterhead({
      doctorName: snap?.doctorName ?? doc.doctorName,
      qualification: snap?.doctorDegree ?? doc.doctorDegree,
    });

  const typography: TypographyConfig =
    typographyOverride ??
    templateOverride?.typography ??
    snap?.typography ??
    doc.typographySnapshot ?? { ...TYPOGRAPHY_PRESETS.standard };

  const colorMode = colorModeOverride ?? typography.colorMode ?? "color";
  const isMono = colorMode === "monochrome";
  const accent = isMono ? "#111827" : letterhead.accentColor || "#047857";
  const borderColor = isMono ? "#374151" : accent;

  const paperSize = templateOverride?.paperSize ?? snap?.paperSize ?? doc.paperSize;
  const orientation = templateOverride?.orientation ?? snap?.orientation ?? doc.orientation;
  const margins = templateOverride?.margins ?? snap?.margins ?? doc.margins;
  const dims = getExtendedPaperMm(
    paperSize,
    orientation,
    templateOverride?.customWidthMm,
    templateOverride?.customHeightMm,
  );

  const isPrePrinted = Boolean(
    prePrintedOverride?.enabled || letterhead.layoutMode === "pre_printed",
  );
  const reservedHeaderMm = prePrintedOverride?.enabled
    ? prePrintedOverride.headerMm
    : isPrePrinted
      ? letterhead.prePrintedHeaderMm
      : 0;
  const reservedFooterMm = prePrintedOverride?.enabled
    ? prePrintedOverride.footerMm
    : isPrePrinted
      ? letterhead.prePrintedFooterMm
      : 0;
  const offsetTopMm = prePrintedOverride?.enabled
    ? prePrintedOverride.offsetTopMm
    : letterhead.offsetTopMm;
  const offsetBottomMm = prePrintedOverride?.enabled
    ? prePrintedOverride.offsetBottomMm
    : letterhead.offsetBottomMm;
  const offsetLeftMm = prePrintedOverride?.enabled
    ? prePrintedOverride.offsetLeftMm
    : letterhead.offsetLeftMm;
  const offsetRightMm = prePrintedOverride?.enabled
    ? prePrintedOverride.offsetRightMm
    : letterhead.offsetRightMm;

  const docNumber = snap?.documentNumber ?? doc.documentNumber;
  const title = snap?.title ?? doc.title;
  const issueDate = snap?.issueDate ?? doc.issueDate;
  const issueTime = snap?.issueTime ?? doc.issueTime;
  const fields = snap?.fields ?? doc.fields;

  const patientSnap: DocumentPatientSnapshot = snap?.patient ?? {
    patientId: patient?.id ?? doc.patientId,
    fullName: patient?.name ?? doc.patientName,
    age: patient?.age ?? 0,
    gender: patient?.gender ?? "",
    bloodGroup: patient?.bloodGroup,
    phone: patient?.phone,
    city: patient?.city,
  };

  const requiresDemoWatermark = Boolean(
    snap?.isDemoWatermarkRequired ?? doc.isDemoWatermarkRequired ?? def.isCertificate,
  );
  const isCancelled = doc.status === "Cancelled";
  const isDraft = doc.status === "Draft" || doc.status === "In Review";
  const logoUrl = useClinicLogoUrl(
    letterhead.logoBlobKey,
    letterhead.showLogo && letterhead.useCustomLogo && Boolean(letterhead.logoBlobKey),
  );
  const opaqueRef = buildOpaqueDocumentRef(docNumber);

  const visibleSections = new Map<string, boolean>();
  if (templateOverride?.sections) {
    for (const s of templateOverride.sections) {
      visibleSections.set(s.id, s.visible);
    }
  }
  const showSection = (id: string) => visibleSections.get(id) ?? true;

  const borderCss =
    letterhead.borderStyle === "double"
      ? `3px double ${borderColor}`
      : letterhead.borderStyle === "solid"
        ? `1.5px solid ${borderColor}`
        : letterhead.borderStyle === "subtle"
          ? `1px solid ${isMono ? "#9ca3af" : "#cbd5e1"}`
          : "none";

  const fontStack = FONT_FAMILY_STACKS[typography.fontFamily];
  const isSummaryType =
    effectiveType === "treatment_summary" || effectiveType === "consultation_summary";
  const summaryCfg = fields.summarySections ?? {
    patientInfo: true,
    chiefComplaint: true,
    medicalHistory: true,
    allergies: true,
    vitals: true,
    diagnosis: true,
    finalizedPrescriptions: true,
    investigations: true,
    followUpPlan: true,
    advice: true,
    internalNotes: false,
  };

  const renderLogo = () => {
    if (!letterhead.showLogo || isPrePrinted) return null;
    if (logoUrl) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={letterhead.clinicName}
          style={{
            width: `${letterhead.logoSizePx}px`,
            height: `${letterhead.logoSizePx}px`,
            objectFit: "contain",
            filter: isMono ? "grayscale(100%)" : undefined,
          }}
        />
      );
    }
    return (
      <div
        className="flex shrink-0 items-center justify-center rounded-lg border font-bold"
        style={{
          width: `${letterhead.logoSizePx}px`,
          height: `${letterhead.logoSizePx}px`,
          borderColor: accent,
          color: accent,
          backgroundColor: isMono ? "#f3f4f6" : "#ecfdf5",
          fontSize: `${Math.max(12, Math.round(letterhead.logoSizePx * 0.36))}px`,
        }}
      >
        AC
      </div>
    );
  };

  const renderLetterhead = () => {
    if (isPrePrinted) {
      return (
        <div
          className="relative w-full"
          style={{ height: `${Math.max(10, reservedHeaderMm)}mm` }}
        >
          {showPrePrintedGuides && (
            <div className="phase9-no-print flex h-full w-full items-center justify-center rounded border border-dashed border-amber-500/70 bg-amber-50/40 text-[10px] font-medium text-amber-800">
              Reserved Pre-Printed Header Space ({reservedHeaderMm} mm)
            </div>
          )}
          {prePrintedOverride?.showReferenceNote && (
            <div className="absolute right-0 bottom-1 text-[8px] text-slate-400">
              Ref: {docNumber}
            </div>
          )}
        </div>
      );
    }

    const clinicTitle = language === "gu" && letterhead.clinicNameGu ? letterhead.clinicNameGu : letterhead.clinicName;

    if (letterhead.layoutMode === "minimal_text") {
      return (
        <header className="pb-2" style={{ borderBottom: borderCss }}>
          <div className="flex items-baseline justify-between gap-4">
            <h1
              className="font-bold tracking-tight"
              style={{ color: accent, fontSize: `${typography.headingSizePt + 2}pt` }}
            >
              {clinicTitle}
            </h1>
            <p className="font-semibold text-slate-800" style={{ fontSize: `${typography.bodySizePt}pt` }}>
              {letterhead.doctorName}
              {letterhead.qualification ? ` · ${letterhead.qualification}` : ""}
            </p>
          </div>
          <p className="mt-0.5 text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
            {letterhead.address} · {letterhead.phone}
            {letterhead.registrationLabel ? ` · ${letterhead.registrationLabel}` : ""}
          </p>
        </header>
      );
    }

    if (letterhead.layoutMode === "centered") {
      return (
        <header className="flex flex-col items-center pb-3 text-center" style={{ borderBottom: borderCss }}>
          {renderLogo()}
          <h1
            className="mt-1.5 font-bold tracking-tight"
            style={{ color: accent, fontSize: `${typography.headingSizePt + 4}pt` }}
          >
            {clinicTitle}
          </h1>
          {letterhead.tagline && (
            <p className="text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
              {letterhead.tagline}
            </p>
          )}
          <p className="mt-1 font-semibold text-slate-900" style={{ fontSize: `${typography.bodySizePt}pt` }}>
            {letterhead.doctorName}
            {letterhead.qualification ? ` — ${letterhead.qualification}` : ""}
          </p>
          <p className="mt-0.5 text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
            {letterhead.address} · {letterhead.phone}
            {letterhead.email ? ` · ${letterhead.email}` : ""}
          </p>
          {letterhead.timingsLine && (
            <p className="text-slate-500" style={{ fontSize: `${typography.labelSizePt - 0.5}pt` }}>
              {letterhead.timingsLine}
            </p>
          )}
        </header>
      );
    }

    if (letterhead.layoutMode === "full_width") {
      return (
        <header
          className="-mx-2 mb-1 rounded-t px-4 py-3"
          style={{
            backgroundColor: isMono ? "#f3f4f6" : accent,
            color: isMono ? "#111827" : "#ffffff",
            borderBottom: borderCss,
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {renderLogo()}
              <div>
                <h1 className="font-bold tracking-tight" style={{ fontSize: `${typography.headingSizePt + 3}pt` }}>
                  {clinicTitle}
                </h1>
                {letterhead.tagline && (
                  <p className="opacity-90" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                    {letterhead.tagline}
                  </p>
                )}
              </div>
            </div>
            <div className="text-right">
              <p className="font-semibold" style={{ fontSize: `${typography.bodySizePt}pt` }}>
                {letterhead.doctorName}
              </p>
              <p className="opacity-90" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                {letterhead.qualification}
              </p>
              <p className="opacity-85" style={{ fontSize: `${typography.labelSizePt - 0.5}pt` }}>
                {letterhead.phone}
              </p>
            </div>
          </div>
        </header>
      );
    }

    const isDoctorLeft = letterhead.layoutMode === "doctor_left";
    return (
      <header className="pb-3" style={{ borderBottom: borderCss }}>
        <div
          className={`flex items-start justify-between gap-4 ${
            isDoctorLeft ? "flex-row-reverse" : "flex-row"
          }`}
        >
          <div className="flex items-center gap-3">
            {!isDoctorLeft && renderLogo()}
            <div className={isDoctorLeft ? "text-right" : "text-left"}>
              <h1
                className="font-bold tracking-tight"
                style={{ color: accent, fontSize: `${typography.headingSizePt + 3}pt` }}
              >
                {clinicTitle}
              </h1>
              {letterhead.tagline && (
                <p className="text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                  {letterhead.tagline}
                </p>
              )}
              <p className="mt-0.5 text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                {letterhead.address}
              </p>
            </div>
            {isDoctorLeft && renderLogo()}
          </div>
          <div className={isDoctorLeft ? "text-left" : "text-right"}>
            <p className="font-bold text-slate-900" style={{ fontSize: `${typography.bodySizePt + 0.5}pt` }}>
              {letterhead.doctorName}
            </p>
            <p className="font-medium text-slate-700" style={{ fontSize: `${typography.labelSizePt}pt` }}>
              {letterhead.qualification}
            </p>
            {letterhead.registrationLabel && (
              <p className="text-slate-500" style={{ fontSize: `${typography.labelSizePt - 0.5}pt` }}>
                {letterhead.registrationLabel}
              </p>
            )}
            <p className="mt-0.5 text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
              {letterhead.phone}
            </p>
          </div>
        </div>
      </header>
    );
  };

  const renderInvestigationTable = () => {
    const items = fields.investigationItems ?? [];
    if (items.length === 0) return null;
    return (
      <section style={{ marginTop: `${typography.sectionSpacingPt}pt` }}>
        <h3
          className="mb-1.5 font-bold uppercase tracking-wide"
          style={{ color: accent, fontSize: `${typography.labelSizePt + 0.5}pt` }}
        >
          {labels.investigationsTitle}
        </h3>
        <table className="clinic-print-table w-full border-collapse border border-slate-300 text-left">
          <thead>
            <tr style={{ backgroundColor: isMono ? "#f3f4f6" : "#ecfdf5" }}>
              <th className="border border-slate-300 px-2 py-1 font-semibold">#</th>
              <th className="border border-slate-300 px-2 py-1 font-semibold">Investigation</th>
              <th className="border border-slate-300 px-2 py-1 font-semibold">Category</th>
              <th className="border border-slate-300 px-2 py-1 font-semibold">Priority</th>
              <th className="border border-slate-300 px-2 py-1 font-semibold">Preparation / Notes</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id}>
                <td
                  className="border border-slate-300 px-2"
                  style={{ paddingTop: `${typography.tableRowPaddingPx}px`, paddingBottom: `${typography.tableRowPaddingPx}px` }}
                >
                  {idx + 1}
                </td>
                <td
                  className="border border-slate-300 px-2 font-medium text-slate-900"
                  style={{ paddingTop: `${typography.tableRowPaddingPx}px`, paddingBottom: `${typography.tableRowPaddingPx}px` }}
                >
                  {item.name}
                  {item.fastingRequired && (
                    <span className="ml-1.5 text-[0.8em] font-semibold text-amber-700">
                      ({labels.fastingNote})
                    </span>
                  )}
                </td>
                <td
                  className="border border-slate-300 px-2 text-slate-700"
                  style={{ paddingTop: `${typography.tableRowPaddingPx}px`, paddingBottom: `${typography.tableRowPaddingPx}px` }}
                >
                  {item.category}
                </td>
                <td
                  className="border border-slate-300 px-2"
                  style={{ paddingTop: `${typography.tableRowPaddingPx}px`, paddingBottom: `${typography.tableRowPaddingPx}px` }}
                >
                  {item.priority}
                </td>
                <td
                  className="border border-slate-300 px-2 text-slate-600"
                  style={{ paddingTop: `${typography.tableRowPaddingPx}px`, paddingBottom: `${typography.tableRowPaddingPx}px` }}
                >
                  {item.instructions || item.notes || item.sampleType || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  };

  const renderClinicalSummary = () => {
    if (!isSummaryType) return null;
    const activeCase = relatedCase;
    const activeVisit = relatedVisit;
    const rx = relatedPrescription;
    return (
      <div className="space-y-2.5" style={{ marginTop: `${typography.sectionSpacingPt}pt` }}>
        {summaryCfg.chiefComplaint && activeCase?.primaryComplaint && (
          <section className="rounded border border-slate-200 p-2">
            <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
              Chief Complaint
            </h4>
            <p className="mt-0.5 text-slate-800">{activeCase.primaryComplaint}</p>
          </section>
        )}
        {summaryCfg.allergies && patient?.allergies && patient.allergies.trim() && (
          <section className="rounded border border-amber-300 bg-amber-50/60 p-2">
            <h4 className="font-bold uppercase tracking-wide text-amber-900" style={{ fontSize: `${typography.labelSizePt}pt` }}>
              Recorded Allergies
            </h4>
            <p className="mt-0.5 font-medium text-amber-950">{patient.allergies}</p>
          </section>
        )}
        {summaryCfg.medicalHistory && patient?.conditions && patient.conditions.length > 0 && (
          <section className="rounded border border-slate-200 p-2">
            <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
              Medical Conditions / History
            </h4>
            <p className="mt-0.5 text-slate-800">{patient.conditions.join(", ")}</p>
          </section>
        )}
        {summaryCfg.vitals && latestVital && (
          <section className="rounded border border-slate-200 p-2">
            <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
              Recorded Vitals ({formatDateDisplay(latestVital.date)})
            </h4>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-slate-800">
              {latestVital.bpSystolic && latestVital.bpDiastolic && (
                <span>BP: {latestVital.bpSystolic}/{latestVital.bpDiastolic} mmHg</span>
              )}
              {latestVital.pulse && <span>Pulse: {latestVital.pulse} bpm</span>}
              {latestVital.temperatureF && <span>Temp: {latestVital.temperatureF} °F</span>}
              {latestVital.weightKg && <span>Weight: {latestVital.weightKg} kg</span>}
              {latestVital.spo2 && <span>SpO₂: {latestVital.spo2}%</span>}
            </div>
          </section>
        )}
        {summaryCfg.diagnosis && (fields.diagnosisText || activeVisit?.clinicalAssessment?.provisionalDiagnosis) && (
          <section className="rounded border border-slate-200 p-2">
            <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
              {labels.diagnosis}
            </h4>
            <p className="mt-0.5 text-slate-800">
              {fields.diagnosisText || activeVisit?.clinicalAssessment?.provisionalDiagnosis}
            </p>
          </section>
        )}
        {summaryCfg.finalizedPrescriptions && rx && rx.status !== "Draft" && (
          <section className="rounded border border-slate-200 p-2">
            <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
              Finalized Prescription ({rx.prescriptionNumber})
            </h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-800">
              {rx.items.map((item) => (
                <li key={item.id}>
                  <span className="font-semibold">{item.medicineName}</span>
                  {item.strengthOrPotency ? ` ${item.strengthOrPotency}` : ""} — {item.dosageAmount} {item.dosageUnit} ({item.durationValue} {item.durationUnit})
                </li>
              ))}
            </ul>
          </section>
        )}
        {summaryCfg.followUpPlan && (fields.followUpDate || activeVisit?.followUpPlan?.date) && (
          <section className="rounded border border-slate-200 p-2">
            <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
              {labels.followUpDate}
            </h4>
            <p className="mt-0.5 text-slate-800">
              {formatDateDisplay(fields.followUpDate || activeVisit?.followUpPlan?.date)}
            </p>
          </section>
        )}
        {summaryCfg.internalNotes && doc.internalNotes && (
          <section className="rounded border border-rose-300 bg-rose-50/50 p-2">
            <h4 className="font-bold uppercase tracking-wide text-rose-800" style={{ fontSize: `${typography.labelSizePt}pt` }}>
              Internal Notes (Included Explicitly)
            </h4>
            <p className="mt-0.5 text-rose-950">{doc.internalNotes}</p>
          </section>
        )}
      </div>
    );
  };

  const sanitizedBodyHtml = fields.bodyHtml ? sanitizeDocumentHtml(fields.bodyHtml) : "";
  const plainBody = fields.bodyPlainText || (sanitizedBodyHtml ? stripHtmlToPlainText(sanitizedBodyHtml) : "");

  return (
    <div
      className={`clinic-document phase9-print-sheet relative mx-auto overflow-hidden bg-white text-slate-900 shadow-sm ring-1 ring-slate-200 print:shadow-none print:ring-0 ${className}`}
      style={{
        width: `${dims.widthMm}mm`,
        minHeight: `${dims.heightMm}mm`,
        fontFamily: fontStack,
        fontSize: `${typography.bodySizePt}pt`,
        lineHeight: typography.lineHeight,
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: "top center",
        filter: isMono ? "grayscale(100%)" : undefined,
        paddingTop: `${Math.max(4, margins.top + offsetTopMm)}mm`,
        paddingRight: `${Math.max(4, margins.right + offsetRightMm)}mm`,
        paddingBottom: `${Math.max(4, margins.bottom + offsetBottomMm)}mm`,
        paddingLeft: `${Math.max(4, margins.left + offsetLeftMm)}mm`,
        boxSizing: "border-box",
      }}
    >
      {/* Mandatory Unremovable Demo Certificate Watermark */}
      {requiresDemoWatermark && (
        <div
          aria-label="Demo certificate watermark"
          className="phase9-watermark pointer-events-none absolute inset-0 z-10 flex select-none items-center justify-center overflow-hidden"
        >
          <div
            className="-rotate-28 whitespace-nowrap border-y-2 border-red-600/35 px-6 py-2 text-center font-extrabold tracking-[0.18em] text-red-700/20"
            style={{ fontSize: `${Math.max(14, Math.min(24, dims.widthMm * 0.1))}pt` }}
          >
            {DEMO_CERTIFICATE_WATERMARK}
          </div>
        </div>
      )}

      {/* Status Watermarks */}
      {isCancelled && (
        <div className="phase9-watermark pointer-events-none absolute inset-0 z-10 flex select-none items-center justify-center">
          <div className="-rotate-25 rounded border-4 border-rose-700/40 px-8 py-2 text-5xl font-black tracking-[0.25em] text-rose-700/25">
            {labels.cancelledStamp}
          </div>
        </div>
      )}
      {!isCancelled && isDraft && letterhead.showDraftWatermark && (
        <div className="phase9-watermark pointer-events-none absolute inset-0 z-10 flex select-none items-center justify-center">
          <div className="-rotate-25 text-5xl font-black tracking-[0.25em] text-slate-500/15">
            {labels.draftStamp}
          </div>
        </div>
      )}

      <div className="relative z-20 flex min-h-full flex-col justify-between">
        <div>
          {/* Header / Letterhead */}
          {showSection("letterhead") && renderLetterhead()}

          {/* Unremovable visible demo strip on certificates */}
          {requiresDemoWatermark && (
            <div className="mt-2 rounded border border-red-300 bg-red-50 px-2.5 py-1 text-center text-[8pt] font-bold tracking-wider text-red-800">
              {DEMO_CERTIFICATE_WATERMARK}
            </div>
          )}

          {/* Document Title & Metadata */}
          {showSection("doc_meta") && (
            <div className="mt-3 flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2">
              <div>
                <h2
                  className="font-bold uppercase tracking-wide"
                  style={{ color: accent, fontSize: `${typography.headingSizePt}pt` }}
                >
                  {title || (def.isCertificate ? labels.medicalCertificate : def.title)}
                </h2>
                <p className="text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                  {labels.refNumber}: <span className="font-mono font-semibold text-slate-900">{docNumber}</span>
                  {doc.version > 1 ? ` · v${doc.version}` : ""}
                </p>
              </div>
              <div className="text-right text-slate-700" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                <p>
                  {labels.date}: <span className="font-semibold text-slate-900">{formatDateDisplay(issueDate)}</span>
                  {issueTime ? ` · ${issueTime}` : ""}
                </p>
                {doc.status === "Cancelled" && doc.cancelReason && (
                  <p className="font-semibold text-rose-700">Cancelled: {doc.cancelReason}</p>
                )}
              </div>
            </div>
          )}

          {/* Patient Details Band */}
          {showSection("patient_info") && (
            <div
              className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 rounded border border-slate-200 px-3 py-2 sm:grid-cols-3"
              style={{
                backgroundColor: isMono ? "#f9fafb" : "#f8fafc",
                fontSize: `${typography.labelSizePt + 0.5}pt`,
              }}
            >
              <div>
                <span className="text-slate-500">{labels.patientName}: </span>
                <span className="font-semibold text-slate-900">{patientSnap.fullName}</span>
              </div>
              <div>
                <span className="text-slate-500">{labels.patientId}: </span>
                <span className="font-mono font-semibold text-slate-900">{patientSnap.patientId}</span>
              </div>
              <div>
                <span className="text-slate-500">{labels.ageGender}: </span>
                <span className="font-semibold text-slate-900">
                  {patientSnap.age} yrs / {patientSnap.gender || "—"}
                </span>
              </div>
              {patientSnap.bloodGroup && (
                <div>
                  <span className="text-slate-500">Blood Group: </span>
                  <span className="font-medium text-slate-900">{patientSnap.bloodGroup}</span>
                </div>
              )}
              {patientSnap.city && (
                <div>
                  <span className="text-slate-500">City: </span>
                  <span className="font-medium text-slate-900">{patientSnap.city}</span>
                </div>
              )}
              {fields.addressedTo && (
                <div className="col-span-full">
                  <span className="text-slate-500">{labels.addressedTo}: </span>
                  <span className="font-medium text-slate-900">{fields.addressedTo}</span>
                </div>
              )}
            </div>
          )}

          {/* Referral Recipient Box */}
          {(fields.recipientName || fields.recipientFacility) && (
            <div className="mt-2.5 rounded border border-slate-200 px-3 py-2">
              <p className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                {labels.referredTo}
              </p>
              <p className="font-semibold text-slate-900">{fields.recipientName}</p>
              {(fields.recipientSpecialty || fields.recipientFacility) && (
                <p className="text-slate-700">
                  {[fields.recipientSpecialty, fields.recipientFacility].filter(Boolean).join(" · ")}
                </p>
              )}
              {fields.recipientAddress && (
                <p className="text-slate-600" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                  {fields.recipientAddress}
                </p>
              )}
              {fields.referralUrgency && (
                <p className="mt-0.5 font-semibold text-slate-800" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                  Urgency: {fields.referralUrgency}
                </p>
              )}
            </div>
          )}

          {/* Subject & Purpose */}
          {(fields.subject || fields.purpose) && (
            <div className="mt-2.5 space-y-1">
              {fields.subject && (
                <p>
                  <span className="font-bold text-slate-800">{labels.subject}: </span>
                  <span className="text-slate-900">{fields.subject}</span>
                </p>
              )}
              {fields.purpose && (
                <p>
                  <span className="font-bold text-slate-800">{labels.purpose}: </span>
                  <span className="text-slate-900">{fields.purpose}</span>
                </p>
              )}
            </div>
          )}

          {/* Core Body / Statements */}
          {showSection("body") && (
            <div
              className="space-y-2.5"
              style={{ marginTop: `${typography.sectionSpacingPt}pt` }}
            >
              {/* Fitness assessment */}
              {fields.fitnessConclusion && (
                <div className="rounded border-l-4 px-3 py-2" style={{ borderColor: accent, backgroundColor: isMono ? "#f3f4f6" : "#ecfdf5" }}>
                  <p className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.fitnessStatus}
                  </p>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {fields.fitnessConclusion === "Custom" && fields.fitnessCustomText
                      ? fields.fitnessCustomText
                      : fields.fitnessConclusion}
                  </p>
                  {fields.fitnessRestrictions && (
                    <p className="mt-0.5 text-slate-700">
                      <span className="font-semibold">{labels.restrictions}: </span>
                      {fields.fitnessRestrictions}
                    </p>
                  )}
                </div>
              )}

              {/* Leave Period */}
              {fields.leaveStartDate && fields.leaveEndDate && (
                <div className="grid grid-cols-3 gap-2 rounded border border-slate-200 px-3 py-2">
                  <div>
                    <p className="text-slate-500" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                      {labels.leavePeriod}
                    </p>
                    <p className="font-semibold text-slate-900">
                      {formatDateDisplay(fields.leaveStartDate)} – {formatDateDisplay(fields.leaveEndDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                      {labels.totalDays}
                    </p>
                    <p className="font-bold text-slate-900">
                      {fields.leaveDaysCount ?? "—"} {labels.daysWord}
                    </p>
                  </div>
                  {fields.returnDate && (
                    <div>
                      <p className="text-slate-500" style={{ fontSize: `${typography.labelSizePt}pt` }}>
                        {labels.returnDate}
                      </p>
                      <p className="font-semibold text-slate-900">
                        {formatDateDisplay(fields.returnDate)}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Visit / Institution metadata */}
              {(fields.visitDate || fields.institutionName || fields.examDate) && (
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-slate-800" style={{ fontSize: `${typography.labelSizePt + 0.5}pt` }}>
                  {fields.examDate && (
                    <span>
                      <strong>Exam Date:</strong> {formatDateDisplay(fields.examDate)}
                    </span>
                  )}
                  {fields.visitDate && (
                    <span>
                      <strong>{labels.visitDate}:</strong> {formatDateDisplay(fields.visitDate)}
                    </span>
                  )}
                  {(fields.visitStartTime || fields.visitEndTime) && (
                    <span>
                      <strong>{labels.visitTiming}:</strong> {fields.visitStartTime || "—"} – {fields.visitEndTime || "—"}
                    </span>
                  )}
                  {fields.institutionName && (
                    <span>
                      <strong>Institution / Workplace:</strong> {fields.institutionName}
                      {fields.rollOrEmpId ? ` (ID: ${fields.rollOrEmpId})` : ""}
                    </span>
                  )}
                </div>
              )}

              {/* Doctor's clinical statement */}
              {fields.clinicalStatement && (
                <div style={{ marginTop: `${typography.paragraphSpacingPt}pt` }}>
                  <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.clinicalStatement}
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-slate-900">
                    {fields.clinicalStatement}
                  </p>
                </div>
              )}

              {/* Diagnosis */}
              {fields.diagnosisText && !isSummaryType && (
                <div style={{ marginTop: `${typography.paragraphSpacingPt}pt` }}>
                  <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.diagnosis}
                  </h4>
                  <p className="mt-0.5 text-slate-900">{fields.diagnosisText}</p>
                </div>
              )}

              {/* Referral Sections */}
              {fields.reasonForReferral && (
                <div>
                  <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.reasonForReferral}
                  </h4>
                  <p className="mt-0.5 whitespace-pre-wrap text-slate-900">{fields.reasonForReferral}</p>
                </div>
              )}
              {fields.relevantHistory && (
                <div>
                  <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.relevantHistory}
                  </h4>
                  <p className="mt-0.5 whitespace-pre-wrap text-slate-900">{fields.relevantHistory}</p>
                </div>
              )}
              {fields.currentTreatment && (
                <div>
                  <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.currentTreatment}
                  </h4>
                  <p className="mt-0.5 whitespace-pre-wrap text-slate-900">{fields.currentTreatment}</p>
                </div>
              )}
              {fields.specificQuestion && (
                <div>
                  <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.clinicalQuestion}
                  </h4>
                  <p className="mt-0.5 whitespace-pre-wrap text-slate-900">{fields.specificQuestion}</p>
                </div>
              )}

              {/* Rich/Plain Custom Body */}
              {sanitizedBodyHtml && !fields.plainTextFallback ? (
                <div
                  className="prose prose-sm max-w-none text-slate-900"
                  dangerouslySetInnerHTML={{ __html: sanitizedBodyHtml }}
                />
              ) : plainBody ? (
                <p className="whitespace-pre-wrap text-slate-900">{plainBody}</p>
              ) : null}

              {/* Clinical Indication & Investigations Table */}
              {fields.clinicalIndication && (
                <p className="text-slate-800">
                  <strong>Clinical Indication:</strong> {fields.clinicalIndication}
                </p>
              )}
              {renderInvestigationTable()}

              {/* Clinical / Treatment Summary */}
              {renderClinicalSummary()}

              {/* Remarks */}
              {fields.remarks && (
                <div style={{ marginTop: `${typography.paragraphSpacingPt}pt` }}>
                  <h4 className="font-bold uppercase tracking-wide" style={{ color: accent, fontSize: `${typography.labelSizePt}pt` }}>
                    {labels.remarks}
                  </h4>
                  <p className="mt-0.5 whitespace-pre-wrap text-slate-800">{fields.remarks}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Signature, Verification QR/Barcode & Footer */}
        <div className="mt-6 pt-3">
          {showSection("signature") && (
            <div className="flex items-end justify-between gap-6 border-t border-slate-200 pt-3">
              {/* Opaque Reference QR / Barcode */}
              <div className="flex items-center gap-3">
                {letterhead.showDocumentRefQr && (
                  <div className="flex flex-col items-center">
                    <QrCodeImage value={opaqueRef} sizePx={56} />
                    <span className="mt-0.5 font-mono text-[6.5pt] text-slate-500">
                      {opaqueRef}
                    </span>
                  </div>
                )}
                {letterhead.showDocumentBarcode && (
                  <div className="overflow-hidden">
                    <Barcode128 value={docNumber} height={28} width={1.1} fontSize={8} />
                  </div>
                )}
              </div>

              {/* Blank Authorized Signature Space ONLY (never forged) */}
              {letterhead.showSignatureSpace && (
                <div className="min-w-[46mm] text-center">
                  <div
                    className="w-full border-b border-slate-400"
                    style={{ height: `${Math.max(12, letterhead.signatureHeightMm)}mm` }}
                  />
                  <p className="mt-1 font-bold text-slate-900" style={{ fontSize: `${typography.labelSizePt + 0.5}pt` }}>
                    {snap?.doctorName ?? doc.doctorName}
                  </p>
                  <p className="text-slate-600" style={{ fontSize: `${typography.labelSizePt - 0.5}pt` }}>
                    {snap?.doctorDegree ?? doc.doctorDegree}
                  </p>
                  <p className="mt-0.5 text-slate-500" style={{ fontSize: `${typography.labelSizePt - 1}pt` }}>
                    {letterhead.signatureLabel || labels.doctorSignature}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Footer or Pre-Printed Reserved Space */}
          {isPrePrinted ? (
            <div
              className="mt-2 w-full"
              style={{ height: `${Math.max(10, reservedFooterMm)}mm` }}
            >
              {showPrePrintedGuides && (
                <div className="phase9-no-print flex h-full w-full items-center justify-center rounded border border-dashed border-amber-500/70 bg-amber-50/40 text-[10px] font-medium text-amber-800">
                  Reserved Pre-Printed Footer Space ({reservedFooterMm} mm)
                </div>
              )}
            </div>
          ) : (
            showSection("footer") && (
              <footer
                className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-1.5 text-slate-500"
                style={{ fontSize: `${Math.max(7, typography.labelSizePt - 1)}pt` }}
              >
                <span>{letterhead.footerText || labels.preparedByClinic}</span>
                <span className="flex items-center gap-3">
                  {letterhead.showPrintDate && (
                    <span>Doc Date: {formatDateDisplay(issueDate)}</span>
                  )}
                  {letterhead.showPageNumbers && (
                    <span>{pageLabelText || `${labels.pageLabel} 1`}</span>
                  )}
                </span>
              </footer>
            )
          )}
        </div>
      </div>
    </div>
  );
}
