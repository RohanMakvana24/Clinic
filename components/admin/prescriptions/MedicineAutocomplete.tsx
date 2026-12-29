"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Plus, Search, Star, X } from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  FormField,
  Input,
  Select,
  SideDrawer,
  Textarea,
} from "@/components/admin/ui";
import { FORMULATION_OPTIONS, MEDICINE_CATEGORIES } from "@/lib/admin-rx";
import type { MedicineCatalogEntry, MedicineCategory } from "@/lib/admin-rx-types";

type Props = {
  value: string;
  onChange: (name: string) => void;
  onSelectEntry: (entry: MedicineCatalogEntry) => void;
  placeholder?: string;
  autoFocus?: boolean;
};

export function MedicineAutocomplete({
  value,
  onChange,
  onSelectEntry,
  placeholder = "Search or type medicine name...",
  autoFocus,
}: Props) {
  const { state, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Quick-add drawer form state
  const [newName, setNewName] = useState("");
  const [newGeneric, setNewGeneric] = useState("");
  const [newCategory, setNewCategory] = useState<MedicineCategory>("Homeopathy");
  const [newFormulation, setNewFormulation] = useState("Globules");
  const [newPotencies, setNewPotencies] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newFavourite, setNewFavourite] = useState(true);

  const catalog = useMemo(
    () => (state?.medicineCatalog ?? []).filter((m) => !m.archived),
    [state],
  );

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    const matches = q
      ? catalog.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            (m.genericName?.toLowerCase().includes(q) ?? false) ||
            (m.shortName?.toLowerCase().includes(q) ?? false) ||
            m.category.toLowerCase().includes(q),
        )
      : catalog;

    return [...matches].sort((a, b) => {
      if (a.isFavourite !== b.isFavourite) return a.isFavourite ? -1 : 1;
      const aTime = a.lastUsedAt ?? "";
      const bTime = b.lastUsedAt ?? "";
      if (aTime !== bTime) return aTime < bTime ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
  }, [catalog, value]);

  const options = useMemo(() => filtered.slice(0, 14), [filtered]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function openQuickAdd() {
    setNewName(value.trim());
    setNewGeneric("");
    setNewCategory("Homeopathy");
    setNewFormulation("Globules");
    setNewPotencies("");
    setNewDescription("");
    setNewFavourite(true);
    setOpen(false);
    setDrawerOpen(true);
  }

  function handleSaveNewMedicine() {
    const trimmed = newName.trim();
    if (!trimmed) {
      notify("Medicine name is required.", "error");
      return;
    }
    const existingIds = (state?.medicineCatalog ?? []).map((m) => m.id);
    let maxNum = 0;
    for (const id of existingIds) {
      const match = /^MED-(\d+)$/.exec(id);
      if (match) maxNum = Math.max(maxNum, Number(match[1]));
    }
    const nowIso = new Date().toISOString();
    const entry: MedicineCatalogEntry = {
      id: `MED-${String(maxNum + 1).padStart(5, "0")}`,
      name: trimmed,
      genericName: newGeneric.trim() || undefined,
      category: newCategory,
      formulation: newFormulation,
      potencies: newPotencies
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      description: newDescription.trim() || undefined,
      isFavourite: newFavourite,
      archived: false,
      lastUsedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    actions.saveMedicineCatalogEntry(entry);
    onSelectEntry(entry);
    setDrawerOpen(false);
    notify(`Added "${entry.name}" to your medicine library.`);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      setHighlightIdx(0);
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(options.length - 1, prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === "Enter") {
      if (options[highlightIdx]) {
        e.preventDefault();
        onSelectEntry(options[highlightIdx]);
        setOpen(false);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8a979e]" />
        <input
          type="text"
          value={value}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setHighlightIdx(0);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setHighlightIdx(0);
          }}
          onKeyDown={handleKeyDown}
          aria-label="Medicine name"
          className="h-9 w-full rounded-[9px] border border-[#dce3e7] bg-white pl-8 pr-7 text-[13px] font-medium text-[#111e24] placeholder:text-[#8a979e] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(true);
              setHighlightIdx(0);
            }}
            aria-label="Clear medicine search"
            className="absolute right-2 rounded p-0.5 text-[#8a979e] hover:bg-[#f0f4f5] hover:text-[#111e24]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-[12px] border border-[#dce3e7] bg-white shadow-[0_14px_34px_rgba(15,35,40,0.14)]">
          <div className="max-h-64 overflow-y-auto p-1">
            {options.length > 0 ? (
              options.map((entry, idx) => {
                const active = idx === highlightIdx;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onClick={() => {
                      onSelectEntry(entry);
                      setOpen(false);
                    }}
                    className={`flex w-full items-start justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left transition ${
                      active ? "bg-[#eaf5f3] text-[#0c4f49]" : "hover:bg-[#f5f8f9]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {entry.isFavourite && (
                          <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
                        )}
                        {!entry.isFavourite && entry.lastUsedAt && (
                          <Clock className="h-3 w-3 shrink-0 text-[#8a979e]" />
                        )}
                        <span className="truncate text-[13px] font-semibold text-[#111e24]">
                          {entry.name}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#64747d]">
                        {entry.category} · {entry.formulation}
                        {entry.genericName ? ` · ${entry.genericName}` : ""}
                      </p>
                    </div>
                    {entry.potencies.length > 0 && (
                      <span className="shrink-0 rounded bg-[#f0f4f5] px-1.5 py-0.5 text-[10px] font-medium text-[#475861]">
                        {entry.potencies.slice(0, 3).join(", ")}
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-3 text-center text-[12px] text-[#64747d]">
                No library matches for &ldquo;{value.trim()}&rdquo;. You can keep it as a custom manual entry.
              </div>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-[#e5e9ec] bg-[#f8fafb] px-2.5 py-1.5">
            <span className="text-[11px] text-[#64747d]">
              {value.trim() ? "Manual entry kept as typed" : "Use ↑↓ Enter to select"}
            </span>
            <button
              type="button"
              onClick={openQuickAdd}
              className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1 text-[11px] font-semibold text-[#0f766e] hover:bg-[#e7f4f2]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add New Medicine
            </button>
          </div>
        </div>
      )}

      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Add New Medicine to Library"
        description="Save a manual medicine label for reuse. This does not add pharmacy stock or suggest doses."
        widthClass="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveNewMedicine}>Save & Select</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <FormField label="Medicine / Preparation Name" required>
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Demo Medicine G"
            />
          </FormField>
          <FormField label="Generic / Alternate Name (Optional)">
            <Input
              value={newGeneric}
              onChange={(e) => setNewGeneric(e.target.value)}
              placeholder="Optional reference name"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category">
              <Select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MedicineCategory)}
              >
                {MEDICINE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Formulation">
              <Select
                value={newFormulation}
                onChange={(e) => setNewFormulation(e.target.value)}
              >
                {FORMULATION_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField
            label="Common Strengths / Potencies (Comma separated)"
            hint="Labels only — you always choose the exact value manually on each prescription."
          >
            <Input
              value={newPotencies}
              onChange={(e) => setNewPotencies(e.target.value)}
              placeholder="e.g. 6C, 30C, 200C"
            />
          </FormField>
          <FormField label="Description / Reference Note">
            <Textarea
              rows={2}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Optional library note"
            />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#33464f]">
            <input
              type="checkbox"
              checked={newFavourite}
              onChange={(e) => setNewFavourite(e.target.checked)}
              className="h-4 w-4 rounded border-[#cbd5da] text-[#0f766e] focus:ring-[#0f766e]"
            />
            Pin to favourite medicines
          </label>
        </div>
      </SideDrawer>
    </div>
  );
}
