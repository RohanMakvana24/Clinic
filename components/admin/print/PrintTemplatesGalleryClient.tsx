"use client";

import {
  CalendarCheck2,
  Check,
  Clock,
  CreditCard,
  Eye,
  FileSpreadsheet,
  FileText,
  Printer,
  ReceiptText,
  RotateCcw,
  Settings2,
  Star,
  Stethoscope,
  Ticket,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  FormField,
  Input,
  SearchableSelect,
  Select,
  SideDrawer,
  Skeleton,
} from "@/components/admin/ui";
import {
  MARGIN_PRESETS,
  PAPER_SIZE_LABELS,
  PRINT_TEMPLATE_META,
  resetTemplatePreference,
  setDefaultPrintTemplate,
  updateTemplatePreference,
  usePrintPreferences,
  type FontScale,
  type HeaderAlign,
  type PaperSize,
  type PrintDocType,
  type PrintTemplateConfig,
} from "@/lib/admin-print";

const TEMPLATE_ICONS: Record<
  Exclude<PrintDocType, "patient-list" | "daily-register">,
  typeof CreditCard
> = {
  "id-card": CreditCard,
  "registration-slip": ReceiptText,
  "token-slip": Ticket,
  "appointment-request-slip": Clock,
  "appointment-slip": CalendarCheck2,
  "registration-form": FileSpreadsheet,
  "case-paper": Stethoscope,
  "patient-summary": FileText,
};

function TemplateMiniThumbnail({
  id,
  config,
}: {
  id: Exclude<PrintDocType, "patient-list" | "daily-register">;
  config: PrintTemplateConfig;
}) {
  const mono = config.colorMode === "monochrome";
  const accent = mono ? "#222222" : "#046c4b";
  const soft = mono ? "#efefef" : "#edf6f2";

  if (id === "id-card") {
    return (
      <div className="flex h-full items-center justify-center gap-2 p-3">
        <div className="h-[68px] w-[108px] overflow-hidden rounded-md border border-[#cfd8d5] bg-white shadow-xs">
          <div className="h-4 px-2" style={{ backgroundColor: accent }} />
          <div className="flex items-center gap-1.5 p-2">
            <div className="size-6 rounded-sm" style={{ backgroundColor: soft }} />
            <div className="flex-1 space-y-1">
              <div className="h-1.5 w-3/4 rounded-full bg-[#2c383b]" />
              <div className="h-1 w-1/2 rounded-full bg-[#9aa7a3]" />
            </div>
          </div>
          <div className="mx-2 h-2 border-t border-[#e5e9ec] bg-[repeating-linear-gradient(90deg,#162123_0_1px,transparent_1px_3px)]" />
        </div>
      </div>
    );
  }

  if (
    id === "registration-slip" ||
    id === "token-slip" ||
    id === "appointment-request-slip" ||
    id === "appointment-slip"
  ) {
    return (
      <div className="flex h-full items-center justify-center p-3">
        <div className="flex h-[112px] w-[68px] flex-col justify-between rounded border border-dashed border-[#b9c5c1] bg-white p-2 shadow-xs">
          <div className="space-y-1 text-center">
            <div className="mx-auto size-3 rounded-full" style={{ backgroundColor: accent }} />
            <div className="mx-auto h-1.5 w-10 rounded-full bg-[#2c383b]" />
          </div>
          <div className="space-y-1.5 border-y border-dashed border-[#cbd5d2] py-2">
            <div className="h-1 w-full rounded-full bg-[#cbd5d2]" />
            <div className="h-1 w-4/5 rounded-full bg-[#cbd5d2]" />
            <div className="h-1 w-3/5 rounded-full bg-[#cbd5d2]" />
          </div>
          <div className="h-3 bg-[repeating-linear-gradient(90deg,#162123_0_1px,transparent_1px_2.5px)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full items-center justify-center p-3">
      <div className="flex h-[116px] w-[86px] flex-col rounded border border-[#cfd8d5] bg-white p-2 shadow-xs">
        <div
          className="mb-1.5 flex items-center gap-1 border-b pb-1"
          style={{ borderColor: accent }}
        >
          {config.showLogo && (
            <div className="size-2.5 rounded-full" style={{ backgroundColor: accent }} />
          )}
          <div className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: accent }} />
        </div>
        {id === "case-paper" ? (
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-2 rounded-sm" style={{ backgroundColor: soft }} />
            <div className="border-b border-dashed border-[#cbd5d2]" />
            <div className="border-b border-dashed border-[#cbd5d2]" />
            <div className="border-b border-dashed border-[#cbd5d2]" />
            <div className="border-b border-dashed border-[#cbd5d2]" />
          </div>
        ) : (
          <div className="flex-1 space-y-1.5 pt-1">
            <div className="grid grid-cols-3 gap-1">
              <div className="col-span-2 h-2 rounded-sm" style={{ backgroundColor: soft }} />
              <div className="h-4 rounded-sm border border-dashed border-[#b9c5c1]" />
            </div>
            <div className="h-1 w-full rounded-full bg-[#d5dcdf]" />
            <div className="h-1 w-5/6 rounded-full bg-[#d5dcdf]" />
            <div className="h-1 w-full rounded-full bg-[#d5dcdf]" />
            <div className="h-1 w-2/3 rounded-full bg-[#d5dcdf]" />
          </div>
        )}
        <div className="mt-auto flex justify-end pt-1">
          <div className="h-px w-8 bg-[#647175]" />
        </div>
      </div>
    </div>
  );
}

export function PrintTemplatesGalleryClient() {
  const { state, ready } = useClinicStore();
  const { openPrintCenter, notify } = useAdminActions();
  const prefs = usePrintPreferences();

  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [customizeId, setCustomizeId] = useState<
    Exclude<PrintDocType, "patient-list" | "daily-register"> | null
  >(null);

  const effectivePatientId =
    selectedPatientId || state?.patients[0]?.id || "";

  const patientOptions = useMemo(
    () =>
      (state?.patients ?? []).map((p) => ({
        value: p.id,
        label: p.name,
        sublabel: `${p.id} · ${p.area}`,
      })),
    [state],
  );

  const customizeConfig = customizeId ? prefs.templates[customizeId] : null;
  const customizeMeta = customizeId
    ? PRINT_TEMPLATE_META.find((t) => t.id === customizeId) ?? null
    : null;

  if (!ready || !state) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[270px] rounded-[14px]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-col gap-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#162123]">
            Print Templates
          </h1>
          <p className="mt-1 text-[13px] text-[#647175]">
            Configure clinic letterheads, paper dimensions, pre-printed spacing,
            and launch instant previews for patient documents.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="w-full sm:w-[270px]">
            <SearchableSelect
              value={effectivePatientId}
              onChange={setSelectedPatientId}
              options={patientOptions}
              placeholder="Choose patient for preview..."
            />
          </div>
          <Link
            href="/admin/cases/templates"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[13px] font-medium text-[#162123] hover:bg-[#f6f8fa]"
          >
            <FileText className="size-3.5 text-[#046c4b]" aria-hidden="true" />
            <span>Case Templates</span>
          </Link>
          <Link
            href="/admin/prescriptions/templates"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[13px] font-medium text-[#162123] hover:bg-[#f6f8fa]"
          >
            <FileText className="size-3.5 text-[#046c4b]" aria-hidden="true" />
            <span>Rx Templates</span>
          </Link>
          <Link
            href="/admin/billing/settings"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[13px] font-medium text-[#162123] hover:bg-[#f6f8fa]"
          >
            <ReceiptText className="size-3.5 text-[#046c4b]" aria-hidden="true" />
            <span>Billing Print</span>
          </Link>
          <Button
            icon={Printer}
            onClick={() =>
              openPrintCenter({
                docType: prefs.defaultDocType,
                patientIds: effectivePatientId ? [effectivePatientId] : undefined,
              })
            }
            className="h-9 shrink-0"
          >
            Open Print Center
          </Button>
        </div>
      </header>

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PRINT_TEMPLATE_META.map((meta) => {
          const Icon = TEMPLATE_ICONS[meta.id];
          const cfg = prefs.templates[meta.id];
          const isDefault = prefs.defaultDocType === meta.id;

          return (
            <article
              key={meta.id}
              className={`flex flex-col overflow-hidden rounded-[14px] border bg-white transition-colors ${
                isDefault
                  ? "border-[#046c4b] ring-1 ring-[#046c4b]/15"
                  : "border-[#e5e9ec] hover:border-[#b9d4c9]"
              }`}
            >
              {/* Visual Document Thumbnail */}
              <div className="relative h-[156px] border-b border-[#edf1f2] bg-[#f2f5f7]">
                <TemplateMiniThumbnail id={meta.id} config={cfg} />
                <span className="absolute left-3 top-3 rounded-md border border-[#d5dcdf] bg-white/95 px-2 py-0.5 text-[10.5px] font-semibold text-[#475458]">
                  {meta.tag}
                </span>
                {isDefault && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-[#046c4b] px-2 py-0.5 text-[10.5px] font-semibold text-white">
                    <Star className="size-3 fill-white" aria-hidden="true" />
                    <span>Default</span>
                  </span>
                )}
              </div>

              {/* Meta & Actions */}
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#edf6f2] text-[#046c4b]">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[14.5px] font-semibold text-[#162123]">
                      {meta.title}
                    </h2>
                    <p className="mt-0.5 text-[12px] leading-snug text-[#647175]">
                      {meta.subtitle}
                    </p>
                  </div>
                </div>

                <dl className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#f0f3f4] pt-2.5 text-[11px] text-[#526063]">
                  <span>
                    Paper: <strong>{cfg.paperSize.replace("_", " ")}</strong>
                  </span>
                  <span>
                    Mode: <strong className="capitalize">{cfg.colorMode}</strong>
                  </span>
                  {cfg.prePrintedLetterhead && (
                    <span className="font-medium text-[#046c4b]">
                      Pre-printed pad
                    </span>
                  )}
                </dl>

                <div className="mt-auto flex flex-wrap items-center gap-2 pt-3.5">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Eye}
                    onClick={() =>
                      openPrintCenter({
                        docType: meta.id,
                        patientIds: effectivePatientId
                          ? [effectivePatientId]
                          : undefined,
                      })
                    }
                  >
                    Preview
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Settings2}
                    onClick={() => setCustomizeId(meta.id)}
                  >
                    Customize
                  </Button>
                  <Button
                    size="sm"
                    icon={Printer}
                    onClick={() =>
                      openPrintCenter({
                        docType: meta.id,
                        patientIds: effectivePatientId
                          ? [effectivePatientId]
                          : undefined,
                      })
                    }
                  >
                    Print
                  </Button>
                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        setDefaultPrintTemplate(meta.id);
                        notify(`Set "${meta.title}" as default print template`);
                      }}
                      className="ml-auto inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-[#647175] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                      <span>Set Default</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Template Customization Drawer */}
      {customizeId && customizeConfig && customizeMeta && (
        <SideDrawer
          open={true}
          onClose={() => setCustomizeId(null)}
          title={`Customize — ${customizeMeta.title}`}
          description="Changes save automatically in your browser and apply to all future print previews."
          widthClass="max-w-[440px]"
          footer={
            <div className="flex w-full items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={RotateCcw}
                onClick={() => {
                  resetTemplatePreference(customizeId);
                  notify(`Reset "${customizeMeta.title}" to clinic defaults`, "info");
                }}
              >
                Reset Default
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCustomizeId(null)}
                >
                  Done
                </Button>
                <Button
                  size="sm"
                  icon={Printer}
                  onClick={() => {
                    const target = customizeId;
                    setCustomizeId(null);
                    openPrintCenter({
                      docType: target,
                      patientIds: effectivePatientId
                        ? [effectivePatientId]
                        : undefined,
                    });
                  }}
                >
                  Preview
                </Button>
              </div>
            </div>
          }
        >
          <div className="space-y-4 text-[13px]">
            <FormField label="Default Paper Size" htmlFor="tpl-paper-size">
              <Select
                id="tpl-paper-size"
                value={customizeConfig.paperSize}
                onChange={(e) =>
                  updateTemplatePreference(customizeId, {
                    paperSize: e.target.value as PaperSize,
                  })
                }
                options={customizeMeta.supportedPapers.map((p) => ({
                  value: p,
                  label: PAPER_SIZE_LABELS[p],
                }))}
              />
            </FormField>

            <FormField label="Header Alignment" htmlFor="tpl-header-align">
              <div id="tpl-header-align" className="grid grid-cols-3 gap-2">
                {(["left", "center", "right"] as HeaderAlign[]).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() =>
                      updateTemplatePreference(customizeId, { headerAlign: align })
                    }
                    className={`h-9 cursor-pointer rounded-lg border text-[12.5px] font-medium capitalize ${
                      customizeConfig.headerAlign === align
                        ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                        : "border-[#d5dcdf] bg-white text-[#475458]"
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </FormField>

            <FormField label="Text Size" htmlFor="tpl-font-scale">
              <div id="tpl-font-scale" className="grid grid-cols-3 gap-2">
                {(["compact", "normal", "large"] as FontScale[]).map((fs) => (
                  <button
                    key={fs}
                    type="button"
                    onClick={() =>
                      updateTemplatePreference(customizeId, { fontScale: fs })
                    }
                    className={`h-9 cursor-pointer rounded-lg border text-[12.5px] font-medium capitalize ${
                      customizeConfig.fontScale === fs
                        ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                        : "border-[#d5dcdf] bg-white text-[#475458]"
                    }`}
                  >
                    {fs}
                  </button>
                ))}
              </div>
            </FormField>

            <FormField label="Margin Preset" htmlFor="tpl-margin-preset">
              <Select
                id="tpl-margin-preset"
                value={
                  MARGIN_PRESETS.find(
                    (m) =>
                      m.margins.top === customizeConfig.margins.top &&
                      m.margins.left === customizeConfig.margins.left,
                  )?.id ?? "normal"
                }
                onChange={(e) => {
                  const found = MARGIN_PRESETS.find((m) => m.id === e.target.value);
                  if (found) {
                    updateTemplatePreference(customizeId, {
                      margins: { ...found.margins },
                    });
                  }
                }}
                options={MARGIN_PRESETS.map((m) => ({
                  value: m.id,
                  label: m.label,
                }))}
              />
            </FormField>

            <FormField label="Footer Text" htmlFor="tpl-footer-text">
              <Input
                id="tpl-footer-text"
                value={customizeConfig.footerText}
                onChange={(e) =>
                  updateTemplatePreference(customizeId, {
                    footerText: e.target.value,
                  })
                }
                placeholder="Footer message printed at bottom..."
              />
            </FormField>

            <FormField label="Signature Area Height (mm)" htmlFor="tpl-sig-height">
              <Input
                id="tpl-sig-height"
                type="number"
                min={8}
                max={36}
                value={customizeConfig.signatureSpaceMm}
                onChange={(e) =>
                  updateTemplatePreference(customizeId, {
                    signatureSpaceMm: Math.max(
                      8,
                      Math.min(36, Number(e.target.value) || 16),
                    ),
                  })
                }
              />
            </FormField>

            <div className="space-y-2.5 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={customizeConfig.showLogo}
                  onChange={(e) =>
                    updateTemplatePreference(customizeId, {
                      showLogo: e.target.checked,
                    })
                  }
                  className="admin-checkbox"
                />
                <span className="font-medium text-[#162123]">
                  Show Aastha Clinic logo
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={customizeConfig.showLetterhead}
                  onChange={(e) =>
                    updateTemplatePreference(customizeId, {
                      showLetterhead: e.target.checked,
                    })
                  }
                  className="admin-checkbox"
                />
                <span className="font-medium text-[#162123]">
                  Show clinic letterhead header
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={customizeConfig.prePrintedLetterhead}
                  onChange={(e) =>
                    updateTemplatePreference(customizeId, {
                      prePrintedLetterhead: e.target.checked,
                    })
                  }
                  className="admin-checkbox"
                />
                <span className="font-medium text-[#162123]">
                  Pre-printed letterhead mode
                </span>
              </label>

              {customizeConfig.prePrintedLetterhead && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <FormField label="Top Offset (mm)" htmlFor="tpl-pre-top">
                    <Input
                      id="tpl-pre-top"
                      type="number"
                      min={0}
                      max={80}
                      value={customizeConfig.prePrintedHeaderMm}
                      onChange={(e) =>
                        updateTemplatePreference(customizeId, {
                          prePrintedHeaderMm: Math.max(
                            0,
                            Math.min(80, Number(e.target.value) || 0),
                          ),
                        })
                      }
                    />
                  </FormField>
                  <FormField label="Bottom Offset (mm)" htmlFor="tpl-pre-bottom">
                    <Input
                      id="tpl-pre-bottom"
                      type="number"
                      min={0}
                      max={50}
                      value={customizeConfig.prePrintedFooterMm}
                      onChange={(e) =>
                        updateTemplatePreference(customizeId, {
                          prePrintedFooterMm: Math.max(
                            0,
                            Math.min(50, Number(e.target.value) || 0),
                          ),
                        })
                      }
                    />
                  </FormField>
                </div>
              )}
            </div>
          </div>
        </SideDrawer>
      )}
    </div>
  );
}
