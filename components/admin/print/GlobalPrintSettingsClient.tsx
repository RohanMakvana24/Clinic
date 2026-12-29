"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Printer, Save, Settings2 } from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { AlignmentTestSheet } from "@/components/admin/documents/AlignmentTestSheet";
import {
  Button,
  FormField,
  Input,
  PageHeader,
  Select,
  Tabs,
} from "@/components/admin/ui";
import {
  DEFAULT_GLOBAL_PRINT_SETTINGS,
  DOCUMENT_LANGUAGE_OPTIONS,
  GLOBAL_PRINT_DOC_LABELS,
  PRE_PRINTED_PROFILE_LABELS,
} from "@/lib/admin-documents";
import type {
  DocumentLanguage,
  GlobalPrintDocKey,
  GlobalPrintSettings,
  LetterheadPresetKey,
} from "@/lib/admin-documents-types";
import {
  logPrintActivity,
  saveGlobalPrintSettings,
  useGlobalPrintSettings,
  usePaperPresets,
} from "@/lib/admin-print-assets";

export function GlobalPrintSettingsClient() {
  const stored = useGlobalPrintSettings();
  const presets = usePaperPresets();
  const { notify } = useAdminActions();

  const [tab, setTab] = useState<"global" | "perdoc" | "preprinted">("global");
  const [draft, setDraft] = useState<GlobalPrintSettings>(stored);
  const [activePad, setActivePad] = useState<LetterheadPresetKey>("prescription");

  const handleSave = () => {
    saveGlobalPrintSettings(draft);
    notify("Global print settings saved.", "success");
  };

  const handleReset = () => {
    setDraft(DEFAULT_GLOBAL_PRINT_SETTINGS);
    saveGlobalPrintSettings(DEFAULT_GLOBAL_PRINT_SETTINGS);
    notify("Reset print settings to factory defaults.", "info");
  };

  const handlePrintCalibration = () => {
    logPrintActivity({
      by: "Dr. Vijay J. Sagar",
      action: "alignment_test_opened",
      docType: "alignment_test",
      docNumber: `ALIGN-${activePad.toUpperCase()}`,
      title: `Alignment Test Sheet — ${PRE_PRINTED_PROFILE_LABELS[activePad]}`,
      paperSize: "A4",
      copies: 1,
      colorMode: "monochrome",
      prePrintedLetterhead: true,
      sourceRoute: "/admin/print-settings",
    });
    document.body.classList.add("phase9-printing");
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove("phase9-printing");
      }, 400);
    }, 80);
    notify("Opened alignment test sheet in browser print dialog.", "info");
  };

  const padProfile = draft.prePrintedProfiles[activePad];

  return (
    <div className="space-y-6">
      <div className="phase9-no-print space-y-6">
        <PageHeader
          icon={Settings2}
          title="Global Print Settings & Calibration"
          description="Set default paper sizes, per-document defaults across 12 document types, and calibrate pre-printed clinic stationery."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/admin/print-center">
                <Button variant="secondary" size="sm" icon={ArrowLeft}>
                  Print Center
                </Button>
              </Link>
              <Button variant="secondary" size="sm" onClick={handleReset}>
                Reset Defaults
              </Button>
              <Button size="sm" icon={Save} onClick={handleSave}>
                Save Settings
              </Button>
            </div>
          }
        />

        <Tabs
          activeId={tab}
          onChange={(v) => setTab(v as typeof tab)}
          items={[
            { id: "global", label: "Global Defaults" },
            { id: "perdoc", label: "Per-Document Defaults (12)" },
            { id: "preprinted", label: "Pre-Printed Calibration" },
          ]}
        />

        {tab === "global" && (
          <section className="space-y-4 rounded-xl border border-[#e5e9ec] bg-white p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="Default Language">
                <Select
                  value={draft.defaultLanguage}
                  onChange={(e) =>
                    setDraft({ ...draft, defaultLanguage: e.target.value as DocumentLanguage })
                  }
                  options={DOCUMENT_LANGUAGE_OPTIONS.map((l) => ({
                    value: l.value,
                    label: `${l.label} (${l.nativeLabel})`,
                  }))}
                />
              </FormField>
              <FormField label="Default Color Mode">
                <Select
                  value={draft.defaultColorMode}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultColorMode: e.target.value as "color" | "monochrome",
                    })
                  }
                  options={[
                    { value: "color", label: "Color" },
                    { value: "monochrome", label: "Monochrome" },
                  ]}
                />
              </FormField>
              <FormField label="Default Copies">
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={draft.defaultCopies}
                  onChange={(e) =>
                    setDraft({ ...draft, defaultCopies: Math.max(1, Number(e.target.value) || 1) })
                  }
                />
              </FormField>
              <FormField label="Default Paper Preset">
                <Select
                  value={draft.defaultPaperPresetId}
                  onChange={(e) => setDraft({ ...draft, defaultPaperPresetId: e.target.value })}
                  options={presets.map((p) => ({ value: p.id, label: p.name }))}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
              {[
                { key: "showPrintDateByDefault", label: "Show document date by default" },
                { key: "showPageNumbersByDefault", label: "Show page numbers by default" },
                { key: "includeQrByDefault", label: "Include opaque reference QR" },
                { key: "includeBarcodeByDefault", label: "Include Code 128 barcode" },
                { key: "excludeInternalNotesByDefault", label: "Exclude internal notes by default" },
                { key: "showPrePrintedGuidesInPreview", label: "Show pre-printed guides in preview" },
              ].map((item) => {
                const k = item.key as keyof Pick<
                  GlobalPrintSettings,
                  | "showPrintDateByDefault"
                  | "showPageNumbersByDefault"
                  | "includeQrByDefault"
                  | "includeBarcodeByDefault"
                  | "excludeInternalNotesByDefault"
                  | "showPrePrintedGuidesInPreview"
                >;
                return (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 rounded-lg border border-[#e5e9ec] px-3 py-2"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draft[k])}
                      onChange={(e) => setDraft({ ...draft, [k]: e.target.checked })}
                    />
                    {item.label}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {tab === "perdoc" && (
          <div className="overflow-x-auto rounded-xl border border-[#e5e9ec] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5e9ec] bg-[#f7faf9] font-semibold uppercase tracking-wide text-[#5a696c]">
                  <th className="px-4 py-3">Document Type</th>
                  <th className="px-4 py-3">Paper Preset</th>
                  <th className="px-4 py-3">Color Mode</th>
                  <th className="px-4 py-3">Copies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f3]">
                {(Object.keys(GLOBAL_PRINT_DOC_LABELS) as GlobalPrintDocKey[]).map((docKey) => {
                  const row = draft.perDocumentDefaults[docKey];
                  return (
                    <tr key={docKey}>
                      <td className="px-4 py-2.5 font-semibold text-[#112420]">
                        {GLOBAL_PRINT_DOC_LABELS[docKey]}
                      </td>
                      <td className="px-4 py-2.5">
                        <Select
                          value={row.paperPresetId}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              perDocumentDefaults: {
                                ...draft.perDocumentDefaults,
                                [docKey]: { ...row, paperPresetId: e.target.value },
                              },
                            })
                          }
                          options={presets.map((p) => ({ value: p.id, label: p.name }))}
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <Select
                          value={row.colorMode}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              perDocumentDefaults: {
                                ...draft.perDocumentDefaults,
                                [docKey]: {
                                  ...row,
                                  colorMode: e.target.value as "color" | "monochrome",
                                },
                              },
                            })
                          }
                          options={[
                            { value: "color", label: "Color" },
                            { value: "monochrome", label: "Monochrome" },
                          ]}
                        />
                      </td>
                      <td className="px-4 py-2.5 w-28">
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          value={row.copies}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              perDocumentDefaults: {
                                ...draft.perDocumentDefaults,
                                [docKey]: {
                                  ...row,
                                  copies: Math.max(1, Number(e.target.value) || 1),
                                },
                              },
                            })
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "preprinted" && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-[#e5e9ec] bg-white p-5 xl:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#112420]">Pre-Printed Stationery Profile</h2>
                <Button size="sm" variant="secondary" icon={Printer} onClick={handlePrintCalibration}>
                  Print Test Sheet
                </Button>
              </div>
              <Select
                value={activePad}
                onChange={(e) => setActivePad(e.target.value as LetterheadPresetKey)}
                options={(Object.keys(PRE_PRINTED_PROFILE_LABELS) as LetterheadPresetKey[]).map((k) => ({
                  value: k,
                  label: PRE_PRINTED_PROFILE_LABELS[k],
                }))}
              />
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Reserved Header (mm)">
                  <Input
                    type="number"
                    value={padProfile.headerMm}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prePrintedProfiles: {
                          ...draft.prePrintedProfiles,
                          [activePad]: { ...padProfile, headerMm: Number(e.target.value) || 0 },
                        },
                      })
                    }
                  />
                </FormField>
                <FormField label="Reserved Footer (mm)">
                  <Input
                    type="number"
                    value={padProfile.footerMm}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prePrintedProfiles: {
                          ...draft.prePrintedProfiles,
                          [activePad]: { ...padProfile, footerMm: Number(e.target.value) || 0 },
                        },
                      })
                    }
                  />
                </FormField>
                <FormField label="Offset Top (mm)">
                  <Input
                    type="number"
                    value={padProfile.offsetTopMm}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prePrintedProfiles: {
                          ...draft.prePrintedProfiles,
                          [activePad]: { ...padProfile, offsetTopMm: Number(e.target.value) || 0 },
                        },
                      })
                    }
                  />
                </FormField>
                <FormField label="Offset Bottom (mm)">
                  <Input
                    type="number"
                    value={padProfile.offsetBottomMm}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prePrintedProfiles: {
                          ...draft.prePrintedProfiles,
                          [activePad]: { ...padProfile, offsetBottomMm: Number(e.target.value) || 0 },
                        },
                      })
                    }
                  />
                </FormField>
                <FormField label="Offset Left (mm)">
                  <Input
                    type="number"
                    value={padProfile.offsetLeftMm}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prePrintedProfiles: {
                          ...draft.prePrintedProfiles,
                          [activePad]: { ...padProfile, offsetLeftMm: Number(e.target.value) || 0 },
                        },
                      })
                    }
                  />
                </FormField>
                <FormField label="Offset Right (mm)">
                  <Input
                    type="number"
                    value={padProfile.offsetRightMm}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prePrintedProfiles: {
                          ...draft.prePrintedProfiles,
                          [activePad]: { ...padProfile, offsetRightMm: Number(e.target.value) || 0 },
                        },
                      })
                    }
                  />
                </FormField>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#112420]">
                <input
                  type="checkbox"
                  checked={padProfile.showReferenceNote}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      prePrintedProfiles: {
                        ...draft.prePrintedProfiles,
                        [activePad]: { ...padProfile, showReferenceNote: e.target.checked },
                      },
                    })
                  }
                />
                Show subtle document reference number in header zone
              </label>
            </div>

            <div className="overflow-auto rounded-xl border border-[#e5e9ec] bg-[#e9eeec] p-4 xl:col-span-7">
              <div style={{ transform: "scale(0.62)", transformOrigin: "top center", height: "190mm" }}>
                <AlignmentTestSheet
                  profileLabel={PRE_PRINTED_PROFILE_LABELS[activePad]}
                  headerMm={padProfile.headerMm}
                  footerMm={padProfile.footerMm}
                  offsetTopMm={padProfile.offsetTopMm}
                  offsetBottomMm={padProfile.offsetBottomMm}
                  offsetLeftMm={padProfile.offsetLeftMm}
                  offsetRightMm={padProfile.offsetRightMm}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Print-only alignment test sheet */}
      {tab === "preprinted" && (
        <div className="phase9-print-container hidden print:block">
          <AlignmentTestSheet
            profileLabel={PRE_PRINTED_PROFILE_LABELS[activePad]}
            headerMm={padProfile.headerMm}
            footerMm={padProfile.footerMm}
            offsetTopMm={padProfile.offsetTopMm}
            offsetBottomMm={padProfile.offsetBottomMm}
            offsetLeftMm={padProfile.offsetLeftMm}
            offsetRightMm={padProfile.offsetRightMm}
          />
        </div>
      )}
    </div>
  );
}
