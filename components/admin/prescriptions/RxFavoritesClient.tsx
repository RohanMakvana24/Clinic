"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bookmark,
  Copy,
  FileEdit,
  Languages,
  Pill,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from "@/components/admin/ui";
import {
  FORMULATION_OPTIONS,
  INSTRUCTION_LANGUAGES,
  MEDICINE_CATEGORIES,
} from "@/lib/admin-rx";
import type {
  InstructionLanguage,
  InstructionSnippet,
  InstructionSnippetCategory,
  MedicineCatalogEntry,
  MedicineCategory,
  SavedMedicineEntry,
} from "@/lib/admin-rx-types";

type ActiveTab = "library" | "saved" | "snippets";

const SNIPPET_CATEGORIES: InstructionSnippetCategory[] = [
  "General advice",
  "Dietary advice",
  "Follow-up instructions",
  "Administration instructions",
  "Custom notes",
];

export function RxFavoritesClient() {
  const { state, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [tab, setTab] = useState<ActiveTab>("library");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"" | MedicineCategory>("");
  const [showArchived, setShowArchived] = useState(false);

  // Medicine Modal
  const [medModalOpen, setMedModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<MedicineCatalogEntry | null>(null);
  const [medName, setMedName] = useState("");
  const [medGeneric, setMedGeneric] = useState("");
  const [medCat, setMedCat] = useState<MedicineCategory>("Homeopathy");
  const [medForm, setMedForm] = useState("Globules");
  const [medPotencies, setMedPotencies] = useState("");
  const [medDesc, setMedDesc] = useState("");
  const [medFav, setMedFav] = useState(false);

  // Saved Reusable Entry Modal
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [editingSaved, setEditingSaved] = useState<SavedMedicineEntry | null>(null);
  const [savedLabel, setSavedLabel] = useState("");
  const [savedCat, setSavedCat] = useState<MedicineCategory>("Homeopathy");
  const [savedMedName, setSavedMedName] = useState("");
  const [savedForm, setSavedForm] = useState("Globules");
  const [savedStrength, setSavedStrength] = useState("");
  const [savedInstructions, setSavedInstructions] = useState("");

  // Snippet Modal
  const [snippetModalOpen, setSnippetModalOpen] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<InstructionSnippet | null>(null);
  const [snipTitle, setSnipTitle] = useState("");
  const [snipCat, setSnipCat] = useState<InstructionSnippetCategory>("General advice");
  const [snipLang, setSnipLang] = useState<InstructionLanguage>("English");
  const [snipContent, setSnipContent] = useState("");
  const [snipFav, setSnipFav] = useState(false);

  const catalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (state?.medicineCatalog ?? [])
      .filter((m) => {
        if (!showArchived && m.archived) return false;
        if (showArchived && !m.archived) return false;
        if (categoryFilter && m.category !== categoryFilter) return false;
        if (
          q &&
          !m.name.toLowerCase().includes(q) &&
          !(m.genericName?.toLowerCase().includes(q) ?? false)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.isFavourite !== b.isFavourite) return a.isFavourite ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [state, search, categoryFilter, showArchived]);

  const savedEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...(state?.savedMedicineEntries ?? [])]
      .filter(
        (s) =>
          !q ||
          s.label.toLowerCase().includes(q) ||
          s.itemTemplate.medicineName.toLowerCase().includes(q),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [state, search]);

  const snippets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (state?.instructionSnippets ?? []).filter((s) => {
      if (!showArchived && s.archived) return false;
      if (showArchived && !s.archived) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.content.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [state, search, showArchived]);

  function openMedModal(entry?: MedicineCatalogEntry) {
    setEditingMed(entry ?? null);
    setMedName(entry?.name ?? "");
    setMedGeneric(entry?.genericName ?? "");
    setMedCat(entry?.category ?? "Homeopathy");
    setMedForm(entry?.formulation ?? "Globules");
    setMedPotencies(entry?.potencies.join(", ") ?? "");
    setMedDesc(entry?.description ?? "");
    setMedFav(Boolean(entry?.isFavourite));
    setMedModalOpen(true);
  }

  function saveMed() {
    if (!medName.trim()) {
      notify("Medicine name is required.", "error");
      return;
    }
    const nowIso = new Date().toISOString();
    const existingIds = (state?.medicineCatalog ?? []).map((m) => m.id);
    let maxNum = 0;
    for (const id of existingIds) {
      const m = /^MED-(\d+)$/.exec(id);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    const entry: MedicineCatalogEntry = {
      id: editingMed?.id ?? `MED-${String(maxNum + 1).padStart(5, "0")}`,
      name: medName.trim(),
      genericName: medGeneric.trim() || undefined,
      category: medCat,
      formulation: medForm,
      potencies: medPotencies
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      description: medDesc.trim() || undefined,
      isFavourite: medFav,
      archived: editingMed?.archived ?? false,
      lastUsedAt: editingMed?.lastUsedAt,
      createdAt: editingMed?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
    actions.saveMedicineCatalogEntry(entry);
    setMedModalOpen(false);
    notify(editingMed ? "Updated medicine entry." : "Added medicine to library.");
  }

  function openSavedModal(entry?: SavedMedicineEntry) {
    setEditingSaved(entry ?? null);
    setSavedLabel(entry?.label ?? "");
    setSavedCat(entry?.category ?? "Homeopathy");
    setSavedMedName(entry?.itemTemplate.medicineName ?? "");
    setSavedForm(entry?.itemTemplate.formulation ?? "Globules");
    setSavedStrength(entry?.itemTemplate.strengthOrPotency ?? "");
    setSavedInstructions(entry?.itemTemplate.customInstructions ?? "");
    setSavedModalOpen(true);
  }

  function saveReusable() {
    if (!savedLabel.trim() || !savedMedName.trim()) {
      notify("Label and medicine name are required.", "error");
      return;
    }
    const nowIso = new Date().toISOString();
    const entry: SavedMedicineEntry = {
      id: editingSaved?.id ?? `sme-${Date.now()}`,
      label: savedLabel.trim(),
      category: savedCat,
      sortOrder: editingSaved?.sortOrder ?? (state?.savedMedicineEntries?.length ?? 0) + 1,
      itemTemplate: editingSaved?.itemTemplate
        ? {
            ...editingSaved.itemTemplate,
            medicineName: savedMedName.trim(),
            category: savedCat,
            formulation: savedForm,
            strengthOrPotency: savedStrength.trim() || undefined,
            customInstructions: savedInstructions.trim() || undefined,
          }
        : {
            medicineName: savedMedName.trim(),
            category: savedCat,
            formulation: savedForm,
            strengthOrPotency: savedStrength.trim() || undefined,
            isHomeopathyMode: savedCat === "Homeopathy",
            timingMode: "custom",
            structuredTiming: {},
            customInstructions: savedInstructions.trim() || undefined,
            durationUnit: "Days",
            instructionLanguage: "English",
            route: "Oral",
          },
      createdAt: editingSaved?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
    actions.saveSavedMedicineEntry(entry);
    setSavedModalOpen(false);
    notify("Saved reusable medicine entry.");
  }

  function moveSaved(idx: number, dir: -1 | 1) {
    const all = [...(state?.savedMedicineEntries ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= all.length) return;
    const [moved] = all.splice(idx, 1);
    all.splice(nextIdx, 0, moved);
    actions.reorderSavedMedicineEntries(all.map((s) => s.id));
  }

  function openSnippetModal(s?: InstructionSnippet) {
    setEditingSnippet(s ?? null);
    setSnipTitle(s?.title ?? "");
    setSnipCat(s?.category ?? "General advice");
    setSnipLang(s?.language ?? "English");
    setSnipContent(s?.content ?? "");
    setSnipFav(Boolean(s?.isFavourite));
    setSnippetModalOpen(true);
  }

  function saveSnippet() {
    if (!snipTitle.trim() || !snipContent.trim()) {
      notify("Title and content are required.", "error");
      return;
    }
    const nowIso = new Date().toISOString();
    actions.saveInstructionSnippet({
      id: editingSnippet?.id ?? `snip-${Date.now()}`,
      title: snipTitle.trim(),
      category: snipCat,
      language: snipLang,
      content: snipContent.trim(),
      isFavourite: snipFav,
      archived: editingSnippet?.archived ?? false,
      createdAt: editingSnippet?.createdAt ?? nowIso,
      updatedAt: nowIso,
    });
    setSnippetModalOpen(false);
    notify("Saved instruction snippet.");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Star}
        title="Medicine Library & Saved Entries"
        description="Manage doctor-configured medicine labels, reusable prescription entries (no patient data), and multilingual EN/GU/HI instruction snippets."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/prescriptions">
              <Button variant="secondary">
                <ArrowLeft className="h-3.5 w-3.5" />
                Prescriptions
              </Button>
            </Link>
            {tab === "library" && (
              <Button onClick={() => openMedModal()}>
                <Plus className="h-3.5 w-3.5" />
                Add Medicine
              </Button>
            )}
            {tab === "saved" && (
              <Button onClick={() => openSavedModal()}>
                <Plus className="h-3.5 w-3.5" />
                New Saved Entry
              </Button>
            )}
            {tab === "snippets" && (
              <Button onClick={() => openSnippetModal()}>
                <Plus className="h-3.5 w-3.5" />
                New Snippet
              </Button>
            )}
          </div>
        }
      />

      {/* Tabs & Controls */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-[10px] bg-[#f2f6f7] p-1">
            <button
              type="button"
              onClick={() => setTab("library")}
              className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-semibold ${
                tab === "library"
                  ? "bg-white text-[#0c4f49] shadow-sm"
                  : "text-[#586a73] hover:text-[#111e24]"
              }`}
            >
              <Pill className="h-3.5 w-3.5" />
              Medicine Catalog
            </button>
            <button
              type="button"
              onClick={() => setTab("saved")}
              className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-semibold ${
                tab === "saved"
                  ? "bg-white text-[#0c4f49] shadow-sm"
                  : "text-[#586a73] hover:text-[#111e24]"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Saved Reusable Entries
            </button>
            <button
              type="button"
              onClick={() => setTab("snippets")}
              className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-semibold ${
                tab === "snippets"
                  ? "bg-white text-[#0c4f49] shadow-sm"
                  : "text-[#586a73] hover:text-[#111e24]"
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              EN / GU / HI Snippets
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#8a979e]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="pl-8"
              />
            </div>
            {tab === "library" && (
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as "" | MedicineCategory)}
                className="w-40"
              >
                <option value="">All Categories</option>
                {MEDICINE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
            {tab !== "saved" && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#475861]">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="h-3.5 w-3.5 rounded text-[#0f766e]"
                />
                Show Archived
              </label>
            )}
          </div>
        </div>
      </div>

      {/* TAB: LIBRARY */}
      {tab === "library" && (
        <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
          {catalog.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Pill}
                title="No medicine catalog items"
                description="Add generic manual medicine labels for faster prescription entry."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-[13px]">
                <thead className="border-b border-[#e5e9ec] bg-[#f8fafb] text-[11px] font-bold uppercase tracking-wider text-[#64747d]">
                  <tr>
                    <th className="w-10 px-4 py-3">Fav</th>
                    <th className="px-4 py-3">Medicine Label</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Formulation</th>
                    <th className="px-4 py-3">Potency / Strength Labels</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.map((m) => (
                    <tr key={m.id} className="border-b border-[#eef2f4] last:border-b-0 hover:bg-[#fafcfd]">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => actions.toggleMedicineFavourite(m.id)}
                          aria-label="Toggle favourite"
                          className="rounded p-1 hover:bg-[#f0f4f5]"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              m.isFavourite ? "fill-amber-400 text-amber-500" : "text-[#b0bcc2]"
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111e24]">{m.name}</p>
                        {m.genericName && (
                          <p className="text-[11px] text-[#64747d]">{m.genericName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#475861]">{m.category}</td>
                      <td className="px-4 py-3 text-[#475861]">{m.formulation}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {m.potencies.length > 0 ? (
                            m.potencies.map((p) => (
                              <span
                                key={p}
                                className="rounded bg-[#f0f4f5] px-1.5 py-0.5 text-[11px] text-[#33464f]"
                              >
                                {p}
                              </span>
                            ))
                          ) : (
                            <span className="text-[#8a979e]">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openMedModal(m)}
                            title="Edit"
                            className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                          >
                            <FileEdit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              actions.archiveMedicineCatalogEntry(m.id, !m.archived);
                              notify(m.archived ? "Restored medicine." : "Archived medicine.");
                            }}
                            title={m.archived ? "Restore" : "Archive"}
                            className="rounded p-1.5 text-[#586a73] hover:bg-amber-50 hover:text-amber-700"
                          >
                            {m.archived ? (
                              <RotateCcw className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: SAVED REUSABLE ENTRIES */}
      {tab === "saved" && (
        <div className="space-y-2.5">
          {savedEntries.length === 0 ? (
            <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-8">
              <EmptyState
                icon={Bookmark}
                title="No saved reusable entries"
                description="Save reusable medicine label formats without any patient identifiers."
              />
            </div>
          ) : (
            savedEntries.map((entry, idx) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4"
              >
                <div>
                  <p className="text-[14px] font-bold text-[#111e24]">{entry.label}</p>
                  <p className="text-[12px] text-[#475861]">
                    {entry.itemTemplate.medicineName} · {entry.category} ·{" "}
                    {entry.itemTemplate.formulation}
                    {entry.itemTemplate.strengthOrPotency
                      ? ` · ${entry.itemTemplate.strengthOrPotency}`
                      : ""}
                  </p>
                  {entry.itemTemplate.customInstructions && (
                    <p className="mt-0.5 text-[11.5px] text-[#64747d]">
                      {entry.itemTemplate.customInstructions}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSaved(idx, -1)}
                    className="rounded p-1.5 text-[#586a73] hover:bg-[#f0f4f5] disabled:opacity-35"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === savedEntries.length - 1}
                    onClick={() => moveSaved(idx, 1)}
                    className="rounded p-1.5 text-[#586a73] hover:bg-[#f0f4f5] disabled:opacity-35"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openSavedModal(entry)}
                    className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                  >
                    <FileEdit className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nowIso = new Date().toISOString();
                      actions.saveSavedMedicineEntry({
                        ...entry,
                        id: `sme-${Date.now()}`,
                        label: `${entry.label} (Copy)`,
                        sortOrder: savedEntries.length + 1,
                        createdAt: nowIso,
                        updatedAt: nowIso,
                      });
                      notify("Duplicated saved entry.");
                    }}
                    className="rounded p-1.5 text-[#586a73] hover:bg-[#f0f4f5]"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      actions.deleteSavedMedicineEntry(entry.id);
                      notify("Deleted saved entry.");
                    }}
                    className="rounded p-1.5 text-[#586a73] hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: INSTRUCTION SNIPPETS */}
      {tab === "snippets" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {snippets.length === 0 ? (
            <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-8 md:col-span-2">
              <EmptyState
                icon={Languages}
                title="No instruction snippets"
                description="Save reusable English, Gujarati, or Hindi advice snippets for quick insertion."
              />
            </div>
          ) : (
            snippets.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between rounded-[14px] border border-[#e5e9ec] bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[14px] font-bold text-[#111e24]">{s.title}</p>
                      <p className="text-[11px] font-medium text-[#64747d]">
                        {s.category} · {s.language}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openSnippetModal(s)}
                        className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                      >
                        <FileEdit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          actions.archiveInstructionSnippet(s.id, !s.archived);
                          notify(s.archived ? "Restored snippet." : "Archived snippet.");
                        }}
                        className="rounded p-1.5 text-[#586a73] hover:bg-amber-50 hover:text-amber-700"
                      >
                        {s.archived ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="mt-2.5 whitespace-pre-line text-[13px] leading-relaxed text-[#33464f]">
                    {s.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Medicine Modal */}
      <Modal
        open={medModalOpen}
        onClose={() => setMedModalOpen(false)}
        title={editingMed ? "Edit Medicine Label" : "Add Medicine to Library"}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMedModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveMed}>Save Medicine</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="Medicine Name" required>
            <Input value={medName} onChange={(e) => setMedName(e.target.value)} />
          </FormField>
          <FormField label="Generic / Alternate Name">
            <Input value={medGeneric} onChange={(e) => setMedGeneric(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category">
              <Select
                value={medCat}
                onChange={(e) => setMedCat(e.target.value as MedicineCategory)}
              >
                {MEDICINE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Formulation">
              <Select value={medForm} onChange={(e) => setMedForm(e.target.value)}>
                {FORMULATION_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Potency / Strength Labels (comma separated)">
            <Input
              value={medPotencies}
              onChange={(e) => setMedPotencies(e.target.value)}
              placeholder="e.g. 6C, 30C, 200C"
            />
          </FormField>
          <FormField label="Description">
            <Textarea
              rows={2}
              value={medDesc}
              onChange={(e) => setMedDesc(e.target.value)}
            />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={medFav}
              onChange={(e) => setMedFav(e.target.checked)}
              className="h-4 w-4 rounded text-[#0f766e]"
            />
            Pin to favourites
          </label>
        </div>
      </Modal>

      {/* Saved Reusable Entry Modal */}
      <Modal
        open={savedModalOpen}
        onClose={() => setSavedModalOpen(false)}
        title={editingSaved ? "Edit Reusable Entry" : "New Reusable Medicine Entry"}
        description="Reusable entries store doctor-defined labels only — never patient data."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSavedModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveReusable}>Save Entry</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="Shortcut Label" required>
            <Input
              value={savedLabel}
              onChange={(e) => setSavedLabel(e.target.value)}
              placeholder="e.g. Demo Medicine A (Standard Label)"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Medicine Name" required>
              <Input
                value={savedMedName}
                onChange={(e) => setSavedMedName(e.target.value)}
              />
            </FormField>
            <FormField label="Category">
              <Select
                value={savedCat}
                onChange={(e) => setSavedCat(e.target.value as MedicineCategory)}
              >
                {MEDICINE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Formulation">
              <Select value={savedForm} onChange={(e) => setSavedForm(e.target.value)}>
                {FORMULATION_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Strength / Potency">
              <Input
                value={savedStrength}
                onChange={(e) => setSavedStrength(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Optional Default Note">
            <Textarea
              rows={2}
              value={savedInstructions}
              onChange={(e) => setSavedInstructions(e.target.value)}
            />
          </FormField>
        </div>
      </Modal>

      {/* Snippet Modal */}
      <Modal
        open={snippetModalOpen}
        onClose={() => setSnippetModalOpen(false)}
        title={editingSnippet ? "Edit Instruction Snippet" : "New Multilingual Snippet"}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSnippetModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveSnippet}>Save Snippet</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="Title" required>
            <Input value={snipTitle} onChange={(e) => setSnipTitle(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category">
              <Select
                value={snipCat}
                onChange={(e) =>
                  setSnipCat(e.target.value as InstructionSnippetCategory)
                }
              >
                {SNIPPET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Language">
              <Select
                value={snipLang}
                onChange={(e) => setSnipLang(e.target.value as InstructionLanguage)}
              >
                {INSTRUCTION_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Snippet Text (EN / ગુજરાતી / हिन्दी)" required>
            <Textarea
              rows={3}
              value={snipContent}
              onChange={(e) => setSnipContent(e.target.value)}
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
