"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  Plus,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { GeneratedDocumentSheet } from "@/components/admin/documents/GeneratedDocumentSheet";
import {
  Button,
  DatePicker,
  FormField,
  Input,
  PageHeader,
  SearchableSelect,
  Select,
  Textarea,
} from "@/components/admin/ui";
import {
  calculateInclusiveDays,
  createDefaultLetterhead,
  DEMO_CERTIFICATE_WATERMARK,
  DOCUMENT_LANGUAGE_OPTIONS,
  getDocumentTypeDef,
  INVESTIGATION_CATALOG,
  resolveDocumentPlaceholders,
  SUPPORTED_PLACEHOLDERS,
  TYPOGRAPHY_PRESETS,
  validateDocumentForFinalization,
} from "@/lib/admin-documents";
import {
  deleteDocumentDraft,
  loadDocumentDraftForPatient,
  makeDocumentDraftKey,
  saveDocumentDraft,
} from "@/lib/admin-documents-drafts";
import type {
  DocumentFields,
  DocumentLanguage,
  ExtendedPaperSize,
  FitnessConclusion,
  GeneratedDocument,
  GeneratedDocumentType,
  InvestigationItem,
  InvestigationPriority,
  SummaryIncludedSections,
} from "@/lib/admin-documents-types";
import { useCustomPrintTemplates, useGlobalPrintSettings } from "@/lib/admin-print-assets";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

type Props = {
  initialType: GeneratedDocumentType;
  existingDocument?: GeneratedDocument | null;
  preselectedPatientId?: string;
  preselectedCaseId?: string;
  preselectedRxId?: string;
  templateId?: string;
};

const DEFAULT_SUMMARY_SECTIONS: SummaryIncludedSections = {
  patientInfo: true,
  chiefComplaint: true,
  medicalHistory: true,
  allergies: true,
  vitals: true,
  diagnosis: true,
  finalizedPrescriptions: true,
  investigations: true,
  followUpPlan: true,
  advice: true,
  internalNotes: false,
};

export function CertificateBuilderClient({
  initialType,
  existingDocument,
  preselectedPatientId,
  preselectedCaseId,
  preselectedRxId,
  templateId,
}: Props) {
  const router = useRouter();
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const globalSettings = useGlobalPrintSettings();
  const customTemplates = useCustomPrintTemplates();

  const docType = existingDocument?.type ?? initialType;
  const def = getDocumentTypeDef(docType);

  const [title, setTitle] = useState(existingDocument?.title ?? def.title);
  const [language, setLanguage] = useState<DocumentLanguage>(
    existingDocument?.language ?? globalSettings.defaultLanguage ?? "en",
  );
  const [patientId, setPatientId] = useState(
    existingDocument?.patientId ?? preselectedPatientId ?? "",
  );
  const [relatedCaseId, setRelatedCaseId] = useState(
    existingDocument?.relatedCaseId ?? preselectedCaseId ?? "",
  );
  const [relatedPrescriptionId, setRelatedPrescriptionId] = useState(
    existingDocument?.relatedPrescriptionId ?? preselectedRxId ?? "",
  );
  const [issueDate, setIssueDate] = useState(() => existingDocument?.issueDate ?? getKolkataDateISO());
  const [issueTime, setIssueTime] = useState(existingDocument?.issueTime ?? "10:00");
  const [paperSize, setPaperSize] = useState<ExtendedPaperSize>(
    existingDocument?.paperSize ?? def.defaultPaper ?? "A4",
  );
  const [orientation, setOrientation] = useState<"portrait" | "landscape">(
    existingDocument?.orientation ?? "portrait",
  );
  const [selectedCustomTemplateId, setSelectedCustomTemplateId] = useState(
    existingDocument?.templateId ?? "",
  );
  const [fields, setFields] = useState<DocumentFields>(() => {
    if (existingDocument) return existingDocument.fields;
    return {
      addressedTo: def.isCertificate ? "Whom It May Concern" : "",
      purpose: "",
      subject: "",
      clinicalStatement: "",
      diagnosisText: "",
      remarks: "",
      fitnessConclusion: "",
      leaveStartDate: "",
      leaveEndDate: "",
      leaveDaysCount: null,
      investigationItems: [],
      summarySections: { ...DEFAULT_SUMMARY_SECTIONS },
    };
  });
  const [internalNotes, setInternalNotes] = useState(existingDocument?.internalNotes ?? "");
  const [reviewedByDoctor, setReviewedByDoctor] = useState(
    existingDocument?.reviewedByDoctor ?? false,
  );
  const [customInvName, setCustomInvName] = useState("");
  const [customInvPriority, setCustomInvPriority] = useState<InvestigationPriority>("Routine");
  const [customInvFasting, setCustomInvFasting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [templateApplied, setTemplateApplied] = useState(false);
  const [restoredDraftAt, setRestoredDraftAt] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => {
    const base = existingDocument?.id ?? `new-${docType}`;
    return `fin-${base}-${issueDate}`;
  });
  const [invCounter, setInvCounter] = useState(1);

  const patients = useMemo(() => state?.patients ?? [], [state?.patients]);
  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === patientId) ?? null,
    [patients, patientId],
  );
  const patientCases = useMemo(
    () => (state?.clinicalCases ?? []).filter((c) => c.patientId === patientId),
    [state?.clinicalCases, patientId],
  );
  const patientVisits = useMemo(
    () => (state?.consultationVisits ?? []).filter((v) => v.patientId === patientId),
    [state?.consultationVisits, patientId],
  );
  const patientRxs = useMemo(
    () =>
      (state?.digitalPrescriptions ?? []).filter(
        (rx) => rx.patientId === patientId && rx.status !== "Draft",
      ),
    [state?.digitalPrescriptions, patientId],
  );
  const latestVital = useMemo(() => {
    const vitals = (state?.vitals ?? []).filter((v) => v.patientId === patientId);
    return vitals.sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  }, [state?.vitals, patientId]);

  const referralRecipients = state?.referralRecipients ?? [];
  const docTemplates = useMemo(() => state?.documentTemplates ?? [], [state?.documentTemplates]);
  const favInvestigations = state?.documentMeta?.favouriteInvestigationNames ?? [];

  const draftKey = makeDocumentDraftKey({
    documentId: existingDocument?.id,
    patientId,
    type: docType,
  });

  // Restore patient-scoped draft cleanly inside async timeout (prevents sync setState lint error)
  useEffect(() => {
    if (existingDocument || !patientId) return;
    const found = loadDocumentDraftForPatient(draftKey, patientId);
    if (!found) return;
    const timer = window.setTimeout(() => {
      setTitle(found.title);
      setLanguage(found.language);
      setFields(found.fields);
      setInternalNotes(found.internalNotes ?? "");
      setPaperSize(found.paperSize);
      setOrientation(found.orientation);
      setRestoredDraftAt(found.savedAt);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey, existingDocument, patientId]);

  // Apply skeleton template when templateId query param is provided
  useEffect(() => {
    if (existingDocument || !templateId || templateApplied) return;
    const tpl = docTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    const timer = window.setTimeout(() => {
      setLanguage(tpl.language);
      setFields((prev) => ({
        ...prev,
        purpose: tpl.defaultPurpose ?? prev.purpose,
        subject: tpl.defaultSubject
          ? resolveDocumentPlaceholders(tpl.defaultSubject, {
              patient_name: selectedPatient?.name,
              patient_id: selectedPatient?.id,
              patient_age: selectedPatient?.age,
              patient_gender: selectedPatient?.gender,
              doctor_name: state?.doctor?.name,
              clinic_name: state?.doctor?.clinicName,
              date: issueDate,
            }).resolved
          : prev.subject,
        bodyPlainText: tpl.bodyTemplateText
          ? resolveDocumentPlaceholders(tpl.bodyTemplateText, {
              patient_name: selectedPatient?.name,
              patient_id: selectedPatient?.id,
              patient_age: selectedPatient?.age,
              patient_gender: selectedPatient?.gender,
              doctor_name: state?.doctor?.name,
              clinic_name: state?.doctor?.clinicName,
              date: issueDate,
            }).resolved
          : prev.bodyPlainText,
      }));
      setTemplateApplied(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [docTemplates, existingDocument, issueDate, selectedPatient, state?.doctor, templateApplied, templateId]);

  const leaveCalc = useMemo(() => {
    if (!fields.leaveStartDate && !fields.leaveEndDate) return { days: null as number | null };
    return calculateInclusiveDays(fields.leaveStartDate, fields.leaveEndDate);
  }, [fields.leaveStartDate, fields.leaveEndDate]);

  const selectedTemplateOverride = useMemo(
    () => customTemplates.find((t) => t.id === selectedCustomTemplateId) ?? null,
    [customTemplates, selectedCustomTemplateId],
  );

  const previewDoc: GeneratedDocument = useMemo(() => {
    const letterhead =
      selectedTemplateOverride?.letterhead ??
      existingDocument?.letterheadSnapshot ??
      createDefaultLetterhead({
        doctorName: state?.doctor.name ?? "Dr. Vijay J. Sagar",
        qualification: state?.doctor.degree ?? "BHMS",
      });
    return {
      id: existingDocument?.id ?? "PREVIEW",
      documentNumber: existingDocument?.documentNumber ?? `PREVIEW-${def.prefix}`,
      category: def.category,
      type: docType,
      title,
      status: existingDocument?.status ?? "Draft",
      language,
      patientId: patientId || "UNSELECTED",
      patientName: selectedPatient?.name ?? "Select a Patient",
      relatedCaseId: relatedCaseId || undefined,
      relatedPrescriptionId: relatedPrescriptionId || undefined,
      issueDate,
      issueTime,
      doctorName: state?.doctor.name ?? "Dr. Vijay J. Sagar",
      doctorDegree: state?.doctor.degree ?? "BHMS",
      fields: {
        ...fields,
        leaveDaysCount: leaveCalc.days,
      },
      letterheadSnapshot: letterhead,
      typographySnapshot: selectedTemplateOverride?.typography ?? { ...TYPOGRAPHY_PRESETS.standard },
      paperSize,
      orientation,
      margins: existingDocument?.margins ?? { top: 12, right: 14, bottom: 12, left: 14 },
      reviewedByDoctor,
      version: existingDocument?.version ?? 1,
      revisions: existingDocument?.revisions ?? [],
      internalNotes,
      isDemoWatermarkRequired: def.isCertificate,
      activity: [],
      createdAt: "",
      updatedAt: "",
      printCount: 0,
    };
  }, [
    def,
    docType,
    existingDocument,
    fields,
    internalNotes,
    issueDate,
    issueTime,
    language,
    leaveCalc.days,
    orientation,
    paperSize,
    patientId,
    relatedCaseId,
    relatedPrescriptionId,
    reviewedByDoctor,
    selectedPatient,
    selectedTemplateOverride,
    state?.doctor.degree,
    state?.doctor.name,
    title,
  ]);

  const activeCase = patientCases.find((c) => c.id === relatedCaseId) ?? patientCases[0] ?? null;
  const activeVisit = patientVisits.find((v) => v.caseId === activeCase?.id) ?? patientVisits[0] ?? null;
  const activeRx = patientRxs.find((r) => r.id === relatedPrescriptionId) ?? patientRxs[0] ?? null;

  const updateField = <K extends keyof DocumentFields>(key: K, val: DocumentFields[K]) => {
    setFields((prev) => ({ ...prev, [key]: val }));
  };

  const insertPlaceholder = (token: string) => {
    const resolved = selectedPatient
      ? resolveDocumentPlaceholders(token, {
          patient_name: selectedPatient.name,
          patient_id: selectedPatient.id,
          patient_age: selectedPatient.age,
          patient_gender: selectedPatient.gender,
          doctor_name: state?.doctor?.name,
          clinic_name: state?.doctor?.clinicName,
          date: issueDate,
        }).resolved
      : token;
    if (def.category === "custom_document" || def.category === "patient_document") {
      updateField("bodyPlainText", `${fields.bodyPlainText ?? ""}${fields.bodyPlainText ? " " : ""}${resolved}`);
    } else {
      updateField("clinicalStatement", `${fields.clinicalStatement ?? ""}${fields.clinicalStatement ? " " : ""}${resolved}`);
    }
  };

  const addInvestigation = (name: string, category: string, sampleType?: string, defaultFasting = false) => {
    const clean = name.trim();
    if (!clean) return;
    const current = fields.investigationItems ?? [];
    if (current.some((i) => i.name.toLowerCase() === clean.toLowerCase())) {
      notify("This investigation is already in the list.", "info");
      return;
    }
    const item: InvestigationItem = {
      id: `inv-${invCounter}`,
      name: clean,
      category,
      priority: customInvPriority,
      fastingRequired: defaultFasting,
      sampleType,
      status: "Requested",
    };
    setInvCounter((c) => c + 1);
    updateField("investigationItems", [...current, item]);
    setCustomInvName("");
    setCustomInvFasting(false);
  };

  const removeInvestigation = (id: string) => {
    updateField(
      "investigationItems",
      (fields.investigationItems ?? []).filter((i) => i.id !== id),
    );
  };

  const handleSaveDraft = (status: "Draft" | "In Review" = "Draft") => {
    if (!patientId) {
      notify("Select a patient before saving.", "error");
      return;
    }
    const nextFields: DocumentFields = { ...fields, leaveDaysCount: leaveCalc.days };
    if (patientId) {
      saveDocumentDraft({
        draftKey,
        patientId,
        documentId: existingDocument?.id,
        type: docType,
        title,
        language,
        issueDate,
        issueTime,
        relatedCaseId: relatedCaseId || undefined,
        relatedPrescriptionId: relatedPrescriptionId || undefined,
        templateId: selectedCustomTemplateId || undefined,
        fields: nextFields,
        internalNotes,
        paperSize,
        orientation,
        margins: existingDocument?.margins ?? { top: 12, right: 14, bottom: 12, left: 14 },
      });
    }
    const res = clinicActions.saveGeneratedDocumentDraft({
      id: existingDocument?.id,
      type: docType,
      title,
      language,
      patientId,
      relatedCaseId: relatedCaseId || undefined,
      relatedPrescriptionId: relatedPrescriptionId || undefined,
      issueDate,
      issueTime,
      templateId: selectedCustomTemplateId || undefined,
      fields: nextFields,
      paperSize,
      orientation,
      margins: existingDocument?.margins ?? { top: 12, right: 14, bottom: 12, left: 14 },
      internalNotes,
      reviewedByDoctor,
      status,
    });
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    deleteDocumentDraft(draftKey);
    notify(status === "In Review" ? "Marked In Review." : "Document draft saved.", "success");
    if (!existingDocument) {
      router.push(`/admin/certificates/${res.document.id}/edit`);
    }
  };

  const handleFinalize = () => {
    const check = validateDocumentForFinalization({
      type: docType,
      patientId,
      issueDate,
      fields: { ...fields, leaveDaysCount: leaveCalc.days },
      reviewedByDoctor,
    });
    if (!check.ok) {
      setValidationErrors(check.errors);
      notify(check.errors[0], "error");
      return;
    }
    setValidationErrors([]);

    let targetId = existingDocument?.id;
    const saveRes = clinicActions.saveGeneratedDocumentDraft({
      id: targetId,
      type: docType,
      title,
      language,
      patientId,
      relatedCaseId: relatedCaseId || undefined,
      relatedPrescriptionId: relatedPrescriptionId || undefined,
      issueDate,
      issueTime,
      templateId: selectedCustomTemplateId || undefined,
      fields: { ...fields, leaveDaysCount: leaveCalc.days },
      paperSize,
      orientation,
      margins: existingDocument?.margins ?? { top: 12, right: 14, bottom: 12, left: 14 },
      internalNotes,
      reviewedByDoctor: true,
    });
    if (!saveRes.ok) {
      notify(saveRes.error, "error");
      return;
    }
    targetId = saveRes.document.id;

    const finRes = clinicActions.finalizeGeneratedDocument({
      id: targetId,
      idempotencyKey,
      reviewedByDoctor: true,
      letterhead: selectedTemplateOverride?.letterhead,
      typography: selectedTemplateOverride?.typography,
    });
    if (!finRes.ok) {
      notify(finRes.error, "error");
      return;
    }
    deleteDocumentDraft(draftKey);
    notify(`Finalized ${finRes.document.documentNumber} with immutable snapshot.`, "success");
    router.push(`/admin/certificates/${finRes.document.id}`);
  };

  const isSummaryType = docType === "treatment_summary" || docType === "consultation_summary";

  return (
    <div className="space-y-5">
      <PageHeader
        icon={FileCheck2}
        title={existingDocument ? `Edit ${existingDocument.documentNumber}` : `New ${def.title}`}
        description={def.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={existingDocument ? `/admin/certificates/${existingDocument.id}` : "/admin/certificates/new"}>
              <Button variant="secondary" size="sm" icon={ArrowLeft}>
                Back
              </Button>
            </Link>
            <Button variant="secondary" size="sm" icon={Save} onClick={() => handleSaveDraft("Draft")}>
              Save Draft
            </Button>
            <Button size="sm" icon={CheckCircle2} onClick={handleFinalize}>
              Finalize Document
            </Button>
          </div>
        }
      />

      {def.isCertificate && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2 text-xs text-amber-900">
          <strong>Unremovable Demo Watermark:</strong> &ldquo;{DEMO_CERTIFICATE_WATERMARK}&rdquo; is permanently stamped in preview and print. All statements and fitness conclusions must be entered manually.
        </div>
      )}

      {restoredDraftAt && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-900">
          <span>Restored unsaved local draft for this patient.</span>
          <button
            type="button"
            onClick={() => {
              deleteDocumentDraft(draftKey);
              setRestoredDraftAt(null);
            }}
            className="font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {validationErrors.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <p className="font-semibold">Please resolve before finalizing:</p>
          <ul className="mt-1 list-disc pl-4">
            {validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Form Column */}
        <div className="space-y-5 xl:col-span-6">
          <section className="space-y-4 rounded-xl border border-[#e5e9ec] bg-white p-5">
            <h2 className="text-sm font-bold text-[#112420]">Document Metadata & Patient</h2>
            <FormField label="Document Title" required>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </FormField>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Patient" required>
                <SearchableSelect
                  value={patientId}
                  onChange={setPatientId}
                  placeholder="Select patient..."
                  options={patients.map((p) => ({
                    value: p.id,
                    label: `${p.name} (${p.id})`,
                    subtitle: `${p.age}y / ${p.gender}`,
                  }))}
                />
              </FormField>
              <FormField label="Document Language">
                <Select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as DocumentLanguage)}
                  options={DOCUMENT_LANGUAGE_OPTIONS.map((l) => ({
                    value: l.value,
                    label: `${l.label} (${l.nativeLabel})`,
                  }))}
                />
              </FormField>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <FormField label="Issue Date" required>
                <DatePicker value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
              </FormField>
              <FormField label="Issue Time">
                <Input type="time" value={issueTime} onChange={(e) => setIssueTime(e.target.value)} />
              </FormField>
              <FormField label="Paper Size">
                <Select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as ExtendedPaperSize)}
                  options={[
                    { value: "A4", label: "A4" },
                    { value: "A5", label: "A5" },
                    { value: "A6", label: "A6" },
                  ]}
                />
              </FormField>
              <FormField label="Orientation">
                <Select
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as "portrait" | "landscape")}
                  options={[
                    { value: "portrait", label: "Portrait" },
                    { value: "landscape", label: "Landscape" },
                  ]}
                />
              </FormField>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Link Clinical Case (optional)">
                <Select
                  value={relatedCaseId}
                  onChange={(e) => setRelatedCaseId(e.target.value)}
                  options={[
                    { value: "", label: "None" },
                    ...patientCases.map((c) => ({
                      value: c.id,
                      label: `${c.caseNumber} — ${c.primaryComplaint || "Case"}`,
                    })),
                  ]}
                />
              </FormField>
              <FormField label="Letterhead Design Template">
                <Select
                  value={selectedCustomTemplateId}
                  onChange={(e) => setSelectedCustomTemplateId(e.target.value)}
                  options={[
                    { value: "", label: "Default Clinic Letterhead" },
                    ...customTemplates
                      .filter((t) => !t.archived)
                      .map((t) => ({ value: t.id, label: `${t.name} (${t.paperSize})` })),
                  ]}
                />
              </FormField>
            </div>
          </section>

          {/* Referral Recipient */}
          {def.requiresRecipient && (
            <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112420]">Referral Recipient</h2>
              <Select
                value={fields.recipientId ?? ""}
                onChange={(e) => {
                  const pick = referralRecipients.find((r) => r.id === e.target.value);
                  if (!pick) return;
                  setFields((prev) => ({
                    ...prev,
                    recipientId: pick.id,
                    recipientName: pick.name,
                    recipientSpecialty: pick.specialty,
                    recipientFacility: pick.hospitalOrLab,
                    recipientAddress: pick.address,
                  }));
                }}
                options={[
                  { value: "", label: "Pick from directory (or enter manually below)..." },
                  ...referralRecipients.map((r) => ({
                    value: r.id,
                    label: `${r.name} — ${r.hospitalOrLab}`,
                  })),
                ]}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Recipient Name" required>
                  <Input value={fields.recipientName ?? ""} onChange={(e) => updateField("recipientName", e.target.value)} />
                </FormField>
                <FormField label="Specialty">
                  <Input value={fields.recipientSpecialty ?? ""} onChange={(e) => updateField("recipientSpecialty", e.target.value)} />
                </FormField>
                <FormField label="Hospital / Lab">
                  <Input value={fields.recipientFacility ?? ""} onChange={(e) => updateField("recipientFacility", e.target.value)} />
                </FormField>
                <FormField label="Urgency">
                  <Select
                    value={fields.referralUrgency ?? "Routine"}
                    onChange={(e) => updateField("referralUrgency", e.target.value as InvestigationPriority)}
                    options={[
                      { value: "Routine", label: "Routine" },
                      { value: "Urgent", label: "Urgent" },
                      { value: "Stat", label: "Stat" },
                    ]}
                  />
                </FormField>
              </div>
              <FormField label="Reason for Referral" required>
                <Textarea rows={3} value={fields.reasonForReferral ?? ""} onChange={(e) => updateField("reasonForReferral", e.target.value)} />
              </FormField>
              <FormField label="Relevant Clinical History">
                <Textarea rows={2} value={fields.relevantHistory ?? ""} onChange={(e) => updateField("relevantHistory", e.target.value)} />
              </FormField>
              <FormField label="Current Treatment">
                <Textarea rows={2} value={fields.currentTreatment ?? ""} onChange={(e) => updateField("currentTreatment", e.target.value)} />
              </FormField>
              <FormField label="Specific Clinical Question / Request">
                <Textarea rows={2} value={fields.specificQuestion ?? ""} onChange={(e) => updateField("specificQuestion", e.target.value)} />
              </FormField>
            </section>
          )}

          {/* Fitness Decision (NO default selection!) */}
          {def.requiresFitnessDecision && (
            <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112420]">Fitness Conclusion (Doctor-Selected Only)</h2>
              <p className="text-xs text-[#5a696c]">
                No default conclusion is pre-selected. Choose explicitly based on clinical examination.
              </p>
              <Select
                value={fields.fitnessConclusion ?? ""}
                onChange={(e) => updateField("fitnessConclusion", e.target.value as FitnessConclusion)}
                options={[
                  { value: "", label: "— Select Conclusion (Required) —" },
                  { value: "Fit", label: "Fit" },
                  { value: "Temporarily Unfit", label: "Temporarily Unfit" },
                  { value: "Fit with Restrictions", label: "Fit with Restrictions" },
                  { value: "Pending Review", label: "Pending Review" },
                  { value: "Custom", label: "Custom Statement" },
                ]}
              />
              {fields.fitnessConclusion === "Custom" && (
                <FormField label="Custom Fitness Statement" required>
                  <Input
                    value={fields.fitnessCustomText ?? ""}
                    onChange={(e) => updateField("fitnessCustomText", e.target.value)}
                  />
                </FormField>
              )}
              <FormField label="Duty Restrictions / Notes (optional)">
                <Input
                  value={fields.fitnessRestrictions ?? ""}
                  onChange={(e) => updateField("fitnessRestrictions", e.target.value)}
                />
              </FormField>
            </section>
          )}

          {/* Leave Dates */}
          {def.requiresLeaveDates && (
            <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112420]">Leave Period (Inclusive Calendar Days)</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField label="Start Date" required>
                  <DatePicker value={fields.leaveStartDate ?? ""} onChange={(e) => updateField("leaveStartDate", e.target.value)} />
                </FormField>
                <FormField label="End Date" required>
                  <DatePicker value={fields.leaveEndDate ?? ""} onChange={(e) => updateField("leaveEndDate", e.target.value)} />
                </FormField>
                <FormField label="Return Date (optional)">
                  <DatePicker value={fields.returnDate ?? ""} onChange={(e) => updateField("returnDate", e.target.value)} />
                </FormField>
              </div>
              {leaveCalc.error ? (
                <p className="text-xs font-semibold text-rose-700">{leaveCalc.error}</p>
              ) : leaveCalc.days !== null ? (
                <p className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
                  Inclusive leave duration: {leaveCalc.days} day(s)
                </p>
              ) : null}
            </section>
          )}

          {/* Investigations Builder */}
          {def.requiresInvestigations && (
            <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112420]">Investigation Requests</h2>
              <FormField label="Clinical Indication">
                <Input
                  value={fields.clinicalIndication ?? ""}
                  onChange={(e) => updateField("clinicalIndication", e.target.value)}
                  placeholder="Optional reason for ordering tests"
                />
              </FormField>
              <div className="flex flex-wrap gap-1.5">
                {INVESTIGATION_CATALOG.slice(0, 12).map((cat) => {
                  const isFav = favInvestigations.includes(cat.name);
                  return (
                    <div key={cat.name} className="inline-flex items-center rounded-lg border border-[#d6e4df] bg-[#f4faf7] text-xs">
                      <button
                        type="button"
                        onClick={() => addInvestigation(cat.name, cat.category, cat.sampleType, cat.defaultFasting)}
                        className="px-2 py-1 font-medium text-[#046c4b] hover:bg-[#e5f5ee]"
                      >
                        + {cat.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => clinicActions.toggleFavouriteInvestigation(cat.name)}
                        aria-label={`Favourite ${cat.name}`}
                        className="border-l border-[#d6e4df] px-1.5 py-1 text-slate-400 hover:text-amber-500"
                      >
                        <Star className={`size-3 ${isFav ? "fill-amber-400 text-amber-500" : ""}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <Input
                    value={customInvName}
                    onChange={(e) => setCustomInvName(e.target.value)}
                    placeholder="Add custom investigation..."
                  />
                </div>
                <div className="sm:col-span-3">
                  <Select
                    value={customInvPriority}
                    onChange={(e) => setCustomInvPriority(e.target.value as InvestigationPriority)}
                    options={[
                      { value: "Routine", label: "Routine" },
                      { value: "Urgent", label: "Urgent" },
                      { value: "Stat", label: "Stat" },
                    ]}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    icon={Plus}
                    onClick={() => addInvestigation(customInvName, "Other", undefined, customInvFasting)}
                  >
                    Add
                  </Button>
                </div>
              </div>
              {(fields.investigationItems ?? []).length > 0 && (
                <ul className="divide-y divide-[#eef2f3] rounded-lg border border-[#e5e9ec]">
                  {(fields.investigationItems ?? []).map((item) => (
                    <li key={item.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span>
                        <strong className="text-[#112420]">{item.name}</strong> · {item.priority}
                        {item.fastingRequired ? " · Fasting" : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeInvestigation(item.id)}
                        className="text-rose-600 hover:text-rose-800"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Clinical / Treatment Summary Section Selection */}
          {isSummaryType && (
            <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112420]">Summary Sections to Include</h2>
              <FormField label="Linked Finalized Prescription">
                <Select
                  value={relatedPrescriptionId}
                  onChange={(e) => setRelatedPrescriptionId(e.target.value)}
                  options={[
                    { value: "", label: "Latest finalized prescription (if any)" },
                    ...patientRxs.map((r) => ({
                      value: r.id,
                      label: `${r.prescriptionNumber} (${r.date})`,
                    })),
                  ]}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(Object.keys(DEFAULT_SUMMARY_SECTIONS) as Array<keyof SummaryIncludedSections>).map((key) => {
                  const checked = fields.summarySections?.[key] ?? DEFAULT_SUMMARY_SECTIONS[key];
                  return (
                    <label
                      key={key}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                        key === "internalNotes" ? "border-rose-200 bg-rose-50/40" : "border-[#e5e9ec]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          updateField("summarySections", {
                            ...(fields.summarySections ?? DEFAULT_SUMMARY_SECTIONS),
                            [key]: e.target.checked,
                          })
                        }
                      />
                      <span className="capitalize">
                        {key.replace(/([A-Z])/g, " $1")}
                        {key === "internalNotes" ? " (excluded by default)" : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>
          )}

          {/* Statement / Body Content */}
          <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-5">
            <h2 className="text-sm font-bold text-[#112420]">Content & Doctor&apos;s Statement</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Addressed To">
                <Input value={fields.addressedTo ?? ""} onChange={(e) => updateField("addressedTo", e.target.value)} />
              </FormField>
              <FormField label="Purpose">
                <Input value={fields.purpose ?? ""} onChange={(e) => updateField("purpose", e.target.value)} />
              </FormField>
            </div>
            <FormField label="Subject">
              <Input value={fields.subject ?? ""} onChange={(e) => updateField("subject", e.target.value)} />
            </FormField>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#5a696c]">Insert:</span>
              {SUPPORTED_PLACEHOLDERS.slice(0, 7).map((p) => (
                <button
                  key={p.token}
                  type="button"
                  onClick={() => insertPlaceholder(p.token)}
                  className="rounded border border-[#d6e4df] bg-[#f4faf7] px-2 py-0.5 font-mono text-[10px] text-[#046c4b] hover:bg-[#e5f5ee]"
                >
                  {p.token}
                </button>
              ))}
            </div>
            {def.category === "custom_document" || def.category === "patient_document" ? (
              <FormField label="Document Body (Plain Text / Unicode)">
                <Textarea
                  rows={5}
                  value={fields.bodyPlainText ?? ""}
                  onChange={(e) => updateField("bodyPlainText", e.target.value)}
                />
              </FormField>
            ) : (
              <FormField label="Doctor's Clinical Statement" required={def.requiresDoctorStatement}>
                <Textarea
                  rows={4}
                  value={fields.clinicalStatement ?? ""}
                  onChange={(e) => updateField("clinicalStatement", e.target.value)}
                  placeholder="Enter exact clinical statement manually..."
                />
              </FormField>
            )}
            <FormField label="Clinical Diagnosis (optional)">
              <Input value={fields.diagnosisText ?? ""} onChange={(e) => updateField("diagnosisText", e.target.value)} />
            </FormField>
            <FormField label="Additional Remarks (optional)">
              <Textarea rows={2} value={fields.remarks ?? ""} onChange={(e) => updateField("remarks", e.target.value)} />
            </FormField>
            <FormField label="Internal Notes (never exported in CSV / search / timeline)">
              <Textarea rows={2} value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} />
            </FormField>
          </section>

          {/* Review Gate */}
          <section className="rounded-xl border border-[#d6e4df] bg-[#f4faf7] p-4">
            <label className="flex items-start gap-2.5 text-xs text-[#0f2e26]">
              <input
                type="checkbox"
                checked={reviewedByDoctor}
                onChange={(e) => setReviewedByDoctor(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Doctor Review Confirmation:</strong> I confirm that all patient details, dates, and manually entered statements in this document have been reviewed before finalization.
              </span>
            </label>
          </section>
        </div>

        {/* Right Live Preview Column */}
        <div className="xl:col-span-6">
          <div className="sticky top-20 rounded-xl border border-[#e5e9ec] bg-[#eef2f1] p-4">
            <div className="mb-3 flex items-center justify-between text-xs text-[#4d5c60]">
              <span className="font-semibold">Live Document Preview ({paperSize} · {orientation})</span>
              <span className="uppercase">{language}</span>
            </div>
            <div className="overflow-auto pb-4">
              <GeneratedDocumentSheet
                document={previewDoc}
                patient={selectedPatient}
                relatedCase={activeCase}
                relatedVisit={activeVisit}
                relatedPrescription={activeRx}
                latestVital={latestVital}
                templateOverride={selectedTemplateOverride}
                scale={paperSize === "A4" ? 0.62 : 0.78}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
