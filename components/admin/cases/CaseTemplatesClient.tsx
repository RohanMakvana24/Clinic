"use client";

import {
  Archive,
  Copy,
  Edit3,
  Eye,
  LayoutTemplate,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/admin/ui";
import type {
  CaseCategory,
  CaseTemplate,
  ClinicalSectionKey,
  ConsultationMode,
  DoctorTextSnippet,
} from "@/lib/admin-case-types";
import { ALL_CLINICAL_SECTIONS, CASE_CATEGORIES } from "@/lib/admin-cases";
import { clinicActions } from "@/lib/admin-store";

export function CaseTemplatesClient() {
  const router = useRouter();
  const { state, ready } = useClinicStore();

  const [showArchived, setShowArchived] = useState(false);
  const [previewing, setPreviewing] = useState<CaseTemplate | null>(null);
  const [editing, setEditing] = useState<CaseTemplate | null>(null);
  const [editingSnippet, setEditingSnippet] = useState<DoctorTextSnippet | null>(null);

  const templates = useMemo(
    () =>
      (state?.caseTemplates ?? []).filter((t) =>
        showArchived ? Boolean(t.archived) : !t.archived,
      ),
    [state, showArchived],
  );

  const snippets = useMemo(() => state?.doctorSnippets ?? [], [state]);

  const openNewTemplate = () => {
    const now = new Date().toISOString();
    setEditing({
      id: `TPL-CUSTOM-${Date.now()}`,
      name: "",
      description: "",
      mode: "Quick OPD Case",
      category: "General",
      visibleSections: ["visitInfo", "complaints", "vitals", "assessment", "treatmentPlan", "advice", "followUp"],
      createdAt: now,
      updatedAt: now,
    });
  };

  if (!ready || !state) {
    return <Skeleton className="h-[420px] rounded-[14px]" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutTemplate}
        title="Clinical Case Templates"
        description="Manage reusable blank structural templates and doctor-created text snippets. Templates never store patient data, preset diagnoses, or medicines."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowArchived((p) => !p)}
            >
              {showArchived ? "Show Active" : "Show Archived"}
            </Button>
            <Button size="sm" icon={Plus} onClick={openNewTemplate}>
              New Template
            </Button>
            <Link
              href="/admin/cases"
              className="inline-flex h-8 items-center rounded-lg border border-[#dce3e1] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
            >
              Back to Cases
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => (
          <article
            key={t.id}
            className="flex flex-col justify-between space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-lg bg-[#edf6f2] text-[#046c4b]">
                    <LayoutTemplate className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#162123]">
                      {t.name}
                    </h3>
                    <p className="text-[11px] text-[#647175]">
                      {t.mode} · {t.category}
                    </p>
                  </div>
                </div>
                {t.isDefault && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#cce4d9] bg-[#edf6f2] px-2.5 py-0.5 text-[11.5px] font-medium text-[#046c4b]">
                    <span className="size-1.5 rounded-full bg-[#046c4b]" aria-hidden="true" />
                    Default
                  </span>
                )}
              </div>
              <p className="text-[12.5px] leading-snug text-[#526063]">
                {t.description || "Custom blank structural template."}
              </p>
              <p className="text-[11.5px] text-[#6d7a7d] tabular-nums">
                {t.visibleSections.length} visible section{t.visibleSections.length === 1 ? "" : "s"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#eef1f3] pt-3">
              <Button variant="outline" size="sm" icon={Eye} onClick={() => setPreviewing(t)}>
                Preview
              </Button>
              <Button
                size="sm"
                onClick={() => router.push(`/admin/cases/new?templateId=${encodeURIComponent(t.id)}`)}
              >
                Use
              </Button>
              <button
                type="button"
                title="Edit"
                onClick={() => setEditing({ ...t })}
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] text-[#475458] hover:bg-[#edf6f2]"
              >
                <Edit3 className="size-3.5" />
              </button>
              <button
                type="button"
                title="Duplicate"
                onClick={() => {
                  const now = new Date().toISOString();
                  clinicActions.saveCaseTemplate({
                    ...t,
                    id: `TPL-COPY-${Date.now()}`,
                    name: `${t.name} (Copy)`,
                    isDefault: false,
                    isSystem: false,
                    createdAt: now,
                    updatedAt: now,
                  });
                }}
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] text-[#475458] hover:bg-[#edf6f2]"
              >
                <Copy className="size-3.5" />
              </button>
              {!t.isDefault && !t.archived && (
                <button
                  type="button"
                  title="Set Default"
                  onClick={() => clinicActions.setDefaultCaseTemplate(t.id)}
                  className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] text-[#b45309] hover:bg-[#fffbeb]"
                >
                  <Star className="size-3.5" />
                </button>
              )}
              <button
                type="button"
                title={t.archived ? "Restore" : "Archive"}
                onClick={() => clinicActions.archiveCaseTemplate(t.id, !t.archived)}
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] text-[#647175] hover:bg-[#f4f7f6]"
              >
                {t.archived ? <RotateCcw className="size-3.5" /> : <Archive className="size-3.5" />}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Doctor-created text snippets */}
      <section className="space-y-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[#162123]">
              Doctor-Created Text Snippets
            </h2>
            <p className="text-[12.5px] text-[#647175]">
              Reusable patient advice and instruction blocks (English, Gujarati, Hindi).
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={Plus}
            onClick={() => {
              const now = new Date().toISOString();
              setEditingSnippet({
                id: `SNP-${Date.now()}`,
                title: "",
                section: "advice",
                language: "English",
                content: "",
                createdAt: now,
                updatedAt: now,
              });
            }}
          >
            Add Snippet
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {snippets.map((sn) => (
            <div key={sn.id} className="space-y-2 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[#162123]">{sn.title}</h3>
                  <p className="text-[11px] text-[#647175]">
                    {sn.language} · {sn.section}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => clinicActions.deleteDoctorSnippet(sn.id)}
                  aria-label="Delete snippet"
                  className="grid size-7 cursor-pointer place-items-center rounded-md text-[#b42318] hover:bg-[#fef2f2]"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
              <p className="whitespace-pre-wrap text-[12.5px] text-[#2c383b]">{sn.content}</p>
            </div>
          ))}
        </div>
      </section>

      {previewing && (
        <Modal
          open={true}
          onClose={() => setPreviewing(null)}
          title={`Preview — ${previewing.name}`}
          size="md"
          footer={
            <Button variant="outline" size="sm" onClick={() => setPreviewing(null)}>
              Close
            </Button>
          }
        >
          <div className="space-y-3 text-[13px]">
            <p className="text-[#526063]">{previewing.description}</p>
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
                Included Blank Sections
              </p>
              <div className="flex flex-wrap gap-1.5">
                {previewing.visibleSections.map((key) => {
                  const meta = ALL_CLINICAL_SECTIONS.find((s) => s.key === key);
                  return (
                    <span
                      key={key}
                      className="rounded-md border border-[#d5dcdf] bg-[#fafbfb] px-2 py-1 text-[12px] text-[#162123]"
                    >
                      {meta ? `${meta.number}. ${meta.label}` : key}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {editing && (
        <Modal
          open={true}
          onClose={() => setEditing(null)}
          title="Edit Structural Template"
          size="md"
          footer={
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!editing.name.trim()}
                onClick={() => {
                  clinicActions.saveCaseTemplate({
                    ...editing,
                    updatedAt: new Date().toISOString(),
                  });
                  setEditing(null);
                }}
              >
                Save Template
              </Button>
            </div>
          }
        >
          <div className="space-y-3 text-[13px]">
            <Input
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              placeholder="Template name"
            />
            <Input
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="Description"
            />
            <div className="grid grid-cols-2 gap-2">
              <Select
                value={editing.mode}
                onChange={(e) => setEditing({ ...editing, mode: e.target.value as ConsultationMode })}
                options={[
                  { value: "Quick OPD Case", label: "Quick OPD Case" },
                  { value: "Detailed Homeopathy Case", label: "Detailed Homeopathy Case" },
                  { value: "Follow-up Consultation", label: "Follow-up Consultation" },
                ]}
              />
              <Select
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value as CaseCategory })}
                options={CASE_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3">
              {ALL_CLINICAL_SECTIONS.map((s) => {
                const checked = editing.visibleSections.includes(s.key);
                return (
                  <label key={s.key} className="flex cursor-pointer items-center gap-2 text-[12px]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next: ClinicalSectionKey[] = e.target.checked
                          ? [...editing.visibleSections, s.key]
                          : editing.visibleSections.filter((k) => k !== s.key);
                        setEditing({ ...editing, visibleSections: next });
                      }}
                      className="admin-checkbox"
                    />
                    <span>{s.number}. {s.shortLabel}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </Modal>
      )}

      {editingSnippet && (
        <Modal
          open={true}
          onClose={() => setEditingSnippet(null)}
          title="Add Doctor Snippet"
          size="md"
          footer={
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditingSnippet(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!editingSnippet.title.trim() || !editingSnippet.content.trim()}
                onClick={() => {
                  clinicActions.saveDoctorSnippet(editingSnippet);
                  setEditingSnippet(null);
                }}
              >
                Save Snippet
              </Button>
            </div>
          }
        >
          <div className="space-y-3 text-[13px]">
            <Input
              value={editingSnippet.title}
              onChange={(e) => setEditingSnippet({ ...editingSnippet, title: e.target.value })}
              placeholder="Snippet title"
            />
            <Select
              value={editingSnippet.language}
              onChange={(e) =>
                setEditingSnippet({
                  ...editingSnippet,
                  language: e.target.value as DoctorTextSnippet["language"],
                })
              }
              options={[
                { value: "English", label: "English" },
                { value: "Gujarati", label: "Gujarati" },
                { value: "Hindi", label: "Hindi" },
              ]}
            />
            <textarea
              rows={4}
              value={editingSnippet.content}
              onChange={(e) => setEditingSnippet({ ...editingSnippet, content: e.target.value })}
              placeholder="Enter reusable advice or clinical note block..."
              className="w-full rounded-lg border border-[#d5dcdf] px-3 py-2 text-[13px] focus:border-[#046c4b] focus:outline-none"
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
