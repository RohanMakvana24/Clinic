"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Redo2,
  Save,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { GeneratedDocumentSheet } from "@/components/admin/documents/GeneratedDocumentSheet";
import {
  Button,
  FormField,
  Input,
  Select,
  Tabs,
} from "@/components/admin/ui";
import {
  getExtendedPaperMm,
  getPrintableAreaMm,
  TYPOGRAPHY_PRESETS,
} from "@/lib/admin-documents";
import type {
  CustomPrintTemplate,
  DocumentLanguage,
  ExtendedPaperSize,
  GeneratedDocument,
  LetterheadLayoutMode,
  TypographyConfig,
  TypographyPreset,
} from "@/lib/admin-documents-types";
import {
  deleteClinicLogoBlob,
  saveClinicLogoBlob,
  upsertCustomPrintTemplate,
  validateLogoFile,
} from "@/lib/admin-print-assets";

type Props = {
  open: boolean;
  template: CustomPrintTemplate | null;
  onClose: () => void;
  onSaved?: (tpl: CustomPrintTemplate) => void;
};

const SAMPLE_PREVIEW_DOC: GeneratedDocument = {
  id: "SAMPLE",
  documentNumber: "CERT-2026-00099",
  category: "medical_certificate",
  type: "general_medical_certificate",
  title: "General Medical Certificate (Preview)",
  status: "Finalized",
  language: "en",
  patientId: "PAT-DEMO",
  patientName: "Sample Patient Name",
  issueDate: "2026-12-29",
  issueTime: "10:30",
  doctorName: "Dr. Vijay J. Sagar",
  doctorDegree: "BHMS",
  fields: {
    addressedTo: "Whom It May Concern",
    purpose: "Template layout preview",
    clinicalStatement:
      "This preview demonstrates spacing, typography, header layout, margins, and signature space.",
    remarks: "Placeholder preview text only.",
  },
  paperSize: "A4",
  orientation: "portrait",
  margins: { top: 12, right: 14, bottom: 12, left: 14 },
  reviewedByDoctor: true,
  version: 1,
  revisions: [],
  isDemoWatermarkRequired: true,
  activity: [],
  createdAt: "",
  updatedAt: "",
  printCount: 0,
};

export function LetterheadDesignerDrawer({ open, template, onClose, onSaved }: Props) {
  const { notify } = useAdminActions();
  const fileRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"letterhead" | "paper" | "typography" | "sections">("letterhead");
  const [draft, setDraft] = useState<CustomPrintTemplate | null>(template);
  const [historyPast, setHistoryPast] = useState<CustomPrintTemplate[]>([]);
  const [historyFuture, setHistoryFuture] = useState<CustomPrintTemplate[]>([]);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [prevTemplateId, setPrevTemplateId] = useState<string | null>(template?.id ?? null);
  if (template && template.id !== prevTemplateId) {
    setPrevTemplateId(template.id);
    setDraft(template);
    setHistoryPast([]);
    setHistoryFuture([]);
  }

  const dims = useMemo(() => {
    if (!draft) return { widthMm: 210, heightMm: 297 };
    return getExtendedPaperMm(
      draft.paperSize,
      draft.orientation,
      draft.customWidthMm,
      draft.customHeightMm,
    );
  }, [draft]);

  const printable = useMemo(() => {
    if (!draft) return { widthMm: 182, heightMm: 273, warning: undefined as string | undefined };
    return getPrintableAreaMm(dims.widthMm, dims.heightMm, draft.margins);
  }, [dims.heightMm, dims.widthMm, draft]);

  if (!open || !draft) return null;

  const commit = (next: CustomPrintTemplate) => {
    setHistoryPast((prev) => [...prev.slice(-19), draft]);
    setHistoryFuture([]);
    setDraft(next);
  };

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [draft, ...prev.slice(0, 19)]);
    setDraft(previous);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-19), draft]);
    setDraft(next);
  };

  const updateLetterhead = <K extends keyof CustomPrintTemplate["letterhead"]>(
    key: K,
    value: CustomPrintTemplate["letterhead"][K],
  ) => {
    commit({
      ...draft,
      letterhead: { ...draft.letterhead, [key]: value },
    });
  };

  const updateTypography = <K extends keyof TypographyConfig>(
    key: K,
    value: TypographyConfig[K],
  ) => {
    commit({
      ...draft,
      typography: { ...draft.typography, [key]: value },
    });
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    const err = validateLogoFile(file);
    if (err) {
      notify(err, "error");
      return;
    }
    setUploadingLogo(true);
    try {
      const { blobKey } = await saveClinicLogoBlob(file, "clinic-logo-primary");
      commit({
        ...draft,
        letterhead: {
          ...draft.letterhead,
          showLogo: true,
          useCustomLogo: true,
          logoBlobKey: blobKey,
        },
      });
      notify("Clinic logo saved securely in browser IndexedDB.", "success");
    } catch {
      notify("Failed to store logo image in IndexedDB.", "error");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    await deleteClinicLogoBlob(draft.letterhead.logoBlobKey || "clinic-logo-primary");
    commit({
      ...draft,
      letterhead: {
        ...draft.letterhead,
        useCustomLogo: false,
        logoBlobKey: undefined,
      },
    });
    notify("Custom logo removed.", "info");
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const sorted = [...draft.sections].sort((a, b) => a.order - b.order);
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const copy = [...sorted];
    const tmp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = tmp;
    commit({
      ...draft,
      sections: copy.map((s, idx) => ({ ...s, order: idx + 1 })),
    });
  };

  const handleSave = () => {
    if (!draft.name.trim()) {
      notify("Template name cannot be empty.", "error");
      return;
    }
    upsertCustomPrintTemplate(draft);
    notify(`Saved template "${draft.name}".`, "success");
    onSaved?.(draft);
    onClose();
  };

  const previewDoc: GeneratedDocument = {
    ...SAMPLE_PREVIEW_DOC,
    language: draft.language,
    paperSize: draft.paperSize,
    orientation: draft.orientation,
    margins: draft.margins,
    isDemoWatermarkRequired: draft.category === "certificates",
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#f4f7f6]">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dde4e2] bg-white px-5 py-3 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-[#112420]">Letterhead & Template Designer</h2>
          <p className="text-xs text-[#5a696c]">
            {draft.name} · {draft.paperSize} ({dims.widthMm} × {dims.heightMm} mm) · v{draft.version}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={Undo2}
            disabled={historyPast.length === 0}
            onClick={handleUndo}
          >
            Undo
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={Redo2}
            disabled={historyFuture.length === 0}
            onClick={handleRedo}
          >
            Redo
          </Button>
          <Button size="sm" icon={Save} onClick={handleSave}>
            Save Template
          </Button>
          <Button variant="ghost" size="sm" icon={X} onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* Split Screen Workspace */}
      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Left Controls */}
        <div className="flex flex-col overflow-y-auto border-r border-[#dde4e2] bg-white p-5 lg:col-span-5">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Template Name" required>
              <Input value={draft.name} onChange={(e) => commit({ ...draft, name: e.target.value })} />
            </FormField>
            <FormField label="Default Language">
              <Select
                value={draft.language}
                onChange={(e) => commit({ ...draft, language: e.target.value as DocumentLanguage })}
                options={[
                  { value: "en", label: "English" },
                  { value: "gu", label: "Gujarati (ગુજરાતી)" },
                  { value: "hi", label: "Hindi (हिन्दी)" },
                ]}
              />
            </FormField>
          </div>

          <Tabs
            activeId={tab}
            onChange={(v) => setTab(v as typeof tab)}
            items={[
              { id: "letterhead", label: "Letterhead" },
              { id: "paper", label: "Paper & mm" },
              { id: "typography", label: "Typography" },
              { id: "sections", label: "Sections" },
            ]}
          />

          <div className="mt-4 space-y-4">
            {tab === "letterhead" && (
              <>
                <FormField label="Layout Style">
                  <Select
                    value={draft.letterhead.layoutMode}
                    onChange={(e) => updateLetterhead("layoutMode", e.target.value as LetterheadLayoutMode)}
                    options={[
                      { value: "logo_left", label: "Logo Left + Doctor Right" },
                      { value: "centered", label: "Centered Clinic Header" },
                      { value: "doctor_left", label: "Doctor Left + Logo Right" },
                      { value: "minimal_text", label: "Minimal Text Header" },
                      { value: "full_width", label: "Full-Width Accent Band" },
                      { value: "pre_printed", label: "Pre-Printed Letterhead Pad" },
                    ]}
                  />
                </FormField>

                {/* IndexedDB Logo Upload */}
                <div className="rounded-xl border border-[#e5e9ec] bg-[#f8fbfa] p-3">
                  <p className="text-xs font-semibold text-[#112420]">Clinic Logo (Stored in IndexedDB)</p>
                  <p className="mt-0.5 text-[11px] text-[#5a696c]">
                    PNG, JPG, or WebP up to 2 MB. Stored locally in IndexedDB — never bloated into localStorage.
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        void handleLogoUpload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={Upload}
                      disabled={uploadingLogo}
                      onClick={() => fileRef.current?.click()}
                    >
                      {uploadingLogo ? "Uploading..." : "Upload Logo"}
                    </Button>
                    {draft.letterhead.useCustomLogo && (
                      <Button variant="ghost" size="sm" icon={Trash2} onClick={() => void handleRemoveLogo()}>
                        Remove
                      </Button>
                    )}
                    <label className="ml-auto flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={draft.letterhead.showLogo}
                        onChange={(e) => updateLetterhead("showLogo", e.target.checked)}
                      />
                      Show Logo
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Clinic Name (EN)">
                    <Input value={draft.letterhead.clinicName} onChange={(e) => updateLetterhead("clinicName", e.target.value)} />
                  </FormField>
                  <FormField label="Clinic Name (GU)">
                    <Input value={draft.letterhead.clinicNameGu} onChange={(e) => updateLetterhead("clinicNameGu", e.target.value)} />
                  </FormField>
                  <FormField label="Doctor Name">
                    <Input value={draft.letterhead.doctorName} onChange={(e) => updateLetterhead("doctorName", e.target.value)} />
                  </FormField>
                  <FormField label="Qualification">
                    <Input value={draft.letterhead.qualification} onChange={(e) => updateLetterhead("qualification", e.target.value)} />
                  </FormField>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Accent Color">
                    <Input
                      type="color"
                      value={draft.letterhead.accentColor}
                      onChange={(e) => updateLetterhead("accentColor", e.target.value)}
                    />
                  </FormField>
                  <FormField label="Header Divider Style">
                    <Select
                      value={draft.letterhead.borderStyle}
                      onChange={(e) =>
                        updateLetterhead("borderStyle", e.target.value as CustomPrintTemplate["letterhead"]["borderStyle"])
                      }
                      options={[
                        { value: "solid", label: "Solid Line" },
                        { value: "double", label: "Double Line" },
                        { value: "subtle", label: "Subtle Grey" },
                        { value: "none", label: "None" },
                      ]}
                    />
                  </FormField>
                </div>

                <FormField label="Blank Signature Label">
                  <Input
                    value={draft.letterhead.signatureLabel}
                    onChange={(e) => updateLetterhead("signatureLabel", e.target.value)}
                  />
                </FormField>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 rounded border border-[#e5e9ec] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={draft.letterhead.showSignatureSpace}
                      onChange={(e) => updateLetterhead("showSignatureSpace", e.target.checked)}
                    />
                    Blank signature space
                  </label>
                  <label className="flex items-center gap-2 rounded border border-[#e5e9ec] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={draft.letterhead.showDocumentRefQr}
                      onChange={(e) => updateLetterhead("showDocumentRefQr", e.target.checked)}
                    />
                    Opaque QR ref
                  </label>
                  <label className="flex items-center gap-2 rounded border border-[#e5e9ec] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={draft.letterhead.showDocumentBarcode}
                      onChange={(e) => updateLetterhead("showDocumentBarcode", e.target.checked)}
                    />
                    Document barcode
                  </label>
                  <label className="flex items-center gap-2 rounded border border-[#e5e9ec] px-2.5 py-2">
                    <input
                      type="checkbox"
                      checked={draft.letterhead.showPageNumbers}
                      onChange={(e) => updateLetterhead("showPageNumbers", e.target.checked)}
                    />
                    Page numbers
                  </label>
                </div>
              </>
            )}

            {tab === "paper" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Paper Size">
                    <Select
                      value={draft.paperSize}
                      onChange={(e) => commit({ ...draft, paperSize: e.target.value as ExtendedPaperSize })}
                      options={[
                        { value: "A4", label: "A4 (210 × 297 mm)" },
                        { value: "A5", label: "A5 (148 × 210 mm)" },
                        { value: "A6", label: "A6 (105 × 148 mm)" },
                        { value: "THERMAL_80", label: "80mm Thermal Roll" },
                        { value: "THERMAL_58", label: "58mm Thermal Roll" },
                        { value: "CARD_CR80", label: "CR80 ID Card" },
                        { value: "CUSTOM", label: "Custom mm" },
                      ]}
                    />
                  </FormField>
                  <FormField label="Orientation">
                    <Select
                      value={draft.orientation}
                      onChange={(e) => commit({ ...draft, orientation: e.target.value as "portrait" | "landscape" })}
                      options={[
                        { value: "portrait", label: "Portrait" },
                        { value: "landscape", label: "Landscape" },
                      ]}
                    />
                  </FormField>
                </div>

                {draft.paperSize === "CUSTOM" && (
                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="Custom Width (mm)">
                      <Input
                        type="number"
                        value={draft.customWidthMm ?? 210}
                        onChange={(e) => commit({ ...draft, customWidthMm: Number(e.target.value) || 210 })}
                      />
                    </FormField>
                    <FormField label="Custom Height (mm)">
                      <Input
                        type="number"
                        value={draft.customHeightMm ?? 297}
                        onChange={(e) => commit({ ...draft, customHeightMm: Number(e.target.value) || 297 })}
                      />
                    </FormField>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-2">
                  {(["top", "right", "bottom", "left"] as const).map((side) => (
                    <FormField key={side} label={`Margin ${side} (mm)`}>
                      <Input
                        type="number"
                        min={0}
                        max={60}
                        value={draft.margins[side]}
                        onChange={(e) =>
                          commit({
                            ...draft,
                            margins: { ...draft.margins, [side]: Number(e.target.value) || 0 },
                          })
                        }
                      />
                    </FormField>
                  ))}
                </div>

                <div className="rounded-lg border border-[#d6e4df] bg-[#f4faf7] p-3 text-xs text-[#0f2e26]">
                  Printable area: <strong>{printable.widthMm} × {printable.heightMm} mm</strong>
                  {printable.warning && <p className="mt-1 font-semibold text-amber-800">{printable.warning}</p>}
                </div>

                <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/40 p-3">
                  <p className="text-xs font-semibold text-amber-900">Pre-Printed Letterhead Offsets (mm)</p>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField label="Header Reserve (mm)">
                      <Input
                        type="number"
                        value={draft.letterhead.prePrintedHeaderMm}
                        onChange={(e) => updateLetterhead("prePrintedHeaderMm", Number(e.target.value) || 0)}
                      />
                    </FormField>
                    <FormField label="Footer Reserve (mm)">
                      <Input
                        type="number"
                        value={draft.letterhead.prePrintedFooterMm}
                        onChange={(e) => updateLetterhead("prePrintedFooterMm", Number(e.target.value) || 0)}
                      />
                    </FormField>
                    <FormField label="Offset Top (mm)">
                      <Input
                        type="number"
                        value={draft.letterhead.offsetTopMm}
                        onChange={(e) => updateLetterhead("offsetTopMm", Number(e.target.value) || 0)}
                      />
                    </FormField>
                    <FormField label="Offset Left (mm)">
                      <Input
                        type="number"
                        value={draft.letterhead.offsetLeftMm}
                        onChange={(e) => updateLetterhead("offsetLeftMm", Number(e.target.value) || 0)}
                      />
                    </FormField>
                  </div>
                </div>
              </>
            )}

            {tab === "typography" && (
              <>
                <FormField label="Typography Preset">
                  <Select
                    value={draft.typography.preset}
                    onChange={(e) => {
                      const preset = e.target.value as TypographyPreset;
                      commit({ ...draft, typography: { ...TYPOGRAPHY_PRESETS[preset], colorMode: draft.typography.colorMode } });
                    }}
                    options={[
                      { value: "compact", label: "Compact" },
                      { value: "standard", label: "Standard" },
                      { value: "large", label: "Large (High Readability)" },
                    ]}
                  />
                </FormField>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Font Family (Unicode)">
                    <Select
                      value={draft.typography.fontFamily}
                      onChange={(e) => updateTypography("fontFamily", e.target.value as TypographyConfig["fontFamily"])}
                      options={[
                        { value: "system", label: "System Sans" },
                        { value: "noto", label: "Noto Sans (EN/GU/HI)" },
                        { value: "serif", label: "Classic Serif" },
                        { value: "mono", label: "Monospace" },
                      ]}
                    />
                  </FormField>
                  <FormField label="Color Mode">
                    <Select
                      value={draft.typography.colorMode}
                      onChange={(e) => updateTypography("colorMode", e.target.value as "color" | "monochrome")}
                      options={[
                        { value: "color", label: "Color" },
                        { value: "monochrome", label: "Monochrome (B&W)" },
                      ]}
                    />
                  </FormField>
                  <FormField label="Body Font Size (pt)">
                    <Input
                      type="number"
                      step={0.5}
                      value={draft.typography.bodySizePt}
                      onChange={(e) => updateTypography("bodySizePt", Number(e.target.value) || 10)}
                    />
                  </FormField>
                  <FormField label="Line Height">
                    <Input
                      type="number"
                      step={0.1}
                      value={draft.typography.lineHeight}
                      onChange={(e) => updateTypography("lineHeight", Number(e.target.value) || 1.45)}
                    />
                  </FormField>
                </div>
              </>
            )}

            {tab === "sections" && (
              <div className="space-y-2">
                <p className="text-xs text-[#5a696c]">
                  Toggle visibility and use keyboard-friendly Up/Down buttons to reorder sections.
                </p>
                {[...draft.sections]
                  .sort((a, b) => a.order - b.order)
                  .map((sec, idx, arr) => (
                    <div
                      key={sec.id}
                      className="flex items-center justify-between rounded-lg border border-[#e5e9ec] px-3 py-2 text-xs"
                    >
                      <label className="flex items-center gap-2 font-medium text-[#112420]">
                        <input
                          type="checkbox"
                          checked={sec.visible}
                          onChange={(e) => {
                            commit({
                              ...draft,
                              sections: draft.sections.map((s) =>
                                s.id === sec.id ? { ...s, visible: e.target.checked } : s,
                              ),
                            });
                          }}
                        />
                        {sec.label}
                      </label>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          aria-label={`Move ${sec.label} up`}
                          icon={ArrowUp}
                        >
                          Up
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={idx === arr.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          aria-label={`Move ${sec.label} down`}
                          icon={ArrowDown}
                        >
                          Down
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Live Preview */}
        <div className="overflow-auto bg-[#e6ecea] p-6 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between text-xs text-[#4d5c60]">
            <span>Live WYSIWYG Preview · {draft.paperSize} ({draft.orientation})</span>
            <span>Blank signature space only (no forged seals)</span>
          </div>
          <GeneratedDocumentSheet
            document={previewDoc}
            templateOverride={draft}
            showPrePrintedGuides={draft.letterhead.layoutMode === "pre_printed"}
            scale={draft.paperSize === "A4" ? 0.68 : 0.9}
          />
        </div>
      </div>
    </div>
  );
}
