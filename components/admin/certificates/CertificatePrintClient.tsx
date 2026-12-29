"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, Download, FileCheck2, Printer } from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { GeneratedDocumentSheet } from "@/components/admin/documents/GeneratedDocumentSheet";
import { Button, EmptyState, FormField, Input, PageHeader, Select } from "@/components/admin/ui";
import type { ExtendedPaperSize, LetterheadPresetKey } from "@/lib/admin-documents-types";
import {
  logPrintActivity,
  useCustomPrintTemplates,
  useGlobalPrintSettings,
} from "@/lib/admin-print-assets";
import { clinicActions } from "@/lib/admin-store";

export function CertificatePrintClient({ documentId }: { documentId: string }) {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const templates = useCustomPrintTemplates();
  const settings = useGlobalPrintSettings();

  const doc = (state?.generatedDocuments ?? []).find((d) => d.id === documentId);
  const [templateId, setTemplateId] = useState(doc?.templateId ?? "");
  const [paperSize, setPaperSize] = useState<ExtendedPaperSize>(doc?.paperSize ?? "A4");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(doc?.orientation ?? "portrait");
  const [colorMode, setColorMode] = useState<"color" | "monochrome">(settings.defaultColorMode);
  const [copies, setCopies] = useState(settings.defaultCopies || 1);
  const [usePrePrinted, setUsePrePrinted] = useState(false);
  const [showGuides, setShowGuides] = useState(settings.showPrePrintedGuidesInPreview);
  const [prePrintedKey, setPrePrintedKey] = useState<LetterheadPresetKey>(
    doc?.category === "medical_certificate" ? "certificate" : "blank_letterhead",
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === templateId) ?? null,
    [templates, templateId],
  );

  if (!doc) {
    return (
      <EmptyState
        icon={FileCheck2}
        title="Document not found"
        description="Unable to load print preview because this document does not exist."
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

  const profile = settings.prePrintedProfiles[prePrintedKey];

  const triggerBrowserPrint = (action: "print_dialog_opened" | "pdf_export_initiated") => {
    const label =
      action === "pdf_export_initiated"
        ? "PDF export initiated (browser print)"
        : doc.printCount > 0
          ? "Reprint dialog opened"
          : "Print dialog opened";

    clinicActions.recordGeneratedDocumentPrint(doc.id, label);
    logPrintActivity({
      by: state?.doctor.name ?? "Dr. Vijay J. Sagar",
      action: action === "print_dialog_opened" && doc.printCount > 0 ? "reprint_dialog_opened" : action,
      docType: doc.type,
      docNumber: doc.documentNumber,
      title: doc.title,
      patientId: doc.patientId,
      patientName: doc.patientName,
      paperSize,
      copies,
      colorMode,
      prePrintedLetterhead: usePrePrinted,
      version: doc.version,
      sourceRoute: `/admin/certificates/${doc.id}/print`,
    });

    document.body.classList.add("phase9-printing");
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove("phase9-printing");
      }, 400);
    }, 80);

    notify(
      action === "pdf_export_initiated"
        ? "PDF export initiated via browser print (choose Save as PDF)."
        : "Browser print dialog opened.",
      "info",
    );
  };

  return (
    <div className="space-y-5">
      <div className="phase9-no-print space-y-4">
        <PageHeader
          icon={Printer}
          title={`Print Preview · ${doc.documentNumber}`}
          description="Select template, paper size, monochrome/color mode, or pre-printed stationery offsets."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/admin/certificates/${doc.id}`}>
                <Button variant="secondary" size="sm" icon={ArrowLeft}>
                  Back
                </Button>
              </Link>
              <Button
                variant="secondary"
                size="sm"
                icon={Download}
                onClick={() => triggerBrowserPrint("pdf_export_initiated")}
              >
                Save as PDF
              </Button>
              <Button
                size="sm"
                icon={Printer}
                onClick={() => triggerBrowserPrint("print_dialog_opened")}
              >
                Print Document
              </Button>
            </div>
          }
        />

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#e5e9ec] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
          <FormField label="Template">
            <Select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              options={[
                { value: "", label: "Snapshot / Default" },
                ...templates
                  .filter((t) => !t.archived)
                  .map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </FormField>
          <FormField label="Paper Size">
            <Select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as ExtendedPaperSize)}
              options={[
                { value: "A4", label: "A4" },
                { value: "A5", label: "A5" },
                { value: "A6", label: "A6" },
              ]}
            />
          </FormField>
          <FormField label="Orientation">
            <Select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as "portrait" | "landscape")}
              options={[
                { value: "portrait", label: "Portrait" },
                { value: "landscape", label: "Landscape" },
              ]}
            />
          </FormField>
          <FormField label="Color Mode">
            <Select
              value={colorMode}
              onChange={(e) => setColorMode(e.target.value as "color" | "monochrome")}
              options={[
                { value: "color", label: "Color" },
                { value: "monochrome", label: "Monochrome" },
              ]}
            />
          </FormField>
          <FormField label="Copies (Logged)">
            <Input
              type="number"
              min={1}
              max={10}
              value={copies}
              onChange={(e) => setCopies(Math.max(1, Number(e.target.value) || 1))}
            />
          </FormField>
          <FormField label="Pre-Printed Pad">
            <Select
              value={usePrePrinted ? prePrintedKey : "off"}
              onChange={(e) => {
                if (e.target.value === "off") {
                  setUsePrePrinted(false);
                } else {
                  setUsePrePrinted(true);
                  setPrePrintedKey(e.target.value as LetterheadPresetKey);
                }
              }}
              options={[
                { value: "off", label: "Digital Letterhead" },
                { value: "certificate", label: "Certificate Pad" },
                { value: "prescription", label: "Prescription Pad" },
                { value: "blank_letterhead", label: "Blank Letterhead Pad" },
              ]}
            />
          </FormField>
        </div>

        {usePrePrinted && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-2 text-xs text-amber-900">
            <span>
              Pre-printed mode active: Reserved header <strong>{profile.headerMm} mm</strong>, footer{" "}
              <strong>{profile.footerMm} mm</strong>.
            </span>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={showGuides}
                onChange={(e) => setShowGuides(e.target.checked)}
              />
              Show alignment guides in preview
            </label>
          </div>
        )}
      </div>

      {/* Printable Container */}
      <div className="phase9-print-container overflow-auto rounded-xl border border-[#e5e9ec] bg-[#e9eeec] p-6 print:border-0 print:bg-white print:p-0">
        <GeneratedDocumentSheet
          document={{ ...doc, paperSize, orientation }}
          patient={patient}
          relatedCase={relatedCase}
          relatedVisit={relatedVisit}
          relatedPrescription={relatedRx}
          templateOverride={selectedTemplate}
          colorModeOverride={colorMode}
          showPrePrintedGuides={usePrePrinted && showGuides}
          prePrintedOverride={
            usePrePrinted
              ? {
                  enabled: true,
                  headerMm: profile.headerMm,
                  footerMm: profile.footerMm,
                  offsetTopMm: profile.offsetTopMm,
                  offsetBottomMm: profile.offsetBottomMm,
                  offsetLeftMm: profile.offsetLeftMm,
                  offsetRightMm: profile.offsetRightMm,
                  showReferenceNote: profile.showReferenceNote,
                }
              : null
          }
        />
      </div>
    </div>
  );
}
