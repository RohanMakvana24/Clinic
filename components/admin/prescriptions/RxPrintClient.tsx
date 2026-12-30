"use client";

import { useSimple } from "../simple/Mode";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Printer, Save } from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { Button, EmptyState, FormField, Input, PageHeader, Select } from "@/components/admin/ui";
import { RxPreviewSheet } from "./RxPreviewSheet";
import {
  DEFAULT_RX_PRINT_SETTINGS,
  loadRxPrintSettings,
  saveRxPrintSettings,
} from "@/lib/admin-rx-print-prefs";
import { INSTRUCTION_LANGUAGES } from "@/lib/admin-rx";
import type {
  InstructionLanguage,
  PrescriptionPrintSettings,
  RxPrintTemplateId,
} from "@/lib/admin-rx-types";

type Props = {
  id: string;
};

const PRINT_TEMPLATES: Array<{ id: RxPrintTemplateId; label: string }> = [
  { id: "standard-a4", label: "Standard Clinic A4" },
  { id: "compact-a5", label: "Compact Prescription A5" },
  { id: "homeopathy", label: "Homeopathy Layout" },
  { id: "pre-printed", label: "Pre-printed Letterhead" },
  { id: "multilingual", label: "Multilingual (EN / GU / HI)" },
  { id: "instruction-sheet", label: "Medicine Instruction Sheet" },
  { id: "blank-rx", label: "Blank Printable Rx Pad" },
];

export function RxPrintClient({ id }: Props) {
  const simple = useSimple();
  const { state, ready } = useClinicStore();
  const { notify } = useAdminActions();

  const [settings, setSettings] = useState<PrescriptionPrintSettings>(
    DEFAULT_RX_PRINT_SETTINGS,
  );
  const [sheetMode, setSheetMode] = useState<"both" | "rx" | "instructions">("rx");

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSettings(loadRxPrintSettings());
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const rx = useMemo(
    () => (state?.digitalPrescriptions ?? []).find((r) => r.id === id),
    [state, id],
  );

  const patient = useMemo(
    () => (rx ? state?.patients.find((p) => p.id === rx.patientId) : undefined),
    [state, rx],
  );

  if (!ready || !state) {
    return (
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-8 text-center text-[13px] text-[#64747d]">
        Loading print studio...
      </div>
    );
  }

  if (!rx) {
    return (
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-10">
        <EmptyState
          icon={Printer}
          title="Prescription not found"
          description="Unable to load prescription for printing."
          action={
            <Link href={simple ? "/admin/dashboard" : "/admin/prescriptions"}>
              <Button>Back to Prescriptions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  function handleSaveDefaults() {
    saveRxPrintSettings(settings);
    notify("Saved prescription print defaults (kept separate from case paper & ID cards).");
  }

  return (
    <div className="space-y-4">
      <style>{`
        @media print {
          @page {
            size: ${settings.paperSize} portrait;
            margin: 8mm;
          }
          body {
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
          .print-page-break {
            page-break-before: always;
          }
        }
      `}</style>

      <div className="no-print">
        <PageHeader
          icon={Printer}
          title={simple ? "Prescription" : `Print Studio — ${rx.prescriptionNumber}`}
          description={simple ? rx.patientName : "Configure A4/A5 layout, multilingual labels, letterhead mode, or save as PDF using your browser's Print dialog."}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link href={simple ? "/admin/dashboard" : `/admin/prescriptions/${rx.id}`}>
                <Button variant="secondary">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </Button>
              </Link>
              {!simple && <Button variant="secondary" onClick={handleSaveDefaults}>
                <Save className="h-3.5 w-3.5" />
                Save as Default
              </Button>}
              <Button onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </Button>
            </div>
          }
        />
      </div>

      <div className={simple ? "overflow-x-auto" : "grid grid-cols-1 gap-4 lg:grid-cols-12"}>
        {/* Controls */}
        {!simple && <aside className="no-print space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4 lg:col-span-3">
          <FormField label="Print Template">
            <Select
              value={settings.templateId}
              onChange={(e) => {
                const tpl = e.target.value as RxPrintTemplateId;
                setSettings({
                  ...settings,
                  templateId: tpl,
                  paperSize: tpl === "compact-a5" ? "A5" : settings.paperSize,
                });
              }}
            >
              {PRINT_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Output Mode">
            <Select
              value={sheetMode}
              onChange={(e) => setSheetMode(e.target.value as "both" | "rx" | "instructions")}
            >
              <option value="rx">Prescription Only</option>
              <option value="instructions">Instruction Sheet Only</option>
              <option value="both">Prescription + Instruction Sheet</option>
            </Select>
          </FormField>

          <div className="grid grid-cols-2 gap-2">
            <FormField label="Paper">
              <Select
                value={settings.paperSize}
                onChange={(e) =>
                  setSettings({ ...settings, paperSize: e.target.value as "A4" | "A5" })
                }
              >
                <option value="A4">A4</option>
                <option value="A5">A5</option>
              </Select>
            </FormField>
            <FormField label="Language">
              <Select
                value={settings.language}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    language: e.target.value as InstructionLanguage,
                  })
                }
              >
                {INSTRUCTION_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <FormField label="Font Scale">
              <Select
                value={settings.fontScale}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    fontScale: e.target.value as PrescriptionPrintSettings["fontScale"],
                  })
                }
              >
                <option value="compact">Compact</option>
                <option value="normal">Normal</option>
                <option value="large">Large</option>
              </Select>
            </FormField>
            <FormField label="Sign Space (mm)">
              <Input
                type="number"
                min={8}
                max={40}
                value={settings.signatureSpaceMm}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    signatureSpaceMm: Math.max(8, Number(e.target.value) || 16),
                  })
                }
              />
            </FormField>
          </div>

          <div className="space-y-2 border-t border-[#eef2f4] pt-3 text-[12.5px] text-[#33464f]">
            {(
              [
                ["prePrintedLetterhead", "Pre-printed letterhead (blank header)"],
                ["monochrome", "Black & white / monochrome mode"],
                ["showLogo", "Show clinic logo"],
                ["showDoctorInfo", "Show doctor details"],
                ["showAdvice", "Show patient advice"],
                ["showInvestigations", "Show advised investigations"],
                ["showFollowUp", "Show follow-up date"],
                ["showStrength", "Show strength / potency"],
                ["showDosage", "Show dosage & quantity"],
                ["instructionLargeText", "Large text on instruction sheet"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  className="h-3.5 w-3.5 rounded text-[#0f766e]"
                />
                {label}
              </label>
            ))}
          </div>

          <p className="rounded-md bg-[#fffaf0] px-2.5 py-2 text-[11px] text-[#7c4f0a]">
            Private internal doctor notes are strictly excluded from all printouts.
          </p>
        </aside>}

        {/* Live Print Preview */}
        <div className="space-y-6 rounded-[14px] bg-[#edf2f4] p-4 lg:col-span-9 print:bg-white print:p-0">
          {(sheetMode === "rx" || sheetMode === "both") && (
            <RxPreviewSheet
              rx={rx}
              patient={patient}
              doctor={state.doctor}
              settings={settings}
              mode="prescription"
            />
          )}
          {(sheetMode === "instructions" || sheetMode === "both") && (
            <div className={sheetMode === "both" ? "print-page-break" : ""}>
              <RxPreviewSheet
                rx={rx}
                patient={patient}
                doctor={state.doctor}
                settings={settings}
                mode="instruction-sheet"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
