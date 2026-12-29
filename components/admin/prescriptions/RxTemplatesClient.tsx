"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  Check,
  Copy,
  FileEdit,
  LayoutTemplate,
  Play,
  Plus,
  RotateCcw,
  Star,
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
import { INSTRUCTION_LANGUAGES, RX_CATEGORIES } from "@/lib/admin-rx";
import type {
  InstructionLanguage,
  PrescriptionTemplate,
  PrescriptionTemplateCategory,
  RxCategory,
} from "@/lib/admin-rx-types";

const TEMPLATE_CATEGORIES: PrescriptionTemplateCategory[] = [
  "Blank General Prescription",
  "Blank Homeopathy Prescription",
  "Blank Follow-up Prescription",
  "Blank Advice Template",
  "Custom Doctor Template",
];

export function RxTemplatesClient() {
  const { state, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PrescriptionTemplate | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [cat, setCat] = useState<PrescriptionTemplateCategory>("Custom Doctor Template");
  const [rxCat, setRxCat] = useState<RxCategory>("Homeopathy");
  const [lang, setLang] = useState<InstructionLanguage>("English");
  const [paper, setPaper] = useState<"A4" | "A5">("A4");
  const [homeoMode, setHomeoMode] = useState(true);
  const [adviceDefault, setAdviceDefault] = useState("");

  const templates = useMemo(
    () =>
      (state?.prescriptionTemplates ?? []).filter((t) =>
        showArchived ? t.archived : !t.archived,
      ),
    [state, showArchived],
  );

  function openModal(tpl?: PrescriptionTemplate) {
    setEditing(tpl ?? null);
    setName(tpl?.name ?? "");
    setDescription(tpl?.description ?? "");
    setCat(tpl?.category ?? "Custom Doctor Template");
    setRxCat(tpl?.rxCategory ?? "Homeopathy");
    setLang(tpl?.defaultLanguage ?? "English");
    setPaper(tpl?.preferredPaperSize ?? "A4");
    setHomeoMode(tpl?.visibleFields.homeopathyMode ?? true);
    setAdviceDefault(tpl?.adviceSnippet?.general ?? "");
    setModalOpen(true);
  }

  function handleSave() {
    if (!name.trim()) {
      notify("Template name is required.", "error");
      return;
    }
    const nowIso = new Date().toISOString();
    const tpl: PrescriptionTemplate = {
      id: editing?.id ?? `rxtpl-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || "Custom prescription layout",
      category: cat,
      rxCategory: rxCat,
      defaultLanguage: lang,
      preferredPaperSize: paper,
      visibleFields: {
        showPotency: true,
        showFormulation: true,
        showRoute: true,
        showQuantity: true,
        showRemarks: true,
        homeopathyMode: homeoMode,
      },
      medicineEntries: editing?.medicineEntries ?? [],
      adviceSnippet: adviceDefault.trim() ? { general: adviceDefault.trim() } : undefined,
      printSections: editing?.printSections ?? {
        showAdvice: true,
        showInvestigations: true,
        showFollowUp: true,
        showReferral: true,
      },
      isDefault: editing?.isDefault ?? false,
      isSystem: editing?.isSystem ?? false,
      archived: editing?.archived ?? false,
      createdAt: editing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
    actions.savePrescriptionTemplate(tpl);
    setModalOpen(false);
    notify(editing ? "Updated template." : "Created prescription template.");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={LayoutTemplate}
        title="Prescription Templates"
        description="Manage blank and doctor-configured prescription structures. Templates contain no patient data or pre-filled medical regimens."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/prescriptions">
              <Button variant="secondary">
                <ArrowLeft className="h-3.5 w-3.5" />
                Prescriptions
              </Button>
            </Link>
            <Button onClick={() => openModal()}>
              <Plus className="h-3.5 w-3.5" />
              New Template
            </Button>
          </div>
        }
      />

      <div className="flex items-center justify-end">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#475861]">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="h-4 w-4 rounded text-[#0f766e]"
          />
          Show Archived Templates
        </label>
      </div>

      {templates.length === 0 ? (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-8">
          <EmptyState
            icon={LayoutTemplate}
            title="No templates found"
            description="Create a blank or custom template to speed up your workflow."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-[14px] border border-[#e5e9ec] bg-white p-4 transition hover:border-[#99ccc6]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#111e24]">{tpl.name}</h3>
                    <p className="mt-0.5 text-[11.5px] font-medium text-[#0f766e]">
                      {tpl.category}
                    </p>
                  </div>
                  {tpl.isDefault && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#e7f4f2] px-2 py-0.5 text-[10.5px] font-bold text-[#0c4f49]">
                      <Check className="h-3 w-3" />
                      Default
                    </span>
                  )}
                </div>

                <p className="mt-2 text-[12.5px] leading-relaxed text-[#475861]">
                  {tpl.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[#586a73]">
                  <span className="rounded bg-[#f0f4f5] px-2 py-0.5">{tpl.rxCategory}</span>
                  <span className="rounded bg-[#f0f4f5] px-2 py-0.5">
                    {tpl.defaultLanguage}
                  </span>
                  <span className="rounded bg-[#f0f4f5] px-2 py-0.5">
                    {tpl.preferredPaperSize}
                  </span>
                  {tpl.visibleFields.homeopathyMode && (
                    <span className="rounded bg-[#eef7f6] px-2 py-0.5 text-[#0c4f49]">
                      Homeopathy Mode
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#eef2f4] pt-3">
                <Link href={`/admin/prescriptions/new?templateId=${tpl.id}`}>
                  <Button>
                    <Play className="h-3.5 w-3.5" />
                    Use Template
                  </Button>
                </Link>
                <div className="flex items-center gap-1">
                  {!tpl.isDefault && !tpl.archived && (
                    <button
                      type="button"
                      title="Set as Default"
                      onClick={() => {
                        actions.setDefaultPrescriptionTemplate(tpl.id);
                        notify(`Set "${tpl.name}" as default template.`);
                      }}
                      className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                    >
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Edit"
                    onClick={() => openModal(tpl)}
                    className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                  >
                    <FileEdit className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate"
                    onClick={() => {
                      const nowIso = new Date().toISOString();
                      actions.savePrescriptionTemplate({
                        ...tpl,
                        id: `rxtpl-${Date.now()}`,
                        name: `${tpl.name} (Copy)`,
                        isDefault: false,
                        isSystem: false,
                        createdAt: nowIso,
                        updatedAt: nowIso,
                      });
                      notify("Duplicated template.");
                    }}
                    className="rounded p-1.5 text-[#586a73] hover:bg-[#f0f4f5]"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    title={tpl.archived ? "Restore" : "Archive"}
                    onClick={() => {
                      actions.archivePrescriptionTemplate(tpl.id, !tpl.archived);
                      notify(tpl.archived ? "Restored template." : "Archived template.");
                    }}
                    className="rounded p-1.5 text-[#586a73] hover:bg-amber-50 hover:text-amber-700"
                  >
                    {tpl.archived ? (
                      <RotateCcw className="h-4 w-4" />
                    ) : (
                      <Archive className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Prescription Template" : "Create Prescription Template"}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save Template</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="Template Name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label="Description">
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Template Category">
              <Select
                value={cat}
                onChange={(e) => setCat(e.target.value as PrescriptionTemplateCategory)}
              >
                {TEMPLATE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Rx Category">
              <Select value={rxCat} onChange={(e) => setRxCat(e.target.value as RxCategory)}>
                {RX_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Default Language">
              <Select
                value={lang}
                onChange={(e) => setLang(e.target.value as InstructionLanguage)}
              >
                {INSTRUCTION_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Paper Size">
              <Select
                value={paper}
                onChange={(e) => setPaper(e.target.value as "A4" | "A5")}
              >
                <option value="A4">A4</option>
                <option value="A5">A5</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Optional Default Advice Snippet (Non-prescriptive)">
            <Textarea
              rows={2}
              value={adviceDefault}
              onChange={(e) => setAdviceDefault(e.target.value)}
            />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={homeoMode}
              onChange={(e) => setHomeoMode(e.target.checked)}
              className="h-4 w-4 rounded text-[#0f766e]"
            />
            Enable Homeopathy potency fields by default
          </label>
        </div>
      </Modal>
    </div>
  );
}
