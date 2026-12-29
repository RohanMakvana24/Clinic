"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Archive,
  ArrowLeft,
  Building2,
  FilePlus2,
  LayoutTemplate,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from "@/components/admin/ui";
import {
  DOCUMENT_LANGUAGE_OPTIONS,
  DOCUMENT_TYPE_CATALOG,
  getDocumentTypeDef,
  SUPPORTED_PLACEHOLDERS,
} from "@/lib/admin-documents";
import type {
  DocumentLanguage,
  GeneratedDocumentType,
  ReferralRecipient,
} from "@/lib/admin-documents-types";
import { clinicActions } from "@/lib/admin-store";

export function CertificateTemplatesClient() {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();

  const [tab, setTab] = useState<"templates" | "referrals" | "placeholders">("templates");
  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplType, setTplType] = useState<GeneratedDocumentType>("general_medical_certificate");
  const [tplLang, setTplLang] = useState<DocumentLanguage>("en");
  const [tplDesc, setTplDesc] = useState("");
  const [tplSubject, setTplSubject] = useState("");
  const [tplBody, setTplBody] = useState("");

  const [refOpen, setRefOpen] = useState(false);
  const [refEditId, setRefEditId] = useState<string | undefined>();
  const [refName, setRefName] = useState("");
  const [refSpecialty, setRefSpecialty] = useState("");
  const [refHospital, setRefHospital] = useState("");
  const [refAddress, setRefAddress] = useState("");
  const [refPhone, setRefPhone] = useState("");
  const [refCategory, setRefCategory] = useState<ReferralRecipient["category"]>("Specialist");

  const templates = state?.documentTemplates ?? [];
  const recipients = state?.referralRecipients ?? [];

  const handleSaveTemplate = () => {
    if (!tplName.trim()) {
      notify("Enter a template name.", "error");
      return;
    }
    const def = getDocumentTypeDef(tplType);
    clinicActions.saveDocumentTemplateDef({
      name: tplName.trim(),
      category: def.category,
      type: tplType,
      language: tplLang,
      description: tplDesc.trim() || "Custom document template using smart placeholders.",
      defaultSubject: tplSubject.trim() || undefined,
      bodyTemplateText: tplBody,
      isSystem: false,
      archived: false,
    });
    notify("Document template saved.", "success");
    setTplOpen(false);
    setTplName("");
    setTplDesc("");
    setTplSubject("");
    setTplBody("");
  };

  const handleSaveRecipient = () => {
    if (!refName.trim() || !refHospital.trim()) {
      notify("Enter both recipient name and facility.", "error");
      return;
    }
    clinicActions.saveReferralRecipient({
      id: refEditId,
      name: refName.trim(),
      specialty: refSpecialty.trim() || "General",
      hospitalOrLab: refHospital.trim(),
      address: refAddress.trim(),
      phone: refPhone.trim() || undefined,
      category: refCategory,
      isDemo: true,
    });
    notify(refEditId ? "Referral entry updated." : "Referral entry added.", "success");
    setRefOpen(false);
    setRefEditId(undefined);
    setRefName("");
    setRefSpecialty("");
    setRefHospital("");
    setRefAddress("");
    setRefPhone("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutTemplate}
        title="Document Templates & Referral Directory"
        description="Reusable skeleton templates (placeholders only), peer referral directory, and supported merge tokens."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/certificates">
              <Button variant="secondary" size="sm" icon={ArrowLeft}>
                Back to Directory
              </Button>
            </Link>
            <Link href="/admin/print-templates">
              <Button variant="secondary" size="sm" icon={LayoutTemplate}>
                Letterhead Designer
              </Button>
            </Link>
            {tab === "templates" && (
              <Button size="sm" icon={Plus} onClick={() => setTplOpen(true)}>
                New Template
              </Button>
            )}
            {tab === "referrals" && (
              <Button
                size="sm"
                icon={Plus}
                onClick={() => {
                  setRefEditId(undefined);
                  setRefOpen(true);
                }}
              >
                Add Recipient
              </Button>
            )}
          </div>
        }
      />

      <Tabs
        activeId={tab}
        onChange={(v) => setTab(v as "templates" | "referrals" | "placeholders")}
        items={[
          { id: "templates", label: "Document Templates", count: templates.length },
          { id: "referrals", label: "Referral Directory", count: recipients.length },
          { id: "placeholders", label: "Smart Placeholders", count: SUPPORTED_PLACEHOLDERS.length },
        ]}
      />

      {tab === "templates" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className={`rounded-xl border bg-white p-4 ${tpl.archived ? "opacity-60 border-dashed border-slate-300" : "border-[#e5e9ec]"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-[#eef7f3] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#046c4b]">
                    {tpl.language} · {getDocumentTypeDef(tpl.type).prefix}
                  </span>
                  <h3 className="mt-1.5 font-semibold text-[#112420]">{tpl.name}</h3>
                </div>
                <div className="flex items-center gap-1">
                  {!tpl.archived && (
                    <Link href={`/admin/certificates/new?type=${tpl.type}&templateId=${tpl.id}`}>
                      <Button variant="secondary" size="sm" icon={FilePlus2}>
                        Use
                      </Button>
                    </Link>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={tpl.archived ? RotateCcw : Archive}
                    onClick={() => {
                      clinicActions.archiveDocumentTemplateDef(tpl.id, !tpl.archived);
                      notify(tpl.archived ? "Template restored." : "Template archived.", "success");
                    }}
                  >
                    {tpl.archived ? "Restore" : "Archive"}
                  </Button>
                </div>
              </div>
              <p className="mt-1 text-xs text-[#5a696c]">{tpl.description}</p>
              {tpl.bodyTemplateText && (
                <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-[#eef2f3] bg-[#f8fbfa] p-2.5 font-mono text-[11px] text-[#324642]">
                  {tpl.bodyTemplateText}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "referrals" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {recipients.map((r) => (
            <div key={r.id} className="rounded-xl border border-[#e5e9ec] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="size-4 text-[#046c4b]" />
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {r.category}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRefEditId(r.id);
                      setRefName(r.name);
                      setRefSpecialty(r.specialty);
                      setRefHospital(r.hospitalOrLab);
                      setRefAddress(r.address);
                      setRefPhone(r.phone ?? "");
                      setRefCategory(r.category);
                      setRefOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    onClick={() => {
                      clinicActions.deleteReferralRecipient(r.id);
                      notify("Referral entry deleted.", "success");
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
              <h3 className="mt-2 font-semibold text-[#112420]">{r.name}</h3>
              <p className="text-xs font-medium text-[#046c4b]">{r.specialty}</p>
              <p className="mt-1 text-xs text-[#4d5c60]">{r.hospitalOrLab}</p>
              <p className="text-xs text-[#6b7a7d]">{r.address}</p>
              {r.phone && <p className="mt-1 text-xs text-[#6b7a7d]">Phone: {r.phone}</p>}
            </div>
          ))}
        </div>
      )}

      {tab === "placeholders" && (
        <div className="overflow-x-auto rounded-xl border border-[#e5e9ec] bg-white">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e5e9ec] bg-[#f7faf9] text-xs font-semibold uppercase tracking-wide text-[#5a696c]">
                <th className="px-4 py-3">Token</th>
                <th className="px-4 py-3">Meaning</th>
                <th className="px-4 py-3">Sample Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f3]">
              {SUPPORTED_PLACEHOLDERS.map((p) => (
                <tr key={p.token}>
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#046c4b]">
                    {p.token}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[#112420]">{p.label}</td>
                  <td className="px-4 py-2.5 text-xs text-[#5a696c]">{p.sample}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Template Modal */}
      <Modal
        open={tplOpen}
        onClose={() => setTplOpen(false)}
        title="New Document Skeleton Template"
        description="Use {{placeholders}} rather than hardcoded patient details."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTplOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveTemplate}>Save Template</Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Template Name" required>
            <Input value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="e.g. Gujarati Attendance Skeleton" />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Document Type">
              <Select
                value={tplType}
                onChange={(e) => setTplType(e.target.value as GeneratedDocumentType)}
                options={DOCUMENT_TYPE_CATALOG.map((d) => ({ value: d.type, label: d.title }))}
              />
            </FormField>
            <FormField label="Language">
              <Select
                value={tplLang}
                onChange={(e) => setTplLang(e.target.value as DocumentLanguage)}
                options={DOCUMENT_LANGUAGE_OPTIONS.map((l) => ({ value: l.value, label: `${l.label} (${l.nativeLabel})` }))}
              />
            </FormField>
          </div>
          <FormField label="Description">
            <Input value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} />
          </FormField>
          <FormField label="Default Subject">
            <Input value={tplSubject} onChange={(e) => setTplSubject(e.target.value)} placeholder="Optional subject line" />
          </FormField>
          <FormField label="Skeleton Body (with {{placeholders}})">
            <Textarea rows={5} value={tplBody} onChange={(e) => setTplBody(e.target.value)} placeholder="Dear {{recipient_name}}, regarding {{patient_name}}..." />
          </FormField>
        </div>
      </Modal>

      {/* Referral Modal */}
      <Modal
        open={refOpen}
        onClose={() => setRefOpen(false)}
        title={refEditId ? "Edit Referral Recipient" : "Add Referral Recipient"}
        description="Maintain demo specialists, hospitals, pathology labs, and imaging centers."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveRecipient}>Save Entry</Button>
          </>
        }
      >
        <div className="space-y-3">
          <FormField label="Name" required>
            <Input value={refName} onChange={(e) => setRefName(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category">
              <Select
                value={refCategory}
                onChange={(e) => setRefCategory(e.target.value as ReferralRecipient["category"])}
                options={[
                  { value: "Specialist", label: "Specialist" },
                  { value: "Hospital", label: "Hospital" },
                  { value: "Diagnostic Lab", label: "Diagnostic Lab" },
                  { value: "Imaging Center", label: "Imaging Center" },
                  { value: "Other", label: "Other" },
                ]}
              />
            </FormField>
            <FormField label="Specialty">
              <Input value={refSpecialty} onChange={(e) => setRefSpecialty(e.target.value)} />
            </FormField>
          </div>
          <FormField label="Hospital / Lab Name" required>
            <Input value={refHospital} onChange={(e) => setRefHospital(e.target.value)} />
          </FormField>
          <FormField label="Address">
            <Input value={refAddress} onChange={(e) => setRefAddress(e.target.value)} />
          </FormField>
          <FormField label="Phone (optional)">
            <Input value={refPhone} onChange={(e) => setRefPhone(e.target.value)} />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
