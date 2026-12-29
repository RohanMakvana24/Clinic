"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Archive,
  ArrowLeft,
  CalendarClock,
  ClipboardPenLine,
  Edit3,
  FilePlus2,
  FileText,
  FlaskConical,
  History,
  Lock,
  Paperclip,
  Printer,
  RefreshCcw,
  RotateCcw,
  Stethoscope,
  User,
} from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import {
  Button,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/admin/ui";
import type {
  CaseRevisionChange,
  ConsultationVisit,
} from "@/lib/admin-case-types";
import {
  SYSTEMIC_EXAM_META,
  getVisitPrimaryComplaintText,
  getVisitPrimaryDiagnosisText,
} from "@/lib/admin-cases";
import { formatDate, formatTime } from "@/lib/admin-format";
import { clinicActions } from "@/lib/admin-store";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${formatDate(iso.slice(0, 10))} · ${d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

type DetailsTab =
  | "overview"
  | "visits"
  | "findings"
  | "homeopathy"
  | "investigations"
  | "prescriptions"
  | "followups"
  | "documents"
  | "activity";

const TABS: Array<{ id: DetailsTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "visits", label: "Visits" },
  { id: "findings", label: "Findings" },
  { id: "homeopathy", label: "Homeopathy" },
  { id: "investigations", label: "Investigations" },
  { id: "prescriptions", label: "Prescriptions" },
  { id: "followups", label: "Follow-ups" },
  { id: "documents", label: "Documents" },
  { id: "activity", label: "Activity & Amendments" },
];

export function CaseDetailsClient({ caseId }: { caseId: string }) {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<DetailsTab>("overview");
  const [selectedVisitId, setSelectedVisitId] = useState<string>("");
  const [amendOpen, setAmendOpen] = useState(false);
  const [amendReason, setAmendReason] = useState("");
  const [amendField, setAmendField] = useState<
    "assessment" | "treatment" | "advice" | "complaints"
  >("assessment");
  const [amendValue, setAmendValue] = useState("");

  const activeCase = useMemo(
    () => (state?.clinicalCases ?? []).find((c) => c.id === caseId) ?? null,
    [state, caseId],
  );

  const caseVisits = useMemo(() => {
    const list = (state?.consultationVisits ?? []).filter(
      (v) => v.caseId === caseId,
    );
    return [...list].sort((a, b) => b.visitNumber - a.visitNumber);
  }, [state, caseId]);

  const activeVisit: ConsultationVisit | null = useMemo(() => {
    if (caseVisits.length === 0) return null;
    if (selectedVisitId) {
      return caseVisits.find((v) => v.id === selectedVisitId) ?? caseVisits[0];
    }
    return caseVisits[0];
  }, [caseVisits, selectedVisitId]);

  const patient = useMemo(
    () =>
      activeCase
        ? (state?.patients ?? []).find((p) => p.id === activeCase.patientId) ??
          null
        : null,
    [state, activeCase],
  );

  const caseRevisions = useMemo(
    () =>
      (state?.caseRevisions ?? [])
        .filter((r) => r.caseId === caseId)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [state, caseId],
  );

  const caseActivities = useMemo(
    () =>
      (state?.caseActivityLogs ?? [])
        .filter((a) => a.caseId === caseId)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [state, caseId],
  );

  const caseFollowUps = useMemo(
    () => (state?.followUps ?? []).filter((f) => f.caseId === caseId),
    [state, caseId],
  );

  const linkedPrescriptions = useMemo(
    () =>
      (state?.prescriptions ?? []).filter((rx) => rx.caseId === caseId),
    [state, caseId],
  );

  const linkedDocuments = useMemo(() => {
    if (!state || !activeCase) return [];
    const attachedIds = new Set(
      caseVisits.flatMap((v) => v.attachments.map((a) => a.documentId)),
    );
    return state.documents.filter(
      (d) => d.patientId === activeCase.patientId && attachedIds.has(d.id),
    );
  }, [state, activeCase, caseVisits]);

  if (!state) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-2xl bg-white" />
        <div className="h-96 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!activeCase) {
    return (
      <EmptyState
        icon={FileText}
        title="Clinical case not found"
        description="The requested case ID does not exist in the clinic store."
        action={
          <Button
            variant="outline"
            icon={ArrowLeft}
            onClick={() => router.push("/admin/cases")}
          >
            Back to Case Directory
          </Button>
        }
      />
    );
  }

  const handleStartFollowUp = () => {
    const visit = clinicActions.startFollowUpVisit({
      caseId: activeCase.id,
      referenceVisitId: activeVisit?.id,
    });
    notify(`Started Follow-up Visit #${visit.visitNumber}`);
    router.push(
      `/admin/cases/${encodeURIComponent(activeCase.id)}/follow-up?visitId=${encodeURIComponent(visit.id)}`,
    );
  };

  const openAmendmentModal = () => {
    if (!activeVisit) return;
    setAmendReason("");
    setAmendField("assessment");
    setAmendValue(
      activeVisit.clinicalAssessment.provisionalDiagnosis ||
        activeVisit.clinicalAssessment.summary ||
        "",
    );
    setAmendOpen(true);
  };

  const handleFieldChange = (
    nextField: "assessment" | "treatment" | "advice" | "complaints",
  ) => {
    setAmendField(nextField);
    if (!activeVisit) return;
    if (nextField === "assessment") {
      setAmendValue(
        activeVisit.clinicalAssessment.provisionalDiagnosis ||
          activeVisit.clinicalAssessment.summary ||
          "",
      );
    } else if (nextField === "treatment") {
      setAmendValue(
        activeVisit.treatmentPlan.planNotes ||
          activeVisit.treatmentPlan.approach ||
          "",
      );
    } else if (nextField === "advice") {
      setAmendValue(activeVisit.advice.generalInstructions || "");
    } else {
      setAmendValue(getVisitPrimaryComplaintText(activeVisit));
    }
  };

  const handleSubmitAmendment = () => {
    if (!activeVisit) return;
    const reason = amendReason.trim();
    if (!reason) {
      notify("Please enter a reason for this amendment.");
      return;
    }

    const updated = amendValue.trim();
    let previous = "";
    let fieldLabel = "";
    if (amendField === "assessment") {
      fieldLabel = "Clinical Assessment / Provisional Diagnosis";
      previous =
        activeVisit.clinicalAssessment.provisionalDiagnosis ||
        activeVisit.clinicalAssessment.summary ||
        "";
    } else if (amendField === "treatment") {
      fieldLabel = "Treatment Plan Notes";
      previous =
        activeVisit.treatmentPlan.planNotes ||
        activeVisit.treatmentPlan.approach ||
        "";
    } else if (amendField === "advice") {
      fieldLabel = "Patient General Instructions";
      previous = activeVisit.advice.generalInstructions || "";
    } else {
      fieldLabel = "Chief Complaint Summary";
      previous = getVisitPrimaryComplaintText(activeVisit);
    }

    const changes: CaseRevisionChange[] = [
      {
        field: fieldLabel,
        previousValue: previous || "(empty)",
        updatedValue: updated || "(empty)",
      },
    ];

    const rev = clinicActions.addVisitAmendment({
      caseId: activeCase.id,
      visitId: activeVisit.id,
      reason,
      changes,
      applyPatch: (v) => {
        if (amendField === "assessment") {
          return {
            ...v,
            clinicalAssessment: {
              ...v.clinicalAssessment,
              provisionalDiagnosis: updated,
            },
          };
        }
        if (amendField === "treatment") {
          return {
            ...v,
            treatmentPlan: {
              ...v.treatmentPlan,
              planNotes: updated,
            },
          };
        }
        if (amendField === "advice") {
          return {
            ...v,
            advice: {
              ...v.advice,
              generalInstructions: updated,
            },
          };
        }
        const first = v.chiefComplaints[0];
        return {
          ...v,
          chiefComplaints: first
            ? [{ ...first, complaint: updated }, ...v.chiefComplaints.slice(1)]
            : [{ id: `cc-${Date.now()}`, complaint: updated, duration: "", durationUnit: "Days" }],
        };
      },
    });
    setAmendOpen(false);
    notify(`Amendment ${rev.id} saved — original record preserved in history.`);
  };

  const handleToggleArchive = () => {
    if (activeCase.archivedAt) {
      clinicActions.restoreClinicalCase(activeCase.id);
      notify("Case restored from archive");
    } else {
      clinicActions.archiveClinicalCase(activeCase.id, "Archived from Case Details");
      notify("Case archived");
    }
  };

  const allInvestigations = caseVisits.flatMap((v) =>
    v.investigations.map((inv) => ({ ...inv, visitNumber: v.visitNumber, visitDate: v.date })),
  );

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        icon={FileText}
        title={activeCase.caseNumber}
        description={`${patient?.name ?? activeCase.patientName} (${activeCase.patientId}) · ${activeCase.category} · ${activeCase.defaultMode} · ${caseVisits.length} visit${caseVisits.length === 1 ? "" : "s"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => router.push("/admin/cases")}
            >
              Cases
            </Button>
            {activeVisit && (
              <Button
                variant="outline"
                size="sm"
                icon={Edit3}
                onClick={() =>
                  router.push(
                    `/admin/cases/${encodeURIComponent(activeCase.id)}/edit?visitId=${encodeURIComponent(activeVisit.id)}`,
                  )
                }
              >
                Edit Visit
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCcw}
              onClick={handleStartFollowUp}
            >
              Start Follow-up
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                router.push(
                  `/admin/billing/new?patientId=${encodeURIComponent(activeCase.patientId)}&caseId=${encodeURIComponent(activeCase.id)}`,
                )
              }
            >
              Generate Bill
            </Button>
            {activeVisit &&
              (activeVisit.status === "Completed" ||
                activeVisit.status === "Amended") && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={History}
                  onClick={openAmendmentModal}
                >
                  Add Amendment
                </Button>
              )}
            <Button
              size="sm"
              icon={Printer}
              onClick={() =>
                router.push(
                  `/admin/cases/${encodeURIComponent(activeCase.id)}/print${activeVisit ? `?visitId=${encodeURIComponent(activeVisit.id)}` : ""}`,
                )
              }
            >
              Print Case
            </Button>
          </div>
        }
      />

      {/* Patient & Case Metadata Strip */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-[#edf6f2] text-[#046c4b]">
              <User className="size-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/patients/${encodeURIComponent(activeCase.patientId)}`}
                  className="text-[15.5px] font-semibold text-[#162123] hover:text-[#046c4b] hover:underline"
                >
                  {patient?.name ?? activeCase.patientName}
                </Link>
                <StatusBadge status={activeCase.status} />
                {activeCase.archivedAt && (
                  <span className="rounded-md border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium text-[#92400e]">
                    Archived
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] text-[#647175]">
                {activeCase.patientId}
                {patient ? ` · ${patient.age}y / ${patient.gender} · ${patient.phone}` : ""}
                {patient?.allergies
                  ? ` · Allergies: ${patient.allergies}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {caseVisits.length > 1 && (
              <Select
                aria-label="Select visit"
                value={activeVisit?.id ?? ""}
                onChange={(e) => setSelectedVisitId(e.target.value)}
                options={caseVisits.map((v) => ({
                  value: v.id,
                  label: `Visit #${v.visitNumber} · ${formatDate(v.date)} (${v.status})`,
                }))}
                className="h-9 w-[240px]"
              />
            )}
            <Button
              variant="outline"
              size="sm"
              icon={activeCase.archivedAt ? RotateCcw : Archive}
              onClick={handleToggleArchive}
            >
              {activeCase.archivedAt ? "Restore" : "Archive"}
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-[#e5e9ec] pb-px">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`cursor-pointer whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors ${
              activeTab === t.id
                ? "border-[#046c4b] text-[#046c4b]"
                : "border-transparent text-[#5c696d] hover:text-[#162123]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && activeVisit && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-semibold text-[#162123]">
                  Visit #{activeVisit.visitNumber} Clinical Summary
                </h2>
                <StatusBadge status={activeVisit.status} />
              </div>
              <p className="mt-0.5 text-[12px] text-[#647175]">
                {formatDate(activeVisit.date)} at {formatTime(activeVisit.time)} ·{" "}
                {activeVisit.mode} · {activeVisit.assignedDoctor}
              </p>

              <div className="mt-4 space-y-3 text-[13px]">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                    Chief Complaints
                  </p>
                  <p className="mt-0.5 text-[#162123]">
                    {getVisitPrimaryComplaintText(activeVisit)}
                  </p>
                </div>
                {activeVisit.historyPresentIllness.description && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                      History of Present Illness
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap text-[#2c383b]">
                      {activeVisit.historyPresentIllness.description}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                    Clinical Assessment
                  </p>
                  <p className="mt-0.5 font-medium text-[#162123]">
                    {getVisitPrimaryDiagnosisText(activeVisit)}
                  </p>
                  {activeVisit.clinicalAssessment.summary && (
                    <p className="mt-1 whitespace-pre-wrap text-[#3d4b4f]">
                      {activeVisit.clinicalAssessment.summary}
                    </p>
                  )}
                </div>
                {(activeVisit.treatmentPlan.approach ||
                  activeVisit.treatmentPlan.planNotes) && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                      Treatment Plan
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap text-[#2c383b]">
                      {activeVisit.treatmentPlan.approach || ""}
                      {activeVisit.treatmentPlan.approach &&
                      activeVisit.treatmentPlan.planNotes
                        ? "\n"
                        : ""}
                      {activeVisit.treatmentPlan.planNotes || ""}
                    </p>
                  </div>
                )}
                {activeVisit.advice.generalInstructions && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                      Patient Advice ({activeVisit.advice.language})
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap text-[#2c383b]">
                      {activeVisit.advice.generalInstructions}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {activeVisit.internalNotes.text && (
              <div className="rounded-[14px] border border-[#e5e9ec] bg-white border-[#fde68a] bg-[#fffbeb]/60 p-4">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-[#92400e]">
                  <Lock className="size-3.5" />
                  Internal Doctor Notes (Private — Excluded from Patient Prints)
                </p>
                <p className="mt-2 whitespace-pre-wrap text-[13px] text-[#78350f]">
                  {activeVisit.internalNotes.text}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
              <h3 className="text-[13px] font-semibold text-[#162123]">
                Vitals Snapshot
              </h3>
              <dl className="mt-3 grid grid-cols-2 gap-2.5 text-[12.5px]">
                <div>
                  <dt className="text-[11px] text-[#647175]">BP</dt>
                  <dd className="font-mono font-medium">
                    {activeVisit.vitals.bpSystolic && activeVisit.vitals.bpDiastolic
                      ? `${activeVisit.vitals.bpSystolic}/${activeVisit.vitals.bpDiastolic}`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#647175]">Pulse</dt>
                  <dd className="font-mono font-medium">
                    {activeVisit.vitals.pulse ? `${activeVisit.vitals.pulse} bpm` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#647175]">Temp</dt>
                  <dd className="font-mono font-medium">
                    {activeVisit.vitals.temperature
                      ? `${activeVisit.vitals.temperature}°${activeVisit.vitals.temperatureUnit}`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#647175]">SpO2</dt>
                  <dd className="font-mono font-medium">
                    {activeVisit.vitals.spo2 ? `${activeVisit.vitals.spo2}%` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#647175]">Weight</dt>
                  <dd className="font-mono font-medium">
                    {activeVisit.vitals.weightKg ? `${activeVisit.vitals.weightKg} kg` : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#647175]">BMI</dt>
                  <dd className="font-mono font-medium">
                    {activeVisit.vitals.bmi ? `${activeVisit.vitals.bmi}` : "—"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
              <h3 className="text-[13px] font-semibold text-[#162123]">
                Next Follow-up & Actions
              </h3>
              <p className="mt-1.5 text-[12.5px] text-[#475458]">
                {activeCase.nextFollowUpDate
                  ? `Scheduled: ${formatDate(activeCase.nextFollowUpDate)}`
                  : "No follow-up date set."}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                <Link
                  href={`/admin/prescriptions/new?patientId=${encodeURIComponent(activeCase.patientId)}&caseId=${encodeURIComponent(activeCase.id)}&visitId=${encodeURIComponent(activeVisit.id)}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#162123] hover:bg-[#f6f8fa]"
                >
                  <ClipboardPenLine className="size-3.5 text-[#046c4b]" />
                  Create Prescription
                </Link>
                <Link
                  href={`/admin/cases/${encodeURIComponent(activeCase.id)}/print?docType=patient-summary&visitId=${encodeURIComponent(activeVisit.id)}`}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#162123] hover:bg-[#f6f8fa]"
                >
                  <Printer className="size-3.5 text-[#046c4b]" />
                  Print Patient Summary
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "visits" && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#e5e9ec] bg-[#fafbfb] text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                  <th className="px-4 py-3">Visit</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Primary Complaint</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f3]">
                {caseVisits.map((v) => (
                  <tr key={v.id} className="hover:bg-[#fafbfb]">
                    <td className="px-4 py-3 font-mono text-[12px] font-semibold text-[#046c4b]">
                      #{v.visitNumber} ({v.id})
                    </td>
                    <td className="px-4 py-3 text-[#2c383b]">
                      {formatDate(v.date)} · {formatTime(v.time)}
                    </td>
                    <td className="px-4 py-3 text-[#475458]">{v.mode}</td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-[#162123]">
                      {getVisitPrimaryComplaintText(v)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={v.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <Link
                          href={
                            v.visitNumber > 1
                              ? `/admin/cases/${encodeURIComponent(activeCase.id)}/follow-up?visitId=${encodeURIComponent(v.id)}`
                              : `/admin/cases/${encodeURIComponent(activeCase.id)}/edit?visitId=${encodeURIComponent(v.id)}`
                          }
                          className="text-[12px] font-medium text-[#046c4b] hover:underline"
                        >
                          Open
                        </Link>
                        <Link
                          href={`/admin/cases/${encodeURIComponent(activeCase.id)}/print?visitId=${encodeURIComponent(v.id)}`}
                          className="text-[12px] font-medium text-[#475458] hover:underline"
                        >
                          Print
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "findings" && activeVisit && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-[#162123]">
              <Stethoscope className="size-4 text-[#046c4b]" />
              Physical Examination
            </h3>
            <div className="mt-3 space-y-2 text-[13px]">
              {activeVisit.physicalExamination.generalAppearance && (
                <p>
                  <strong>General Appearance:</strong>{" "}
                  {activeVisit.physicalExamination.generalAppearance}
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {activeVisit.physicalExamination.findings.map((f) => (
                  <span
                    key={f.name}
                    className={`rounded-md border px-2 py-0.5 text-[11.5px] ${
                      f.state === "Finding present"
                        ? "border-[#fde68a] bg-[#fffbeb] text-[#92400e]"
                        : f.state === "Finding absent"
                          ? "border-[#cce4d9] bg-[#edf6f2] text-[#046c4b]"
                          : "border-[#e5e9ec] bg-[#fafbfb] text-[#647175]"
                    }`}
                  >
                    {f.name}: {f.state}
                  </span>
                ))}
              </div>
              {activeVisit.physicalExamination.localExamination && (
                <p>
                  <strong>Local Examination:</strong>{" "}
                  {activeVisit.physicalExamination.localExamination}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-[#162123]">
              <Activity className="size-4 text-[#046c4b]" />
              Systemic Examination
            </h3>
            <dl className="mt-3 space-y-2 text-[12.5px]">
              {SYSTEMIC_EXAM_META.map((sys) => {
                const entry = activeVisit.systemicExamination[sys.key];
                return (
                  <div
                    key={sys.key}
                    className="flex items-start justify-between gap-3 border-b border-[#eef1f3] pb-1.5 last:border-b-0"
                  >
                    <dt className="font-medium text-[#2c383b]">{sys.label}</dt>
                    <dd className="text-right text-[#475458]">
                      <span>{entry.state}</span>
                      {entry.findings ? ` — ${entry.findings}` : ""}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      )}

      {activeTab === "homeopathy" && activeVisit && (
        <div className="space-y-4">
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h3 className="text-[14px] font-semibold text-[#162123]">
              Homeopathy Case Taking (Manual Documentation)
            </h3>
            <p className="mt-0.5 text-[12px] text-[#647175]">
              All entries reflect clinician-documented notes only. No automated remedy suggestions.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 text-[12.5px]">
              <div className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3">
                <p className="font-semibold text-[#046c4b]">Physical Generals</p>
                <ul className="mt-2 space-y-1 text-[#2c383b]">
                  <li>Appetite: {activeVisit.homeopathy.physicalGenerals.appetite?.status || "—"}</li>
                  <li>Thirst: {activeVisit.homeopathy.physicalGenerals.thirst?.pattern || "—"}</li>
                  <li>
                    Thermal:{" "}
                    {activeVisit.homeopathy.physicalGenerals.thermalPreference?.weatherPreference ||
                      "—"}
                  </li>
                  <li>
                    Sleep: {activeVisit.homeopathy.physicalGenerals.sleep?.quality || "—"}
                  </li>
                  <li>
                    Food Desires:{" "}
                    {activeVisit.homeopathy.physicalGenerals.foodDesires?.tags?.join(", ") || "—"}
                  </li>
                  <li>
                    Food Aversions:{" "}
                    {activeVisit.homeopathy.physicalGenerals.foodAversions?.tags?.join(", ") || "—"}
                  </li>
                </ul>
              </div>
              <div className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3">
                <p className="font-semibold text-[#046c4b]">Mental & Emotional History</p>
                <ul className="mt-2 space-y-1 text-[#2c383b]">
                  <li>Temperament: {activeVisit.homeopathy.mentalEmotional.temperament || "—"}</li>
                  <li>Stress: {activeVisit.homeopathy.mentalEmotional.stressHistory || "—"}</li>
                  <li>Anxiety: {activeVisit.homeopathy.mentalEmotional.anxietyObservations || "—"}</li>
                  <li>Fears: {activeVisit.homeopathy.mentalEmotional.fears || "—"}</li>
                  <li>
                    Patient-Print Visibility:{" "}
                    {activeVisit.homeopathy.mentalEmotional.includeInPatientPrint
                      ? "Allowed by doctor"
                      : "Excluded from patient prints"}
                  </li>
                </ul>
              </div>
            </div>

            {activeVisit.homeopathy.modalities.length > 0 && (
              <div className="mt-4">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-[#647175]">
                  Modalities
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {activeVisit.homeopathy.modalities.map((m) => (
                    <span
                      key={m.id}
                      className={`rounded-lg border px-2.5 py-1 text-[12px] ${
                        m.type === "Aggravating"
                          ? "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
                          : "border-[#cce4d9] bg-[#edf6f2] text-[#046c4b]"
                      }`}
                    >
                      {m.type === "Aggravating" ? "< Aggravated" : "> Relieved"}:{" "}
                      {[...m.tags, m.notes].filter(Boolean).join(", ") || "Recorded"}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "investigations" && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          {allInvestigations.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="No investigations recorded"
              description="Lab reports and imaging requests added in visits will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#e5e9ec] text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                    <th className="py-2 pr-3">Investigation</th>
                    <th className="py-2 pr-3">Visit</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Result Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef1f3]">
                  {allInvestigations.map((inv) => (
                    <tr key={`${inv.visitNumber}-${inv.id}`}>
                      <td className="py-2.5 pr-3 font-medium text-[#162123]">
                        {inv.name}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[12px]">
                        V{inv.visitNumber}
                      </td>
                      <td className="py-2.5 pr-3 text-[#475458]">{inv.category}</td>
                      <td className="py-2.5 pr-3 text-[#475458]">
                        {formatDate(inv.advisedDate)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="py-2.5 text-[#3d4b4f]">
                        {inv.resultSummary || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "prescriptions" && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          {linkedPrescriptions.length === 0 ? (
            <EmptyState
              icon={ClipboardPenLine}
              title="No linked prescriptions yet"
              description="Create a digital prescription linked directly to this clinical case."
              action={
                <Link
                  href={`/admin/prescriptions/new?patientId=${encodeURIComponent(activeCase.patientId)}&caseId=${encodeURIComponent(activeCase.id)}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#046c4b] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#03553b]"
                >
                  <FilePlus2 className="size-4" />
                  Create Prescription
                </Link>
              }
            />
          ) : (
            <ul className="space-y-2 text-[13px]">
              {linkedPrescriptions.map((rx) => (
                <li
                  key={rx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3.5 py-2.5"
                >
                  <div>
                    <Link
                      href={`/admin/prescriptions/${encodeURIComponent(rx.id)}`}
                      className="font-mono text-[12px] font-semibold text-[#046c4b] hover:underline"
                    >
                      {rx.id}
                    </Link>
                    <p className="text-[#2c383b]">
                      {formatDate(rx.date)} · {rx.items.length} medicine(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={rx.status} />
                    <Link
                      href={`/admin/prescriptions/${encodeURIComponent(rx.id)}`}
                      className="rounded-md border border-[#dce3e1] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#162123] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                    >
                      View
                    </Link>
                    <Link
                      href={`/admin/prescriptions/${encodeURIComponent(rx.id)}/print`}
                      className="rounded-md border border-[#dce3e1] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#162123] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                    >
                      Print
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === "followups" && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          {caseFollowUps.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No follow-ups scheduled"
              description="Schedule a follow-up from the consultation editor or start a new follow-up visit."
              action={
                <Button size="sm" icon={RefreshCcw} onClick={handleStartFollowUp}>
                  Start Follow-up Visit
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2 text-[13px]">
              {caseFollowUps.map((f) => (
                <li
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3.5 py-2.5"
                >
                  <div>
                    <p className="font-medium text-[#162123]">
                      {formatDate(f.dueDate)} — {f.purpose}
                    </p>
                    {f.notes && (
                      <p className="text-[12px] text-[#647175]">{f.notes}</p>
                    )}
                  </div>
                  <StatusBadge status={f.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === "documents" && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          {linkedDocuments.length === 0 ? (
            <EmptyState
              icon={Paperclip}
              title="No linked case documents"
              description="Link reports from the patient's Medical Documents vault inside the case editor."
            />
          ) : (
            <ul className="space-y-2 text-[13px]">
              {linkedDocuments.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3.5 py-2.5"
                >
                  <span className="font-medium text-[#162123]">{doc.name}</span>
                  <span className="text-[12px] text-[#647175]">
                    {doc.category} · {doc.uploadedAt ? formatDate(doc.uploadedAt) : formatDate(doc.date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {activeTab === "activity" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h3 className="text-[14px] font-semibold text-[#162123]">
              Amendment & Revision History
            </h3>
            <p className="mt-0.5 text-[12px] text-[#647175]">
              Original values remain preserved when post-completion amendments are recorded.
            </p>
            {caseRevisions.length === 0 ? (
              <p className="py-6 text-[12.5px] text-[#7a878a]">
                No amendments recorded for this case.
              </p>
            ) : (
              <ul className="mt-3 space-y-3 text-[12.5px]">
                {caseRevisions.map((rev) => (
                  <li
                    key={rev.id}
                    className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11.5px] font-semibold text-[#046c4b]">
                        {rev.id} · Visit #{rev.visitNumber}
                      </span>
                      <span className="text-[11px] text-[#647175]">
                        {formatDateTime(rev.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-[#162123]">
                      Reason: {rev.reason}
                    </p>
                    <p className="text-[11.5px] text-[#647175]">By {rev.changedBy}</p>
                    {rev.changes.map((ch, idx) => (
                      <div
                        key={`${rev.id}-${idx}`}
                        className="mt-2 rounded-lg border border-[#e5e9ec] bg-white p-2 text-[11.5px]"
                      >
                        <p className="font-semibold text-[#2c383b]">{ch.field}</p>
                        <p className="text-[#7a878a]">
                          Previous: {ch.previousValue}
                        </p>
                        <p className="text-[#046c4b]">Updated: {ch.updatedValue}</p>
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h3 className="text-[14px] font-semibold text-[#162123]">
              Case Activity Timeline
            </h3>
            {caseActivities.length === 0 ? (
              <p className="py-6 text-[12.5px] text-[#7a878a]">
                No activity logs recorded yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5 text-[12.5px]">
                {caseActivities.map((act) => (
                  <li
                    key={act.id}
                    className="border-b border-[#eef1f3] pb-2 last:border-b-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#162123]">
                        {act.action}
                      </span>
                      <span className="text-[11px] text-[#647175]">
                        {formatDateTime(act.createdAt)}
                      </span>
                    </div>
                    <p className="text-[#475458]">{act.details}</p>
                    <p className="text-[11px] text-[#7a878a]">{act.actor}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Amendment Modal */}
      <Modal
        open={amendOpen}
        onClose={() => setAmendOpen(false)}
        title={`Add Amendment · Visit #${activeVisit?.visitNumber ?? ""}`}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setAmendOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" icon={History} onClick={handleSubmitAmendment}>
              Save Amendment
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5 text-[13px]">
          <p className="rounded-lg border border-[#cce4d9] bg-[#edf6f2] px-3 py-2 text-[12px] text-[#046c4b]">
            Completed visits cannot be silently overwritten. This creates a timestamped
            revision entry preserving the original text.
          </p>
          <FormField label="Field to Amend" htmlFor="am-field">
            <Select
              id="am-field"
              value={amendField}
              onChange={(e) =>
                handleFieldChange(
                  e.target.value as "assessment" | "treatment" | "advice" | "complaints",
                )
              }
              options={[
                { value: "assessment", label: "Clinical Assessment / Diagnosis" },
                { value: "treatment", label: "Treatment Plan Notes" },
                { value: "advice", label: "Patient Advice Instructions" },
                { value: "complaints", label: "Chief Complaint Summary" },
              ]}
            />
          </FormField>
          <FormField label="Updated Text" htmlFor="am-val">
            <AutoTextarea
              id="am-val"
              value={amendValue}
              onChange={(e) => setAmendValue(e.target.value)}
              minRows={3}
            />
          </FormField>
          <FormField label="Reason for Amendment (Required)" htmlFor="am-reason">
            <Input
              id="am-reason"
              value={amendReason}
              onChange={(e) => setAmendReason(e.target.value)}
              placeholder="e.g. Updated provisional note after reviewing lab report"
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
