"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RotateCcw,
  Save,
  Timer,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  CompleteCaseModal,
  type CompletionActionMode,
} from "@/components/admin/cases/CompleteCaseModal";
import { PatientReferencePanel } from "@/components/admin/cases/PatientReferencePanel";
import {
  CaseAttachmentsSection,
  ClinicalAssessmentSection,
  FollowUpSchedulingSection,
  InternalNotesSection,
  PatientAdviceSection,
  TreatmentPlanSection,
} from "@/components/admin/cases/sections/AssessmentTreatmentSections";
import {
  InvestigationsSection,
  PhysicalExaminationSection,
  SystemicExaminationSection,
} from "@/components/admin/cases/sections/ExaminationInvestigationSections";
import { HomeopathySection } from "@/components/admin/cases/sections/HomeopathySection";
import {
  ChiefComplaintsSection,
  HistoryPresentIllnessSection,
  VisitInfoSection,
} from "@/components/admin/cases/sections/VisitComplaintsSections";
import {
  FamilyHistorySection,
  PastMedicalHistorySection,
  PersonalHistorySection,
  VitalsSection,
} from "@/components/admin/cases/sections/VitalsHistorySections";
import { VisitReferenceDrawer } from "@/components/admin/cases/VisitReferenceDrawer";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Skeleton,
  StatusBadge,
} from "@/components/admin/ui";
import {
  deleteCaseDraft,
  readCaseDraft,
  saveCaseDraft,
} from "@/lib/admin-case-drafts";
import type {
  CaseDraft,
  ClinicalSectionKey,
  ConsultationVisit,
} from "@/lib/admin-case-types";
import {
  ALL_CLINICAL_SECTIONS,
  getSectionsForMode,
  isSectionPopulated,
} from "@/lib/admin-cases";
import { formatDate } from "@/lib/admin-format";
import {
  formatElapsedHHMMSS,
  getElapsedSeconds,
  getKolkataDateISO,
  getNextCallableToken,
  isTokenOnDate,
} from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

type AutoSaveStatus = "idle" | "unsaved" | "saving" | "saved" | "error" | "conflict";

export function CaseWorkspaceClient({ caseId }: { caseId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, ready } = useClinicStore();
  const visitIdParam = searchParams.get("visitId") ?? "";

  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const boot = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(id);
    };
  }, []);

  const todayISO = useMemo(
    () => (nowMs !== null ? getKolkataDateISO(nowMs) : ""),
    [nowMs],
  );

  const clinicalCase = useMemo(
    () => (state?.clinicalCases ?? []).find((c) => c.id === caseId) ?? null,
    [state, caseId],
  );

  const sourceVisit = useMemo(() => {
    if (!state || !clinicalCase) return null;
    const caseVisits = (state.consultationVisits ?? []).filter(
      (v) => v.caseId === clinicalCase.id,
    );
    if (visitIdParam) {
      return caseVisits.find((v) => v.id === visitIdParam) ?? caseVisits[0] ?? null;
    }
    return [...caseVisits].sort((a, b) => b.visitNumber - a.visitNumber)[0] ?? null;
  }, [state, clinicalCase, visitIdParam]);

  const patient = useMemo(
    () =>
      clinicalCase
        ? (state?.patients ?? []).find((p) => p.id === clinicalCase.patientId) ?? null
        : null,
    [state, clinicalCase],
  );

  const [draftVisit, setDraftVisit] = useState<ConsultationVisit | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>("idle");
  const [saveError, setSaveError] = useState("");
  const [recoverableDraft, setRecoverableDraft] = useState<CaseDraft | null>(null);
  const [conflictDraft, setConflictDraft] = useState<CaseDraft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [refVisit, setRefVisit] = useState<ConsultationVisit | null>(null);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [clearConfirmKey, setClearConfirmKey] = useState<ClinicalSectionKey | null>(null);
  const [openSections, setOpenSections] = useState<Set<ClinicalSectionKey>>(
    () => new Set(["visitInfo", "complaints", "vitals", "assessment", "treatmentPlan", "advice", "followUp"]),
  );

  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!sourceVisit || !clinicalCase) return;
    if (draftVisit && draftVisit.id === sourceVisit.id) return;
    const timer = window.setTimeout(() => {
      setDraftVisit(sourceVisit);
      const localDraft = readCaseDraft(clinicalCase.id, sourceVisit.id, clinicalCase.patientId);
      if (localDraft && localDraft.savedAt > sourceVisit.updatedAt) {
        setRecoverableDraft(localDraft);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sourceVisit, clinicalCase, draftVisit]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const previousVisits = useMemo(() => {
    if (!state || !clinicalCase) return [];
    return (state.consultationVisits ?? [])
      .filter((v) => v.patientId === clinicalCase.patientId && v.id !== sourceVisit?.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.visitNumber - a.visitNumber);
  }, [state, clinicalCase, sourceVisit]);

  const linkedToken = useMemo(() => {
    if (!draftVisit?.queueTokenId) return null;
    return (state?.queueTokens ?? []).find((t) => t.id === draftVisit.queueTokenId) ?? null;
  }, [state?.queueTokens, draftVisit]);

  const latestPatientVital = useMemo(() => {
    if (!clinicalCase) return null;
    return (
      (state?.vitals ?? [])
        .filter((v) => v.patientId === clinicalCase.patientId && v.visitId !== sourceVisit?.id)
        .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
    );
  }, [state, clinicalCase, sourceVisit]);

  const timerSeconds = useMemo(() => {
    if (!nowMs) return draftVisit?.durationSeconds ?? 0;
    if (linkedToken?.consultationStartedAt) {
      return getElapsedSeconds(linkedToken.consultationStartedAt, nowMs);
    }
    if (draftVisit?.durationSeconds) return draftVisit.durationSeconds;
    return 0;
  }, [linkedToken, nowMs, draftVisit]);

  const persistDraftNow = useCallback(
    (visitToSave: ConsultationVisit) => {
      if (!clinicalCase) return;
      setAutoSaveStatus("saving");
      const draftRes = saveCaseDraft({
        caseId: clinicalCase.id,
        visitId: visitToSave.id,
        patientId: clinicalCase.patientId,
        baseRevision: visitToSave.revision,
        visit: visitToSave,
      });
      if (!draftRes.ok) {
        setAutoSaveStatus("error");
        setSaveError(draftRes.error);
        return;
      }
      if (draftRes.conflict) {
        setConflictDraft(draftRes.conflict);
        setAutoSaveStatus("conflict");
        return;
      }
      const saved = clinicActions.saveConsultationVisit(
        visitToSave,
        visitToSave.status === "Draft" ? "In Progress" : undefined,
      );
      setDraftVisit((prev) => (prev && prev.id === saved.id ? { ...prev, revision: saved.revision, updatedAt: saved.updatedAt } : prev));
      setAutoSaveStatus("saved");
      setDirty(false);
    },
    [clinicalCase],
  );

  const mutateVisit = useCallback(
    (updater: (prev: ConsultationVisit) => ConsultationVisit) => {
      setDraftVisit((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        setDirty(true);
        setAutoSaveStatus("unsaved");
        if (debounceRef.current) window.clearTimeout(debounceRef.current);
        debounceRef.current = window.setTimeout(() => {
          persistDraftNow(next);
        }, 900);
        return next;
      });
    },
    [persistDraftNow],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (draftVisit) persistDraftNow(draftVisit);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "p" && clinicalCase && draftVisit) {
        e.preventDefault();
        router.push(`/admin/cases/${clinicalCase.id}/print?visitId=${encodeURIComponent(draftVisit.id)}`);
      } else if (e.key === "Escape") {
        if (completeOpen) setCompleteOpen(false);
        else if (refVisit) setRefVisit(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [draftVisit, clinicalCase, persistDraftNow, router, refVisit, completeOpen]);

  const activeTemplate = useMemo(
    () => (state?.caseTemplates ?? []).find((t) => t.id === draftVisit?.templateId) ?? null,
    [state, draftVisit],
  );

  const visibleSectionKeys = useMemo<ClinicalSectionKey[]>(() => {
    if (!draftVisit) return [];
    if (draftVisit.mode === "Detailed Homeopathy Case") {
      return getSectionsForMode("Detailed Homeopathy Case");
    }
    if (activeTemplate && activeTemplate.mode === draftVisit.mode) {
      return activeTemplate.visibleSections;
    }
    return getSectionsForMode(draftVisit.mode);
  }, [draftVisit, activeTemplate]);

  const hasNextWaitingToken = useMemo(() => {
    if (!state || !todayISO) return false;
    return Boolean(
      getNextCallableToken(state.queueTokens.filter((t) => isTokenOnDate(t, todayISO))),
    );
  }, [state, todayISO]);

  const handleCompleteConfirmed = (action: CompletionActionMode) => {
    if (!draftVisit || !clinicalCase || !patient) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);

    const res = clinicActions.completeConsultationVisit(draftVisit, {
      durationSeconds: timerSeconds || undefined,
      bookFollowUpAppointment: draftVisit.followUpPlan.bookAppointment,
    });
    deleteCaseDraft(clinicalCase.id, draftVisit.id);
    setCompleteOpen(false);
    setDirty(false);

    if (action === "complete-rx") {
      router.push(
        `/admin/prescriptions/new?patientId=${encodeURIComponent(patient.id)}&caseId=${encodeURIComponent(clinicalCase.id)}&visitId=${encodeURIComponent(res.visit.id)}`,
      );
      return;
    }
    if (action === "complete-bill") {
      router.push(
        `/admin/billing/new?patientId=${encodeURIComponent(patient.id)}&caseId=${encodeURIComponent(clinicalCase.id)}&visitId=${encodeURIComponent(res.visit.id)}`,
      );
      return;
    }
    if (action === "complete-print") {
      router.push(
        `/admin/cases/${clinicalCase.id}/print?visitId=${encodeURIComponent(res.visit.id)}`,
      );
      return;
    }
    if (action === "complete-next" && todayISO) {
      clinicActions.callNextPatient();
      router.push("/admin/doctor-desk");
      return;
    }
    router.push(`/admin/cases/${clinicalCase.id}`);
  };

  if (!ready || !state) {
    return <Skeleton className="h-[580px] rounded-[14px]" />;
  }

  if (!clinicalCase || !patient || !draftVisit) {
    return (
      <EmptyState
        icon={UserRound}
        title="Case not found"
        description="The requested clinical case paper could not be located."
        action={
          <Link
            href="/admin/cases"
            className="inline-flex h-9 items-center rounded-lg bg-[#046c4b] px-4 text-[13px] font-medium text-white"
          >
            Back to Cases
          </Link>
        }
      />
    );
  }

  const toggleSection = (key: ClinicalSectionKey) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const renderSectionContent = (key: ClinicalSectionKey) => {
    switch (key) {
      case "visitInfo":
        return (
          <VisitInfoSection
            visit={draftVisit}
            doctorOptions={[state.doctor.name]}
            onChange={(patch) => mutateVisit((prev) => ({ ...prev, ...patch }))}
          />
        );
      case "complaints":
        return (
          <ChiefComplaintsSection
            complaints={draftVisit.chiefComplaints}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, chiefComplaints: next }))}
          />
        );
      case "hpi":
        return (
          <HistoryPresentIllnessSection
            hpi={draftVisit.historyPresentIllness}
            previousHpi={previousVisits[0]?.historyPresentIllness}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, historyPresentIllness: next }))}
          />
        );
      case "vitals":
        return (
          <VitalsSection
            vitals={draftVisit.vitals}
            previousVital={latestPatientVital}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, vitals: next }))}
          />
        );
      case "pastHistory":
        return (
          <PastMedicalHistorySection
            history={draftVisit.pastMedicalHistory}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, pastMedicalHistory: next }))}
          />
        );
      case "familyHistory":
        return (
          <FamilyHistorySection
            entries={draftVisit.familyHistory}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, familyHistory: next }))}
          />
        );
      case "personalHistory":
        return (
          <PersonalHistorySection
            history={draftVisit.personalHistory}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, personalHistory: next }))}
          />
        );
      case "physicalExam":
        return (
          <PhysicalExaminationSection
            exam={draftVisit.physicalExamination}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, physicalExamination: next }))}
          />
        );
      case "systemicExam":
        return (
          <SystemicExaminationSection
            exam={draftVisit.systemicExamination}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, systemicExamination: next }))}
          />
        );
      case "homeopathy":
        return (
          <HomeopathySection
            homeopathy={draftVisit.homeopathy}
            complaints={draftVisit.chiefComplaints}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, homeopathy: next }))}
          />
        );
      case "investigations":
        return (
          <InvestigationsSection
            patientId={patient.id}
            patientName={patient.name}
            investigations={draftVisit.investigations}
            documents={state.documents ?? []}
            todayISO={todayISO}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, investigations: next }))}
          />
        );
      case "assessment":
        return (
          <ClinicalAssessmentSection
            assessment={draftVisit.clinicalAssessment}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, clinicalAssessment: next }))}
          />
        );
      case "treatmentPlan":
        return (
          <TreatmentPlanSection
            plan={draftVisit.treatmentPlan}
            patientId={patient.id}
            caseId={clinicalCase.id}
            visitId={draftVisit.id}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, treatmentPlan: next }))}
          />
        );
      case "advice":
        return (
          <PatientAdviceSection
            advice={draftVisit.advice}
            snippets={state.doctorSnippets ?? []}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, advice: next }))}
          />
        );
      case "attachments":
        return (
          <CaseAttachmentsSection
            patientId={patient.id}
            attachments={draftVisit.attachments}
            documents={state.documents ?? []}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, attachments: next }))}
          />
        );
      case "followUp":
        return (
          <FollowUpSchedulingSection
            plan={draftVisit.followUpPlan}
            appointments={state.appointments}
            todayISO={todayISO}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, followUpPlan: next }))}
          />
        );
      case "internalNotes":
        return (
          <InternalNotesSection
            notes={draftVisit.internalNotes}
            onChange={(next) => mutateVisit((prev) => ({ ...prev, internalNotes: next }))}
          />
        );
    }
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* Sticky Consultation Header */}
      <header className="sticky top-0 z-20 flex flex-col gap-3 rounded-[14px] border border-[#cde3d9] bg-white/95 p-4 shadow-xs backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[12px] font-bold text-[#046c4b]">
              {clinicalCase.caseNumber} · Visit #{draftVisit.visitNumber}
            </span>
            <StatusBadge status={draftVisit.status} />
            <span className="text-[11.5px] font-medium text-[#647175]">
              {autoSaveStatus === "saving"
                ? "Saving..."
                : autoSaveStatus === "saved"
                  ? "Draft saved"
                  : autoSaveStatus === "unsaved"
                    ? "Unsaved changes"
                    : autoSaveStatus === "error"
                      ? `Save error: ${saveError}`
                      : autoSaveStatus === "conflict"
                        ? "Conflict detected"
                        : "Ready"}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[15px] font-semibold text-[#162123]">
            {patient.name}{" "}
            <span className="font-mono text-[12px] font-normal text-[#647175]">
              ({patient.id}) · {draftVisit.mode}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5e8e0] bg-[#edf6f2] px-2.5 font-mono text-[12.5px] font-semibold text-[#046c4b] tabular-nums">
            <Timer className="size-3.5" />
            {formatElapsedHHMMSS(timerSeconds)}
          </span>
          <Button
            variant="outline"
            size="sm"
            icon={leftOpen ? PanelLeftClose : PanelLeftOpen}
            onClick={() => setLeftOpen((p) => !p)}
          >
            {leftOpen ? "Hide Info" : "Patient Info"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Save}
            onClick={() => persistDraftNow(draftVisit)}
          >
            Save Draft
          </Button>
          <Link
            href={`/admin/cases/${clinicalCase.id}/print?visitId=${encodeURIComponent(draftVisit.id)}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f4f7f6]"
          >
            <Printer className="size-3.5" /> Print
          </Link>
          <Button
            size="sm"
            icon={CheckCircle2}
            onClick={() => setCompleteOpen(true)}
          >
            Complete
          </Button>
        </div>
      </header>

      {/* Draft Recovery Banner */}
      {recoverableDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-2.5 text-[12.5px] text-[#92400e]">
          <span className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            Recoverable local draft from {formatDate(recoverableDraft.savedAt)} found.
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                deleteCaseDraft(clinicalCase.id, draftVisit.id);
                setRecoverableDraft(null);
              }}
            >
              Discard
            </Button>
            <Button
              size="sm"
              icon={RotateCcw}
              onClick={() => {
                setDraftVisit(recoverableDraft.visit);
                setRecoverableDraft(null);
                setDirty(true);
              }}
            >
              Restore Draft
            </Button>
          </div>
        </div>
      )}

      {/* Cross-Tab Conflict Banner */}
      {conflictDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#fecdca] bg-[#fef2f2] px-4 py-2.5 text-[12.5px] text-[#b42318]">
          <span>Another browser tab saved a newer revision of this visit.</span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDraftVisit(conflictDraft.visit);
                setConflictDraft(null);
                setAutoSaveStatus("saved");
              }}
            >
              Load Newer Tab
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setConflictDraft(null);
                persistDraftNow({ ...draftVisit, revision: conflictDraft.baseRevision + 1 });
              }}
            >
              Overwrite with Mine
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {leftOpen && (
          <div className="lg:col-span-3">
            <PatientReferencePanel
              patient={patient}
              previousVisits={previousVisits}
              latestVital={latestPatientVital}
              recentDocs={(state.documents ?? []).filter((d) => d.patientId === patient.id)}
              onSelectVisit={setRefVisit}
            />
          </div>
        )}

        <div className={leftOpen ? "space-y-3 lg:col-span-9" : "space-y-3 lg:col-span-12"}>
          {/* Section Jump Strip */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#e5e9ec] bg-white p-2.5">
            {ALL_CLINICAL_SECTIONS.filter((s) => visibleSectionKeys.includes(s.key)).map((s) => {
              const populated = isSectionPopulated(draftVisit, s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setOpenSections((prev) => new Set(prev).add(s.key));
                    document.getElementById(`sec-${s.key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium ${
                    populated
                      ? "border-[#b9d9cc] bg-[#edf6f2] text-[#046c4b]"
                      : "border-[#e5e9ec] bg-[#fafbfb] text-[#5c696d] hover:border-[#046c4b]"
                  }`}
                >
                  {s.number}. {s.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Clinical Sections */}
          {ALL_CLINICAL_SECTIONS.filter((s) => visibleSectionKeys.includes(s.key)).map((s) => {
            const isOpen = openSections.has(s.key);
            const populated = isSectionPopulated(draftVisit, s.key);
            return (
              <section
                id={`sec-${s.key}`}
                key={s.key}
                className="scroll-mt-24 overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(s.key)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 bg-[#fafbfb] px-5 py-3.5 text-left hover:bg-[#f2f6f4]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[12px] font-bold text-[#046c4b]">
                      {s.number}
                    </span>
                    <h2 className="text-[14.5px] font-semibold text-[#162123]">
                      {s.label}
                    </h2>
                    {populated && (
                      <span className="rounded bg-[#edf6f2] px-1.5 py-0.5 text-[10px] font-semibold text-[#046c4b]">
                        Entered
                      </span>
                    )}
                  </div>
                  {isOpen ? (
                    <ChevronUp className="size-4 text-[#647175]" />
                  ) : (
                    <ChevronDown className="size-4 text-[#647175]" />
                  )}
                </button>
                {isOpen && <div className="border-t border-[#eef1f3] p-5">{renderSectionContent(s.key)}</div>}
              </section>
            );
          })}
        </div>
      </div>

      <VisitReferenceDrawer visit={refVisit} onClose={() => setRefVisit(null)} />

      <CompleteCaseModal
        open={completeOpen}
        visit={draftVisit}
        hasNextWaitingToken={hasNextWaitingToken}
        onClose={() => setCompleteOpen(false)}
        onSaveDraft={() => {
          persistDraftNow(draftVisit);
          setCompleteOpen(false);
        }}
        onConfirm={handleCompleteConfirmed}
      />

      <ConfirmDialog
        open={Boolean(clearConfirmKey)}
        tone="danger"
        title="Clear section?"
        description="Reset all entered fields inside this section."
        confirmLabel="Clear"
        cancelLabel="Cancel"
        onCancel={() => setClearConfirmKey(null)}
        onConfirm={() => setClearConfirmKey(null)}
      />
    </div>
  );
}
