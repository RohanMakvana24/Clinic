"use client";

import {
  Download,
  Maximize2,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSimple } from "../simple/Mode";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { Button, SearchableSelect, Select } from "@/components/admin/ui";
import { isLabCategory } from "@/lib/admin-doc-db";
import { enrichPatients } from "@/lib/admin-patients";
import {
  ALL_PRINT_DOC_LABELS,
  FONT_SCALE_CSS,
  MARGIN_PRESETS,
  PAPER_SIZE_LABELS,
  getDefaultConfigForType,
  getPaperDimensionsMm,
  loadPrintPreferences,
  type CardOrientation,
  type CardSideMode,
  type FontScale,
  type PageOrientation,
  type PaperSize,
  type PrintDocType,
  type PrintTemplateConfig,
  type SummarySections,
} from "@/lib/admin-print";
import type { EnrichedAppointmentRow } from "@/lib/admin-appointments";
import { AppointmentSlipTemplate } from "./templates/AppointmentSlipTemplate";
import { CasePaperTemplate } from "./templates/CasePaperTemplate";
import { DailyRegisterPrintTemplate } from "./templates/DailyRegisterPrintTemplate";
import { PatientIdCardTemplate } from "./templates/PatientIdCardTemplate";
import { PatientListPrintTemplate } from "./templates/PatientListPrintTemplate";
import { PatientSummaryTemplate } from "./templates/PatientSummaryTemplate";
import { RegistrationFormTemplate } from "./templates/RegistrationFormTemplate";
import { RegistrationSlipTemplate } from "./templates/RegistrationSlipTemplate";
import { TokenSlipTemplate } from "./templates/TokenSlipTemplate";
import { formatTokenNumber } from "@/lib/admin-queue";

export type PrintCenterModalProps = {
  initialDocType?: PrintDocType;
  initialPatientIds?: string[];
  initialAppointmentId?: string;
  initialTokenId?: string;
  initialRegisterAppointments?: EnrichedAppointmentRow[];
  initialRegisterLabel?: string;
  initialBlankForm?: boolean;
  onClose: () => void;
};

const SUMMARY_SECTION_LABELS: ReadonlyArray<{
  key: keyof SummarySections;
  label: string;
}> = [
  { key: "personalInfo", label: "Personal Information" },
  { key: "allergies", label: "Allergies & Alerts" },
  { key: "medicalHistory", label: "Medical History" },
  { key: "vitals", label: "Vitals History" },
  { key: "consultations", label: "Consultation History" },
  { key: "prescriptions", label: "Prescriptions" },
  { key: "labSummary", label: "Lab Report Summary" },
  { key: "followUps", label: "Follow-ups" },
  { key: "billingSummary", label: "Billing Summary" },
  { key: "internalNotes", label: "Internal Doctor Notes" },
];

export function PrintCenterModal({
  initialDocType,
  initialPatientIds,
  initialAppointmentId,
  initialTokenId,
  initialRegisterAppointments,
  initialRegisterLabel,
  initialBlankForm = false,
  onClose,
}: PrintCenterModalProps) {
  const { state } = useClinicStore();
  const simple = useSimple();
  const prefs = useMemo(() => loadPrintPreferences(), []);

  const startingType: PrintDocType = initialDocType ?? prefs.defaultDocType ?? "id-card";
  const [docType, setDocType] = useState<PrintDocType>(startingType);
  const [config, setConfig] = useState<PrintTemplateConfig>(() => {
    const base =
      startingType === "patient-list" || startingType === "daily-register"
        ? getDefaultConfigForType(startingType)
        : {
            ...prefs.templates[startingType],
            margins: { ...prefs.templates[startingType].margins },
            summarySections: { ...prefs.templates[startingType].summarySections },
          };
    if (initialBlankForm) base.blankForm = true;
    if (
      startingType === "id-card" &&
      initialPatientIds &&
      initialPatientIds.length > 1
    ) {
      base.paperSize = "A4";
      base.orientation = "portrait";
      base.margins = { top: 8, right: 8, bottom: 8, left: 8 };
    }
    return base;
  });

  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    initialPatientIds?.[0] ?? state?.patients[0]?.id ?? "",
  );
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>(
    initialAppointmentId ?? state?.appointments[0]?.id ?? "",
  );
  const [selectedTokenId, setSelectedTokenId] = useState<string>(
    initialTokenId ?? state?.queueTokens[0]?.id ?? "",
  );
  const [zoom, setZoom] = useState(0.95);
  const [controlsOpen, setControlsOpen] = useState(true);
  const viewportRef = useRef<HTMLDivElement>(null);

  const enrichedPatients = useMemo(
    () => (state ? enrichPatients(state) : []),
    [state],
  );

  const activePatients = useMemo(() => {
    if (
      initialPatientIds &&
      initialPatientIds.length > 1 &&
      (docType === "id-card" || docType === "patient-list")
    ) {
      const set = new Set(initialPatientIds);
      return enrichedPatients.filter((p) => set.has(p.id));
    }
    const found = enrichedPatients.find((p) => p.id === selectedPatientId);
    return found ? [found] : enrichedPatients.slice(0, 1);
  }, [enrichedPatients, initialPatientIds, docType, selectedPatientId]);

  const primaryPatient = activePatients[0] ?? null;

  // Dynamic linked clinical records strictly scoped to primaryPatient
  const patientRecords = useMemo(() => {
    if (!state || !primaryPatient) {
      return {
        appointments: [],
        latestAppointment: null,
        queueToken: null,
        casePapers: [],
        prescriptions: [],
        vitals: [],
        labReports: [],
        followUps: [],
        invoices: [],
        doctorNotes: [],
      };
    }
    const pid = primaryPatient.id;
    const appointments = state.appointments
      .filter((a) => a.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    const latestAppointment =
      appointments.find((a) => a.status !== "Cancelled") ?? appointments[0] ?? null;
    const queueToken =
      state.queueTokens.find(
        (q) =>
          q.patientId === pid &&
          (q.status === "Waiting" || q.status === "In Consultation"),
      ) ?? null;
    const casePapers = state.casePapers
      .filter((c) => c.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date));
    const prescriptions = state.prescriptions
      .filter((r) => r.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date));
    const vitals = (state.vitals ?? [])
      .filter((v) => v.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    const labReports = (state.documents ?? [])
      .filter((d) => d.patientId === pid && isLabCategory(d.category))
      .sort((a, b) => b.date.localeCompare(a.date));
    const followUps = state.followUps
      .filter((f) => f.patientId === pid)
      .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
    const invoices = state.invoices
      .filter((i) => i.patientId === pid)
      .sort((a, b) => b.date.localeCompare(a.date));
    const doctorNotes = (state.patientNotes ?? []).filter((n) => n.patientId === pid);

    return {
      appointments,
      latestAppointment,
      queueToken,
      casePapers,
      prescriptions,
      vitals,
      labReports,
      followUps,
      invoices,
      doctorNotes,
    };
  }, [state, primaryPatient]);

  const dims = getPaperDimensionsMm(
    config.paperSize,
    config.orientation,
    config.cardOrientation,
  );

  // Sync @page rule and body print mode dynamically while modal is open
  useEffect(() => {
    document.body.classList.add("admin-printing-center");
    const styleEl = document.createElement("style");
    styleEl.setAttribute("data-aastha-print-page", "true");
    const pageSizeCss =
      config.paperSize === "CARD_CR80"
        ? `${dims.widthMm}mm ${dims.heightMm}mm`
        : config.paperSize === "THERMAL_80"
          ? `80mm auto`
          : config.paperSize === "A6"
            ? `${dims.widthMm}mm ${dims.heightMm}mm`
            : `${config.paperSize} ${config.orientation}`;
    styleEl.textContent = `
      @media print {
        @page {
          size: ${pageSizeCss};
          margin: ${config.margins.top}mm ${config.margins.right}mm ${config.margins.bottom}mm ${config.margins.left}mm;
        }
      }
    `;
    document.head.appendChild(styleEl);

    return () => {
      document.body.classList.remove("admin-printing-center");
      styleEl.remove();
    };
  }, [config.paperSize, config.orientation, config.margins, dims.widthMm, dims.heightMm]);

  // Escape to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleFitToScreen = () => {
    const box = viewportRef.current;
    if (!box) return;
    const mmToPx = 3.7795;
    const targetW = dims.widthMm * mmToPx;
    const targetH = Math.min(dims.heightMm, 297) * mmToPx;
    const availW = Math.max(240, box.clientWidth - 64);
    const availH = Math.max(240, box.clientHeight - 64);
    const ratio = Math.min(availW / targetW, availH / targetH, 1.85);
    setZoom(Math.max(0.35, Number(ratio.toFixed(2))));
  };

  const handleChangeDocType = (nextType: PrintDocType) => {
    setDocType(nextType);
    const freshPrefs = loadPrintPreferences();
    if (nextType === "patient-list" || nextType === "daily-register") {
      setConfig(getDefaultConfigForType(nextType));
    } else {
      const saved = freshPrefs.templates[nextType];
      setConfig({
        ...saved,
        margins: { ...saved.margins },
        summarySections: { ...saved.summarySections },
      });
    }
  };

  const handleReset = () => {
    setConfig(getDefaultConfigForType(docType));
    setZoom(0.95);
  };

  const handlePrint = () => {
    window.print();
  };

  const patientOptions = useMemo(
    () =>
      enrichedPatients.map((p) => ({
        value: p.id,
        label: p.name,
        sublabel: `${p.id} · ${p.area}`,
      })),
    [enrichedPatients],
  );

  const fontScale = FONT_SCALE_CSS[config.fontScale];
  const activeMarginPreset =
    MARGIN_PRESETS.find(
      (m) =>
        m.margins.top === config.margins.top &&
        m.margins.right === config.margins.right &&
        m.margins.bottom === config.margins.bottom &&
        m.margins.left === config.margins.left,
    )?.id ?? "custom";

  const selectedAppointment = useMemo(() => {
    if (!state) return null;
    return (
      state.appointments.find((a) => a.id === selectedAppointmentId) ??
      patientRecords.latestAppointment ??
      state.appointments[0] ??
      null
    );
  }, [state, selectedAppointmentId, patientRecords.latestAppointment]);

  const selectedAppointmentToken = useMemo(() => {
    if (!state || !selectedAppointment) return null;
    const token = state.queueTokens.find(
      (q) => q.appointmentId === selectedAppointment.id && q.status !== "Skipped",
    );
    return token ? token.tokenNumber : null;
  }, [state, selectedAppointment]);

  const fallbackRegisterRows = useMemo<EnrichedAppointmentRow[]>(() => {
    if (initialRegisterAppointments) return initialRegisterAppointments;
    if (!state) return [];
    const pMap = new Map(state.patients.map((p) => [p.id, p]));
    const tMap = new Map(
      state.queueTokens
        .filter((t) => t.appointmentId && t.status !== "Skipped")
        .map((t) => [t.appointmentId as string, t]),
    );
    return [...state.appointments]
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .map((a) => {
        const patient = pMap.get(a.patientId) ?? null;
        const token = tMap.get(a.id) ?? null;
        return {
          ...a,
          patient,
          patientPhone: patient?.phone ?? a.patientPhoneRaw ?? "—",
          sourceResolved: a.source ?? (a.mode === "Online" ? "Online" : "Walk-in"),
          sessionResolved: Number(a.time.slice(0, 2)) < 15 ? "Morning" : "Evening",
          token,
          tokenNumber: token ? token.tokenNumber : null,
        };
      });
  }, [initialRegisterAppointments, state]);

  const appointmentOptions = useMemo(
    () =>
      (state?.appointments ?? []).map((a) => ({
        value: a.id,
        label: `${a.id} — ${a.patientName}`,
        sublabel: `${a.date} ${a.time} · ${a.status}`,
      })),
    [state],
  );

  const selectedToken = useMemo(() => {
    if (!state) return null;
    return (
      state.queueTokens.find((t) => t.id === selectedTokenId) ??
      patientRecords.queueToken ??
      state.queueTokens[state.queueTokens.length - 1] ??
      null
    );
  }, [state, selectedTokenId, patientRecords.queueToken]);

  const tokenOptions = useMemo(
    () =>
      [...(state?.queueTokens ?? [])]
        .sort((a, b) => b.tokenNumber - a.tokenNumber)
        .map((t) => ({
          value: t.id,
          label: `Token ${formatTokenNumber(t.tokenNumber)} — ${t.patientName}`,
          sublabel: `${t.session} · ${t.status} · ${t.patientId}`,
        })),
    [state],
  );

  const renderPaperContent = () => {
    if (docType === "token-slip" && selectedToken) {
      return <TokenSlipTemplate token={selectedToken} config={config} />;
    }
    if (docType === "id-card") {
      return <PatientIdCardTemplate patients={activePatients} config={config} />;
    }
    if (docType === "patient-list") {
      return <PatientListPrintTemplate patients={activePatients} config={config} />;
    }
    if (docType === "daily-register") {
      return (
        <DailyRegisterPrintTemplate
          rows={fallbackRegisterRows}
          filterLabel={initialRegisterLabel}
          config={config}
        />
      );
    }
    if (
      (docType === "appointment-slip" || docType === "appointment-request-slip") &&
      selectedAppointment
    ) {
      return (
        <AppointmentSlipTemplate
          appointment={selectedAppointment}
          tokenNumber={selectedAppointmentToken}
          variant={docType === "appointment-request-slip" ? "request" : "confirmed"}
          config={config}
        />
      );
    }
    if (docType === "registration-slip" && primaryPatient) {
      return (
        <RegistrationSlipTemplate
          patient={primaryPatient}
          appointment={patientRecords.latestAppointment}
          queueToken={patientRecords.queueToken}
          latestInvoice={patientRecords.invoices[0] ?? null}
          config={config}
        />
      );
    }
    if (docType === "registration-form") {
      return (
        <RegistrationFormTemplate patient={primaryPatient} config={config} />
      );
    }
    if (docType === "case-paper") {
      return (
        <CasePaperTemplate
          patient={primaryPatient}
          casePaper={patientRecords.casePapers[0] ?? null}
          config={config}
        />
      );
    }
    if (docType === "patient-summary" && primaryPatient) {
      return (
        <PatientSummaryTemplate
          patient={primaryPatient}
          casePapers={patientRecords.casePapers}
          prescriptions={patientRecords.prescriptions}
          vitals={patientRecords.vitals}
          labReports={patientRecords.labReports}
          followUps={patientRecords.followUps}
          invoices={patientRecords.invoices}
          doctorNotes={patientRecords.doctorNotes}
          config={config}
        />
      );
    }
    return null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Print Center"
      className="admin-print-center-overlay fixed inset-0 z-[70] flex flex-col bg-[#e8ecef] text-[#162123]"
    >
      {/* Top Toolbar */}
      <header className="print-controls-hidden flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#d4dbde] bg-white px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          {!simple && <button
            type="button"
            onClick={() => setControlsOpen((v) => !v)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors ${
              controlsOpen
                ? "border-[#cde3d9] bg-[#edf6f2] text-[#046c4b]"
                : "border-[#d5dcdf] bg-white text-[#2c383b] hover:bg-[#f6f8fa]"
            }`}
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Settings</span>
          </button>}

          <div className="min-w-0">
            <h2 className="truncate text-[14.5px] font-semibold text-[#162123]">
              Print Center — {ALL_PRINT_DOC_LABELS[docType]}
            </h2>
            <p className="truncate text-[11.5px] text-[#647175]">
              {activePatients.length > 1
                ? `${activePatients.length} patients selected`
                : config.blankForm
                  ? "Blank printable form"
                  : primaryPatient
                    ? `${primaryPatient.name} (${primaryPatient.id})`
                    : "Select a patient"}{" "}
              · {PAPER_SIZE_LABELS[config.paperSize]}
            </p>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="hidden items-center gap-1 rounded-lg border border-[#d5dcdf] bg-[#f7faf9] p-0.5 md:flex">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
            aria-label="Zoom out"
            className="grid size-7 cursor-pointer place-items-center rounded text-[#475458] hover:bg-white hover:text-[#162123]"
          >
            <ZoomOut className="size-3.5" aria-hidden="true" />
          </button>
          <span className="w-12 text-center font-mono text-[11.5px] font-semibold tabular-nums text-[#162123]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
            aria-label="Zoom in"
            className="grid size-7 cursor-pointer place-items-center rounded text-[#475458] hover:bg-white hover:text-[#162123]"
          >
            <ZoomIn className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleFitToScreen}
            aria-label="Fit to screen"
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11.5px] font-medium text-[#475458] hover:bg-white hover:text-[#162123]"
          >
            <Maximize2 className="size-3" aria-hidden="true" />
            <span>Fit</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={RotateCcw}
            onClick={handleReset}
            className={simple ? "hidden" : "hidden sm:inline-flex"}
          >
            Reset
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            onClick={handlePrint}
            title="Use your browser print dialog destination: Save as PDF"
          >
            <span className="hidden sm:inline">Save as PDF</span>
            <span className="sm:hidden">PDF</span>
          </Button>
          <Button size="sm" icon={Printer} onClick={handlePrint}>
            Print
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print preview"
            className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#fef2f2] hover:text-[#b42318]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Settings Sidebar */}
        {!simple && controlsOpen && (
          <aside className="print-controls-hidden w-[290px] shrink-0 overflow-y-auto border-r border-[#d4dbde] bg-white p-4">
            <div className="space-y-4 text-[12.5px]">
              {/* Document Type */}
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                  Document Type
                </label>
                <Select
                  value={docType}
                  onChange={(e) => handleChangeDocType(e.target.value as PrintDocType)}
                  options={(Object.keys(ALL_PRINT_DOC_LABELS) as PrintDocType[]).map(
                    (k) => ({ value: k, label: ALL_PRINT_DOC_LABELS[k] }),
                  )}
                />
              </div>

              {/* Appointment Selector for Appointment Slips */}
              {(docType === "appointment-slip" ||
                docType === "appointment-request-slip") && (
                <div>
                  <label className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                    Appointment Record
                  </label>
                  <SearchableSelect
                    value={selectedAppointmentId}
                    onChange={setSelectedAppointmentId}
                    options={appointmentOptions}
                    placeholder="Select appointment..."
                  />
                </div>
              )}

              {/* Token Selector for Token Slips */}
              {docType === "token-slip" && (
                <div>
                  <label className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                    Queue Token
                  </label>
                  <SearchableSelect
                    value={selectedTokenId}
                    onChange={setSelectedTokenId}
                    options={tokenOptions}
                    placeholder="Select queue token..."
                  />
                </div>
              )}

              {/* Patient Selector (hidden only for multi-patient list, appointment slip, token slip, or register) */}
              {docType !== "daily-register" &&
                docType !== "token-slip" &&
                docType !== "appointment-slip" &&
                docType !== "appointment-request-slip" &&
                !(
                  initialPatientIds &&
                  initialPatientIds.length > 1 &&
                  (docType === "id-card" || docType === "patient-list")
                ) && (
                  <div>
                    <label className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                      Patient Record
                    </label>
                    <SearchableSelect
                      value={selectedPatientId}
                      onChange={setSelectedPatientId}
                      options={patientOptions}
                      placeholder="Select patient..."
                    />
                  </div>
                )}

              {/* Blank / Prefilled toggle for Forms & Case Papers */}
              {(docType === "registration-form" || docType === "case-paper") && (
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2">
                  <input
                    type="checkbox"
                    checked={config.blankForm}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, blankForm: e.target.checked }))
                    }
                    className="admin-checkbox"
                  />
                  <span className="font-medium text-[#162123]">
                    Print blank form (handwriting)
                  </span>
                </label>
              )}

              {/* Paper Size */}
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                  Paper Size
                </label>
                <Select
                  value={config.paperSize}
                  onChange={(e) => {
                    const nextSize = e.target.value as PaperSize;
                    setConfig((prev) => ({
                      ...prev,
                      paperSize: nextSize,
                      colorMode:
                        nextSize === "THERMAL_80" ? "monochrome" : prev.colorMode,
                      margins:
                        nextSize === "CARD_CR80"
                          ? { top: 0, right: 0, bottom: 0, left: 0 }
                          : nextSize === "THERMAL_80"
                            ? { top: 4, right: 4, bottom: 4, left: 4 }
                            : prev.margins.top === 0
                              ? { top: 10, right: 10, bottom: 10, left: 10 }
                              : prev.margins,
                    }));
                  }}
                  options={(Object.keys(PAPER_SIZE_LABELS) as PaperSize[]).map((p) => ({
                    value: p,
                    label: PAPER_SIZE_LABELS[p],
                  }))}
                />
              </div>

              {/* Page Orientation */}
              {config.paperSize !== "THERMAL_80" && (
                <div>
                  <span className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                    Page Orientation
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["portrait", "landscape"] as PageOrientation[]).map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({ ...prev, orientation: ori }))
                        }
                        className={`h-8 cursor-pointer rounded-lg border text-[12px] font-medium capitalize transition-colors ${
                          config.orientation === ori
                            ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                            : "border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#f6f8fa]"
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ID Card Specific Options */}
              {docType === "id-card" && (
                <div className="space-y-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3">
                  <div>
                    <span className="mb-1 block text-[11px] font-semibold text-[#475458]">
                      Card Layout
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(["horizontal", "vertical"] as CardOrientation[]).map((co) => (
                        <button
                          key={co}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({ ...prev, cardOrientation: co }))
                          }
                          className={`h-7 cursor-pointer rounded border text-[11.5px] font-medium capitalize ${
                            config.cardOrientation === co
                              ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                              : "border-[#d5dcdf] bg-white text-[#475458]"
                          }`}
                        >
                          {co}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1 block text-[11px] font-semibold text-[#475458]">
                      Card Sides
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(["both", "front", "back"] as CardSideMode[]).map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({ ...prev, cardSide: side }))
                          }
                          className={`h-7 cursor-pointer rounded border text-[11.5px] font-medium capitalize ${
                            config.cardSide === side
                              ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                              : "border-[#d5dcdf] bg-white text-[#475458]"
                          }`}
                        >
                          {side}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Margins */}
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                  Page Margins
                </label>
                <Select
                  value={activeMarginPreset}
                  onChange={(e) => {
                    const preset = MARGIN_PRESETS.find(
                      (m) => m.id === e.target.value,
                    );
                    if (preset) {
                      setConfig((prev) => ({
                        ...prev,
                        margins: { ...preset.margins },
                      }));
                    }
                  }}
                  options={[
                    ...MARGIN_PRESETS.map((m) => ({
                      value: m.id,
                      label: m.label,
                    })),
                    { value: "custom", label: "Custom" },
                  ]}
                />
                <div className="mt-2 grid grid-cols-4 gap-1.5 text-[10.5px]">
                  {(["top", "right", "bottom", "left"] as const).map((side) => (
                    <label key={side} className="space-y-0.5">
                      <span className="block capitalize text-[#6d7a7d]">{side}</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={config.margins[side]}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            margins: {
                              ...prev.margins,
                              [side]: Math.max(
                                0,
                                Math.min(40, Number(e.target.value) || 0),
                              ),
                            },
                          }))
                        }
                        className="h-7 w-full rounded border border-[#d5dcdf] px-1.5 text-center font-mono text-[11px]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Font Scale */}
              <div>
                <span className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                  Text Size
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["compact", "normal", "large"] as FontScale[]).map((fs) => (
                    <button
                      key={fs}
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, fontScale: fs }))
                      }
                      className={`h-8 cursor-pointer rounded-lg border text-[11.5px] font-medium capitalize ${
                        config.fontScale === fs
                          ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                          : "border-[#d5dcdf] bg-white text-[#475458]"
                      }`}
                    >
                      {fs}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Mode */}
              <div>
                <span className="mb-1 block text-[11.5px] font-semibold text-[#475458]">
                  Color Mode
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(["color", "monochrome"] as const).map((cm) => (
                    <button
                      key={cm}
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, colorMode: cm }))
                      }
                      className={`h-8 cursor-pointer rounded-lg border text-[12px] font-medium capitalize ${
                        config.colorMode === cm
                          ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                          : "border-[#d5dcdf] bg-white text-[#475458]"
                      }`}
                    >
                      {cm === "color" ? "Color" : "Monochrome"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Letterhead Options */}
              <div className="space-y-2 border-t border-[#eef1f3] pt-3">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.showLetterhead}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        showLetterhead: e.target.checked,
                      }))
                    }
                    className="admin-checkbox"
                  />
                  <span className="font-medium text-[#162123]">
                    Show clinic letterhead
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={config.prePrintedLetterhead}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        prePrintedLetterhead: e.target.checked,
                      }))
                    }
                    className="admin-checkbox"
                  />
                  <span className="font-medium text-[#162123]">
                    Pre-printed letterhead mode
                  </span>
                </label>

                {config.prePrintedLetterhead && (
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <label className="space-y-0.5">
                      <span className="text-[#647175]">Top space (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={config.prePrintedHeaderMm}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            prePrintedHeaderMm: Number(e.target.value) || 0,
                          }))
                        }
                        className="h-7 w-full rounded border border-[#d5dcdf] px-2 font-mono"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[#647175]">Bottom space (mm)</span>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={config.prePrintedFooterMm}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            prePrintedFooterMm: Number(e.target.value) || 0,
                          }))
                        }
                        className="h-7 w-full rounded border border-[#d5dcdf] px-2 font-mono"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Selectable Summary Sections */}
              {docType === "patient-summary" && (
                <div className="space-y-1.5 border-t border-[#eef1f3] pt-3">
                  <p className="text-[11.5px] font-semibold text-[#475458]">
                    Summary Sections
                  </p>
                  {SUMMARY_SECTION_LABELS.map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center gap-2 py-0.5 text-[12px]"
                    >
                      <input
                        type="checkbox"
                        checked={config.summarySections[item.key]}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            summarySections: {
                              ...prev.summarySections,
                              [item.key]: e.target.checked,
                            },
                          }))
                        }
                        className="admin-checkbox"
                      />
                      <span className="text-[#2c383b]">{item.label}</span>
                    </label>
                  ))}
                </div>
              )}

              <p className="rounded-lg bg-[#f4f7f6] px-2.5 py-2 text-[11px] leading-snug text-[#526063]">
                Tip: In your browser print dialog, choose{" "}
                <strong>Save as PDF</strong> and enable{" "}
                <strong>Background graphics</strong> for exact card colors.
              </p>
            </div>
          </aside>
        )}

        {/* Gray Paper Preview Workspace */}
        <div
          ref={viewportRef}
          className="admin-print-workspace flex-1 overflow-auto p-6 sm:p-10"
        >
          <div className="flex min-h-full items-start justify-center">
            <div
              className="origin-top transition-transform duration-150"
              style={{ transform: `scale(${zoom})` }}
            >
              <div
                className="admin-print-sheet clinic-document bg-white shadow-[0_14px_40px_-14px_rgba(15,23,42,0.28)] ring-1 ring-black/5"
                style={{
                  width: `${dims.widthMm}mm`,
                  minHeight:
                    config.paperSize === "CARD_CR80"
                      ? undefined
                      : `${dims.minHeightMm}mm`,
                  padding:
                    config.paperSize === "CARD_CR80"
                      ? 0
                      : `${config.margins.top}mm ${config.margins.right}mm ${config.margins.bottom}mm ${config.margins.left}mm`,
                  boxSizing: "border-box",
                  fontSize: `${fontScale * 100}%`,
                }}
              >
                {renderPaperContent()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
