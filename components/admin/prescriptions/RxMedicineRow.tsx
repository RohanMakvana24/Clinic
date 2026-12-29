"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Star,
  Trash2,
} from "lucide-react";
import { Input, Select, Textarea } from "@/components/admin/ui";
import { MedicineAutocomplete } from "./MedicineAutocomplete";
import {
  DOSAGE_UNIT_OPTIONS,
  DURATION_UNITS,
  FORMULATION_OPTIONS,
  hasTimingConflict,
  INSTRUCTION_LANGUAGES,
  MULTILINGUAL_LABELS,
  POTENCY_SCALES,
  TIMING_RELATIONS,
} from "@/lib/admin-rx";
import type {
  DurationUnit,
  InstructionLanguage,
  MedicineCatalogEntry,
  PotencyScale,
  RxLineItem,
  TimingRelation,
} from "@/lib/admin-rx-types";

type Props = {
  item: RxLineItem;
  index: number;
  total: number;
  isDuplicate: boolean;
  isFavourite: boolean;
  onChange: (next: RxLineItem) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onToggleFavourite: () => void;
  onSaveAsReusable: () => void;
};

export function RxMedicineRow({
  item,
  index,
  total,
  isDuplicate,
  isFavourite,
  onChange,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onRemove,
  onToggleFavourite,
  onSaveAsReusable,
}: Props) {
  const conflict = hasTimingConflict(item);
  const langLabels = MULTILINGUAL_LABELS[item.instructionLanguage || "English"];

  function handleSelectCatalog(entry: MedicineCatalogEntry) {
    onChange({
      ...item,
      medicineId: entry.id,
      medicineName: entry.name,
      genericName: entry.genericName,
      category: entry.category,
      formulation: entry.formulation || item.formulation,
      isHomeopathyMode:
        entry.category === "Homeopathy" ||
        entry.category === "Biochemic" ||
        entry.category === "Mother Tincture",
    });
  }

  return (
    <div
      className={`rounded-[12px] border bg-white p-3.5 transition ${
        conflict || isDuplicate
          ? "border-amber-300 bg-amber-50/20"
          : "border-[#dce3e7]"
      }`}
    >
      {/* Top Row: Index, Name, Homeopathy Toggle & Row Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#e7f4f2] text-[12px] font-bold text-[#0c4f49]">
          {index + 1}
        </span>

        <div className="min-w-[210px] flex-1">
          <MedicineAutocomplete
            value={item.medicineName}
            onChange={(medicineName) => onChange({ ...item, medicineName })}
            onSelectEntry={handleSelectCatalog}
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#dce3e7] bg-[#f8fafb] px-2.5 py-1.5 text-[11px] font-semibold text-[#33464f]">
          <input
            type="checkbox"
            checked={Boolean(item.isHomeopathyMode)}
            onChange={(e) =>
              onChange({ ...item, isHomeopathyMode: e.target.checked })
            }
            className="h-3.5 w-3.5 rounded border-[#cbd5da] text-[#0f766e]"
          />
          Homeopathy
        </label>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={onMoveUp}
            title="Move up"
            className="rounded-md p-1.5 text-[#64747d] hover:bg-[#f0f4f5] hover:text-[#111e24] disabled:opacity-35"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={onMoveDown}
            title="Move down"
            className="rounded-md p-1.5 text-[#64747d] hover:bg-[#f0f4f5] hover:text-[#111e24] disabled:opacity-35"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          {item.medicineId && (
            <button
              type="button"
              onClick={onToggleFavourite}
              title={isFavourite ? "Remove favourite" : "Mark favourite"}
              className="rounded-md p-1.5 text-[#64747d] hover:bg-[#f0f4f5]"
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  isFavourite ? "fill-amber-400 text-amber-500" : ""
                }`}
              />
            </button>
          )}
          <button
            type="button"
            onClick={onSaveAsReusable}
            title="Save as reusable entry"
            className="rounded-md p-1.5 text-[#64747d] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate row"
            className="rounded-md p-1.5 text-[#64747d] hover:bg-[#f0f4f5] hover:text-[#111e24]"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            title="Remove medicine"
            className="rounded-md p-1.5 text-[#64747d] hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Duplicate warning */}
      {isDuplicate && (
        <div className="mt-2 flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-[11.5px] font-medium text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Duplicate medicine name in this prescription — please verify manually before finalizing.
        </div>
      )}

      {/* Formulation, Strength/Potency, Dosage, Language */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
            Formulation
          </label>
          <Select
            value={item.formulation}
            onChange={(e) => onChange({ ...item, formulation: e.target.value })}
            className="h-9 text-[12.5px]"
          >
            {FORMULATION_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
            {item.isHomeopathyMode ? "Potency" : "Strength / Potency"}
          </label>
          <Input
            value={item.strengthOrPotency ?? ""}
            onChange={(e) =>
              onChange({ ...item, strengthOrPotency: e.target.value })
            }
            placeholder={item.isHomeopathyMode ? "e.g. 30C / 200CH" : "e.g. 500mg / 5mL"}
            className="h-9 text-[12.5px]"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
              Dose
            </label>
            <Input
              value={item.dosageAmount ?? ""}
              onChange={(e) => onChange({ ...item, dosageAmount: e.target.value })}
              placeholder="e.g. 4"
              className="h-9 text-[12.5px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
              Unit
            </label>
            <Select
              value={item.dosageUnit ?? "Globule"}
              onChange={(e) => onChange({ ...item, dosageUnit: e.target.value })}
              className="h-9 text-[12px]"
            >
              {DOSAGE_UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
            Label Language
          </label>
          <Select
            value={item.instructionLanguage}
            onChange={(e) =>
              onChange({
                ...item,
                instructionLanguage: e.target.value as InstructionLanguage,
              })
            }
            className="h-9 text-[12.5px]"
          >
            {INSTRUCTION_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Optional Homeopathy Details */}
      {item.isHomeopathyMode && (
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 rounded-[9px] border border-[#d8eae7] bg-[#f4faf9] p-2.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#0c4f49]">
              Potency Scale
            </label>
            <Select
              value={item.potencyScale ?? "C"}
              onChange={(e) =>
                onChange({
                  ...item,
                  potencyScale: e.target.value as PotencyScale,
                })
              }
              className="h-8 bg-white text-[12px]"
            >
              {POTENCY_SCALES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#0c4f49]">
              Preparation
            </label>
            <Input
              value={item.preparationType ?? ""}
              onChange={(e) =>
                onChange({ ...item, preparationType: e.target.value })
              }
              placeholder="e.g. Globules / Drops / Dilution"
              className="h-8 bg-white text-[12px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#0c4f49]">
              Repetition Note
            </label>
            <Input
              value={item.repetitionInstructions ?? ""}
              onChange={(e) =>
                onChange({ ...item, repetitionInstructions: e.target.value })
              }
              placeholder="Manual repetition note"
              className="h-8 bg-white text-[12px]"
            />
          </div>
        </div>
      )}

      {/* Structured Morning / Afternoon / Evening / Night Timing */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["morning", langLabels.morning],
            ["afternoon", langLabels.afternoon],
            ["evening", langLabels.evening],
            ["night", langLabels.night],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <label className="mb-1 block text-[10.5px] font-semibold text-[#475861]">
              {label}
            </label>
            <Input
              value={item.structuredTiming[key] ?? ""}
              onChange={(e) =>
                onChange({
                  ...item,
                  timingReviewed: false,
                  structuredTiming: {
                    ...item.structuredTiming,
                    [key]: e.target.value,
                  },
                })
              }
              placeholder="—"
              className="h-8 text-[12.5px]"
            />
          </div>
        ))}
      </div>

      {/* Relation, Duration, Quantity, Route */}
      <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
            Meal Relation
          </label>
          <Select
            value={item.timingRelation ?? ""}
            onChange={(e) =>
              onChange({
                ...item,
                timingRelation: e.target.value as TimingRelation,
              })
            }
            className="h-9 text-[12.5px]"
          >
            {TIMING_RELATIONS.map((rel) => (
              <option key={rel || "none"} value={rel}>
                {rel || "Select relation"}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
              Duration
            </label>
            <Input
              value={item.durationValue ?? ""}
              onChange={(e) =>
                onChange({ ...item, durationValue: e.target.value })
              }
              placeholder="e.g. 7"
              className="h-9 text-[12.5px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
              Unit
            </label>
            <Select
              value={item.durationUnit}
              onChange={(e) =>
                onChange({
                  ...item,
                  durationUnit: e.target.value as DurationUnit,
                })
              }
              className="h-9 text-[12px]"
            >
              {DURATION_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
              Qty
            </label>
            <Input
              value={item.quantity ?? ""}
              onChange={(e) => onChange({ ...item, quantity: e.target.value })}
              placeholder="Opt."
              className="h-9 text-[12.5px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
              Unit
            </label>
            <Input
              value={item.quantityUnit ?? ""}
              onChange={(e) =>
                onChange({ ...item, quantityUnit: e.target.value })
              }
              placeholder="Bottle"
              className="h-9 text-[12.5px]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
            Route
          </label>
          <Input
            value={item.route ?? ""}
            onChange={(e) => onChange({ ...item, route: e.target.value })}
            placeholder="Oral / Topical"
            className="h-9 text-[12.5px]"
          />
        </div>
      </div>

      {/* Custom Instructions & Remarks */}
      <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
            Custom Instructions (Printed)
          </label>
          <Textarea
            rows={1}
            value={item.customInstructions ?? ""}
            onChange={(e) =>
              onChange({
                ...item,
                timingReviewed: false,
                customInstructions: e.target.value,
              })
            }
            placeholder="Optional free-text timing or administration instructions"
            className="min-h-[36px] text-[12.5px]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
            Patient-Visible Remarks
          </label>
          <Textarea
            rows={1}
            value={item.remarks ?? ""}
            onChange={(e) => onChange({ ...item, remarks: e.target.value })}
            placeholder="Optional short note shown on prescription"
            className="min-h-[36px] text-[12.5px]"
          />
        </div>
      </div>

      {conflict && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11.5px] text-amber-900">
          <span className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Both structured timing and custom instructions are entered. Please verify consistency.
          </span>
          <button
            type="button"
            onClick={() => onChange({ ...item, timingReviewed: true })}
            className="rounded bg-amber-200/70 px-2 py-0.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-200"
          >
            Mark Reviewed
          </button>
        </div>
      )}
    </div>
  );
}
