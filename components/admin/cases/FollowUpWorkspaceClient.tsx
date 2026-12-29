"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Plus,
  Printer,
  RefreshCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import {
  CompleteCaseModal,
  type CompletionActionMode,
} from "@/components/admin/cases/CompleteCaseModal";
import { VisitReferenceDrawer } from "@/components/admin/cases/VisitReferenceDrawer";
import {
  FollowUpSchedulingSection,
  InternalNotesSection,
  PatientAdviceSection,
  TreatmentPlanSection,
} from "@/components/admin/cases/sections/AssessmentTreatmentSections";
import { VitalsSection } from "@/components/admin/cases/sections/VitalsHistorySections";
import {
  Button,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Select,
  StatusBadge,
} from "@/components/admin/ui";
import {
  deleteCaseDraft,
  readCaseDraft,
  saveCaseDraft,
} from "@/lib/admin-case-drafts";
import type {
  ConsultationVisit,
  ProgressOption,
  SymptomProgressEntry,
} from "@/lib/admin-case-types";
import {
  getVisitPrimaryComplaintText,
  getVisitPrimaryDiagnosisText,
} from "@/lib/admin-cases";
import { formatDate, formatTime } from "@/lib/admin-format";
import {
  getKolkataDateISO,
  getNextCallableToken,
  isTokenOnDate,
} from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

const PROGRESS_OPTIONS: ProgressOption[] = [
  "Improved",
  "Unchanged",
  "Worsened",
  "Resolved",
  "New complaint",
  "Unable to assess",
];

function formatDurationClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function FollowUpWorkspaceClient({ caseId }: { caseId: string }) {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedVisitId = searchParams.get("visitId") || "";

  const [draftVisit, setDraftVisit] = useState<ConsultationVisit | null>(null);
  const [referenceVisitId, setReferenceVisitId] = useState<string>("");
  const [drawerVisit, setDrawerVisit] = useState<ConsultationVisit | null>(null);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [saveLabel, setSaveLabel] = useState<string>("Ready");
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [todayISO, setTodayISO] = useState<string>("");
  const [newSymptomText, setNewSymptomText] = useState<string>("");

  const initRef = useRef<string>("");
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const boot = window.setTimeout(() => {
      setTodayISO(getKolkataDateISO(Date.now()));
    }, 0);
    return () => window.clearTimeout(boot);
  }, []);

  const activeCase = useMemo(
    () => (state?.clinicalCases ?? []).find((c) => c.id === caseId) ?? null,
    [state, caseId],
  );

  const caseVisits = useMemo(() => {
    const list = (state?.consultationVisits ?? []).filter(
      (v) => v.caseId === caseId,
    );
    return [...list].sort((a, b) => a.visitNumber - b.visitNumber);
  }, [state, caseId]);

  const patient = useMemo(
    () =>
      activeCase
        ? (state?.patients ?? []).find((p) => p.id === activeCase.patientId) ??
          null
        : null,
    [state, activeCase],
  );

  const hasNextWaitingToken = useMemo(() => {
    if (!state || !todayISO) return false;
    const todays = state.queueTokens.filter((t) => isTokenOnDate(t, todayISO));
    return Boolean(getNextCallableToken(todays));
  }, [state, todayISO]);

  // Initialize active follow-up visit and default reference visit
  useEffect(() => {
    if (!state || !activeCase) return;
    const initKey = `${caseId}::${requestedVisitId}`;
    if (initRef.current === initKey && draftVisit) return;

    const targetVisit =
      (requestedVisitId
        ? caseVisits.find((v) => v.id === requestedVisitId)
        : undefined) ??
      [...caseVisits]
        .reverse()
        .find((v) => v.visitNumber > 1 && v.status !== "Completed") ??
      caseVisits[caseVisits.length - 1];

    if (!targetVisit) return;

    const localDraft = readCaseDraft(
      activeCase.id,
      targetVisit.id,
      activeCase.patientId,
    );
    const hydrated =
      localDraft && localDraft.baseRevision >= targetVisit.revision
        ? localDraft.visit
        : targetVisit;

    const boot = window.setTimeout(() => {
      setDraftVisit(hydrated);
      const priorVisits = caseVisits.filter(
        (v) => v.id !== targetVisit.id && v.visitNumber < targetVisit.visitNumber,
      );
      const defaultRefId =
        hydrated.referenceVisitId ||
        priorVisits[priorVisits.length - 1]?.id ||
        priorVisits[0]?.id ||
        "";
      setReferenceVisitId(defaultRefId);
      initRef.current = initKey;
      if (localDraft) {
        setSaveLabel("Restored local draft");
      }
    }, 0);
    return () => window.clearTimeout(boot);
  }, [state, activeCase, caseVisits, caseId, requestedVisitId, draftVisit]);

  // Sync consultation timer with linked Doctor Desk token or elapsed time
  useEffect(() => {
    if (!draftVisit) return;
    const startMs = draftVisit.createdAt
      ? new Date(draftVisit.createdAt).getTime()
      : Date.now();
    const tick = () => {
      const diff = Math.floor((Date.now() - startMs) / 1000);
      setElapsedSeconds(Number.isFinite(diff) && diff > 0 ? diff : 0);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [draftVisit]);

  const referenceVisit = useMemo(
    () => caseVisits.find((v) => v.id === referenceVisitId) ?? null,
    [caseVisits, referenceVisitId],
  );

  const priorVisits = useMemo(
    () =>
      draftVisit
        ? caseVisits.filter((v) => v.id !== draftVisit.id)
        : caseVisits,
    [caseVisits, draftVisit],
  );

  const previousVital = useMemo(() => {
    if (!activeCase || !state) return null;
    const list = state.vitals.filter(
      (v) => v.patientId === activeCase.patientId,
    );
    return list[0] ?? null;
  }, [state, activeCase]);

  // Build optional severity trend data from completed visits (manual entries only)
  const severityChartData = useMemo(() => {
    return caseVisits
      .map((v) => {
        const severities = v.chiefComplaints
          .map((c) => c.severity)
          .filter((s): s is number => typeof s === "number");
        const progSeverities = v.symptomProgress
          .map((p) => p.currentSeverity)
          .filter((s): s is number => typeof s === "number");
        const all = [...severities, ...progSeverities];
        if (all.length === 0) return null;
        const avg = Math.round((all.reduce((a, b) => a + b, 0) / all.length) * 10) / 10;
        return {
          visit: `V${v.visitNumber}`,
          date: formatDate(v.date),
          severity: avg,
        };
      })
      .filter((row): row is { visit: string; date: string; severity: number } => Boolean(row));
  }, [caseVisits]);

  const updateVisit = (
    updater: (prev: ConsultationVisit) => ConsultationVisit,
  ) => {
    setDraftVisit((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      setSaveLabel("Unsaved changes...");
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = setTimeout(() => {
        const res = saveCaseDraft({
          caseId: next.caseId,
          visitId: next.id,
          patientId: next.patientId,
          baseRevision: next.revision,
          visit: next,
        });
        if (res.ok) {
          setSaveLabel(
            res.conflict
              ? "Conflict detected in another tab"
              : `Draft saved ${new Date().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`,
          );
        } else {
          setSaveLabel("Draft save failed");
        }
      }, 900);
      return next;
    });
  };

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  if (!state) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-2xl bg-white" />
        <div className="h-96 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!activeCase || !draftVisit) {
    return (
      <EmptyState
        icon={RefreshCcw}
        title="Case record not found"
        description="The requested clinical case could not be loaded for follow-up comparison."
        action={
          <Button
            variant="outline"
            icon={ArrowLeft}
            onClick={() => router.push("/admin/cases")}
          >
            Back to Cases
          </Button>
        }
      />
    );
  }

  const handleSaveDraft = () => {
    const saved = clinicActions.saveConsultationVisit(draftVisit, "Draft");
    deleteCaseDraft(saved.caseId, saved.id);
    setDraftVisit(saved);
    setSaveLabel("Saved to clinic record");
    notify("Follow-up draft saved");
  };

  const handleCompleteConfirm = (action: CompletionActionMode) => {
    const result = clinicActions.completeConsultationVisit(draftVisit, {
      durationSeconds: elapsedSeconds,
      bookFollowUpAppointment: draftVisit.followUpPlan.bookAppointment,
    });
    deleteCaseDraft(draftVisit.caseId, draftVisit.id);
    setCompleteOpen(false);
    notify(`Visit #${result.visit.visitNumber} completed`);

    if (action === "complete-print") {
      router.push(
        `/admin/cases/${encodeURIComponent(activeCase.id)}/print?docType=follow-up-report&visitId=${encodeURIComponent(result.visit.id)}`,
      );
      return;
    }
    if (action === "complete-rx") {
      router.push(
        `/admin/prescriptions/new?patientId=${encodeURIComponent(activeCase.patientId)}&caseId=${encodeURIComponent(activeCase.id)}&visitId=${encodeURIComponent(result.visit.id)}`,
      );
      return;
    }
    if (action === "complete-bill") {
      router.push(
        `/admin/billing?patientId=${encodeURIComponent(activeCase.patientId)}&caseId=${encodeURIComponent(activeCase.id)}`,
      );
      return;
    }
    if (action === "complete-next") {
      const nextCall = clinicActions.callNextPatient();
      if (nextCall.ok && nextCall.token) {
        notify(`Called next token: ${nextCall.token.patientName}`);
      } else if (nextCall.error) {
        notify(nextCall.error);
      }
      router.push("/admin/doctor-desk");
      return;
    }
    router.push(`/admin/cases/${encodeURIComponent(activeCase.id)}`);
  };

  const handleLoadSymptomsFromRef = () => {
    if (!referenceVisit) return;
    const fromRef = referenceVisit.chiefComplaints.filter((c) =>
      c.complaint.trim(),
    );
    if (fromRef.length === 0) {
      notify("Reference visit has no recorded complaints.");
      return;
    }
    updateVisit((prev) => {
      const existingNames = new Set(
        prev.symptomProgress.map((p) => p.symptom.toLowerCase()),
      );
      const added: SymptomProgressEntry[] = fromRef
        .filter((c) => !existingNames.has(c.complaint.trim().toLowerCase()))
        .map((c, idx) => ({
          id: `sp-${Date.now()}-${idx}`,
          symptom: c.complaint.trim(),
          previousSeverity: c.severity,
          status: "Unchanged",
        }));
      return {
        ...prev,
        referenceVisitId: referenceVisit.id,
        symptomProgress: [...prev.symptomProgress, ...added],
      };
    });
    notify("Complaints copied for manual progress tracking");
  };

  const handleAddSymptomRow = () => {
    const label = newSymptomText.trim();
    if (!label) return;
    updateVisit((prev) => ({
      ...prev,
      symptomProgress: [
        ...prev.symptomProgress,
        {
          id: `sp-${Date.now()}`,
          symptom: label,
          status: "New complaint",
        },
      ],
    }));
    setNewSymptomText("");
  };

  const handleUpdateSymptomRow = (
    id: string,
    patch: Partial<SymptomProgressEntry>,
  ) => {
    updateVisit((prev) => ({
      ...prev,
      symptomProgress: prev.symptomProgress.map((row) =>
        row.id === id ? { ...row, ...patch } : row,
      ),
    }));
  };

  const handleRemoveSymptomRow = (id: string) => {
    updateVisit((prev) => ({
      ...prev,
      symptomProgress: prev.symptomProgress.filter((row) => row.id !== id),
    }));
  };

  return (
    <div className="space-y-5 pb-12">
      <PageHeader
        icon={RefreshCcw}
        title={`Follow-up Comparison · ${activeCase.caseNumber}`}
        description={`${patient?.name ?? activeCase.patientName} (${activeCase.patientId}) · Visit #${draftVisit.visitNumber} · ${saveLabel}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-[#dce4e2] bg-[#f4f7f6] px-2.5 py-1.5 font-mono text-[12px] font-semibold text-[#046c4b]">
              {formatDurationClock(elapsedSeconds)}
            </span>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() =>
                router.push(`/admin/cases/${encodeURIComponent(activeCase.id)}`)
              }
            >
              Case Details
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={() =>
                router.push(
                  `/admin/cases/${encodeURIComponent(activeCase.id)}/print?docType=follow-up-report&visitId=${encodeURIComponent(draftVisit.id)}`,
                )
              }
            >
              Print Report
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Save}
              onClick={handleSaveDraft}
            >
              Save Draft
            </Button>
            <Button
              size="sm"
              icon={CheckCircle2}
              onClick={() => setCompleteOpen(true)}
            >
              Complete Visit
            </Button>
          </div>
        }
      />

      {/* Side-by-side comparison bar */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#eef1f3] pb-3.5">
          <div className="min-w-[240px] flex-1">
            <FormField label="Reference Previous Visit" htmlFor="ref-visit-select">
              <Select
                id="ref-visit-select"
                value={referenceVisitId}
                onChange={(e) => {
                  const val = e.target.value;
                  setReferenceVisitId(val);
                  updateVisit((prev) => ({ ...prev, referenceVisitId: val || undefined }));
                }}
                options={[
                  { value: "", label: "No reference visit selected" },
                  ...priorVisits.map((v) => ({
                    value: v.id,
                    label: `Visit #${v.visitNumber} · ${formatDate(v.date)} (${v.status})`,
                  })),
                ]}
              />
            </FormField>
          </div>
          {referenceVisit && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={Eye}
                onClick={() => setDrawerVisit(referenceVisit)}
              >
                Open Full Reference
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Plus}
                onClick={handleLoadSymptomsFromRef}
              >
                Load Complaints for Progress
              </Button>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Reference Visit Column */}
          <div className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#5c696d]">
                {referenceVisit
                  ? `Reference · Visit #${referenceVisit.visitNumber}`
                  : "Previous Visit"}
              </h2>
              {referenceVisit && <StatusBadge status={referenceVisit.status} />}
            </div>
            {referenceVisit ? (
              <div className="mt-3 space-y-2.5 text-[13px] text-[#162123]">
                <p className="text-[12px] text-[#647175]">
                  {formatDate(referenceVisit.date)} at {formatTime(referenceVisit.time)} ·{" "}
                  {referenceVisit.mode}
                </p>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#647175]">
                    Complaints
                  </p>
                  <p>{getVisitPrimaryComplaintText(referenceVisit)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#647175]">
                    Vitals
                  </p>
                  <p className="font-mono text-[12px] text-[#2c383b]">
                    {referenceVisit.vitals.bpSystolic && referenceVisit.vitals.bpDiastolic
                      ? `BP ${referenceVisit.vitals.bpSystolic}/${referenceVisit.vitals.bpDiastolic} · `
                      : ""}
                    {referenceVisit.vitals.pulse
                      ? `Pulse ${referenceVisit.vitals.pulse} · `
                      : ""}
                    {referenceVisit.vitals.temperature
                      ? `Temp ${referenceVisit.vitals.temperature}°${referenceVisit.vitals.temperatureUnit} · `
                      : ""}
                    {referenceVisit.vitals.weightKg
                      ? `Wt ${referenceVisit.vitals.weightKg} kg`
                      : "No vitals recorded"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-[#647175]">
                    Clinical Assessment
                  </p>
                  <p>{getVisitPrimaryDiagnosisText(referenceVisit)}</p>
                </div>
                {referenceVisit.treatmentPlan.approach && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#647175]">
                      Previous Plan
                    </p>
                    <p>{referenceVisit.treatmentPlan.approach}</p>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-[12.5px] text-[#7a878a]">
                Select a prior visit above to compare findings side by side.
              </p>
            )}
          </div>

          {/* Current Visit Column */}
          <div className="rounded-xl border border-[#cce4d9] bg-[#f4faf7] p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[#046c4b]">
                Current Follow-up · Visit #{draftVisit.visitNumber}
              </h2>
              <StatusBadge status={draftVisit.status} />
            </div>
            <div className="mt-3 space-y-3">
              <FormField label="Current Clinical Summary / Assessment" htmlFor="fu-assess">
                <AutoTextarea
                  id="fu-assess"
                  value={draftVisit.clinicalAssessment.summary ?? ""}
                  onChange={(e) =>
                    updateVisit((prev) => ({
                      ...prev,
                      clinicalAssessment: {
                        ...prev.clinicalAssessment,
                        summary: e.target.value,
                      },
                    }))
                  }
                  placeholder="Record current consultation findings & patient response..."
                  minRows={2}
                />
              </FormField>
              <FormField label="Provisional / Working Diagnosis" htmlFor="fu-dx">
                <Input
                  id="fu-dx"
                  value={draftVisit.clinicalAssessment.provisionalDiagnosis ?? ""}
                  onChange={(e) =>
                    updateVisit((prev) => ({
                      ...prev,
                      clinicalAssessment: {
                        ...prev.clinicalAssessment,
                        provisionalDiagnosis: e.target.value,
                      },
                    }))
                  }
                  placeholder="Updated diagnosis or status..."
                />
              </FormField>
              <p className="text-[11.5px] text-[#4b6059]">
                Need the full 17-section editor?{" "}
                <Link
                  href={`/admin/cases/${encodeURIComponent(activeCase.id)}/edit?visitId=${encodeURIComponent(draftVisit.id)}`}
                  className="font-semibold text-[#046c4b] underline-offset-2 hover:underline"
                >
                  Open Full Case Workspace
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Manual Symptom Progress Table */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f3] pb-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#162123]">
              Manual Symptom Progress Tracking
            </h2>
            <p className="text-[12px] text-[#647175]">
              All progress ratings are clinician-recorded — never auto-assessed.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={newSymptomText}
              onChange={(e) => setNewSymptomText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddSymptomRow();
                }
              }}
              placeholder="Add symptom to track..."
              className="h-9 w-[210px]"
            />
            <Button
              variant="outline"
              size="sm"
              icon={Plus}
              onClick={handleAddSymptomRow}
            >
              Add Row
            </Button>
          </div>
        </div>

        {draftVisit.symptomProgress.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-[#7a878a]">
            No symptoms tracked yet. Load complaints from the reference visit or add a row above.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#e5e9ec] text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
                  <th className="py-2 pr-3">Symptom</th>
                  <th className="w-[100px] py-2 pr-3">Prev (0–10)</th>
                  <th className="w-[100px] py-2 pr-3">Curr (0–10)</th>
                  <th className="w-[175px] py-2 pr-3">Progress Status</th>
                  <th className="py-2 pr-3">Doctor Notes</th>
                  <th className="w-[44px] py-2 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f3]">
                {draftVisit.symptomProgress.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3">
                      <Input
                        value={row.symptom}
                        onChange={(e) =>
                          handleUpdateSymptomRow(row.id, { symptom: e.target.value })
                        }
                        className="h-8"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <Input
                        type="number"
                        min={0}
                        max={10}
                        value={row.previousSeverity ?? ""}
                        onChange={(e) =>
                          handleUpdateSymptomRow(row.id, {
                            previousSeverity:
                              e.target.value === "" ? undefined : Number(e.target.value),
                          })
                        }
                        className="h-8 font-mono"
                        placeholder="—"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <Input
                        type="number"
                        min={0}
                        max={10}
                        value={row.currentSeverity ?? ""}
                        onChange={(e) =>
                          handleUpdateSymptomRow(row.id, {
                            currentSeverity:
                              e.target.value === "" ? undefined : Number(e.target.value),
                          })
                        }
                        className="h-8 font-mono"
                        placeholder="—"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <Select
                        aria-label={`Progress for ${row.symptom}`}
                        value={row.status}
                        onChange={(e) =>
                          handleUpdateSymptomRow(row.id, {
                            status: e.target.value as ProgressOption,
                          })
                        }
                        options={PROGRESS_OPTIONS.map((o) => ({ value: o, label: o }))}
                        className="h-8 text-[12px]"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <Input
                        value={row.notes ?? ""}
                        onChange={(e) =>
                          handleUpdateSymptomRow(row.id, { notes: e.target.value })
                        }
                        className="h-8"
                        placeholder="Observation..."
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveSymptomRow(row.id)}
                        className="cursor-pointer rounded-md p-1.5 text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                        aria-label="Remove symptom row"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Optional Trend Chart (only renders when numeric severity data exists) */}
      {severityChartData.length >= 2 && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <h2 className="text-[14px] font-semibold text-[#162123]">
            Clinician-Recorded Symptom Severity Trend
          </h2>
          <p className="mb-3 text-[12px] text-[#647175]">
            Average of recorded 0–10 symptom scores across visits (informational only).
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={severityChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e9ec" />
                <XAxis dataKey="visit" tick={{ fontSize: 12, fill: "#5c696d" }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: "#5c696d" }} />
                <Tooltip
                  formatter={(value) => [`${value} / 10`, "Avg Severity"]}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.date || ""
                  }
                />
                <Line
                  type="monotone"
                  dataKey="severity"
                  stroke="#046c4b"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#046c4b" }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Current Vitals */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <h2 className="mb-3 text-[15px] font-semibold text-[#162123]">
          Current Visit Vitals
        </h2>
        <VitalsSection
          vitals={draftVisit.vitals}
          previousVital={previousVital}
          onChange={(vitals) => updateVisit((prev) => ({ ...prev, vitals }))}
        />
      </div>

      {/* Treatment Plan & Advice */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <h2 className="mb-3 text-[15px] font-semibold text-[#162123]">
            Updated Treatment Plan
          </h2>
          <TreatmentPlanSection
            plan={draftVisit.treatmentPlan}
            patientId={draftVisit.patientId}
            caseId={draftVisit.caseId}
            visitId={draftVisit.id}
            onChange={(treatmentPlan) =>
              updateVisit((prev) => ({ ...prev, treatmentPlan }))
            }
          />
        </div>
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <h2 className="mb-3 text-[15px] font-semibold text-[#162123]">
            Patient Advice & Instructions
          </h2>
          <PatientAdviceSection
            advice={draftVisit.advice}
            snippets={state.doctorSnippets ?? []}
            onChange={(advice) => updateVisit((prev) => ({ ...prev, advice }))}
          />
        </div>
      </div>

      {/* Next Follow-up & Internal Notes */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <h2 className="mb-3 text-[15px] font-semibold text-[#162123]">
          Next Follow-up Scheduling
        </h2>
        <FollowUpSchedulingSection
          plan={draftVisit.followUpPlan}
          appointments={state.appointments}
          todayISO={todayISO}
          onChange={(followUpPlan) =>
            updateVisit((prev) => ({ ...prev, followUpPlan }))
          }
        />
      </div>

      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <h2 className="mb-3 text-[15px] font-semibold text-[#162123]">
          Internal Doctor Notes
        </h2>
        <InternalNotesSection
          notes={draftVisit.internalNotes}
          onChange={(internalNotes) =>
            updateVisit((prev) => ({ ...prev, internalNotes }))
          }
        />
      </div>

      <VisitReferenceDrawer
        visit={drawerVisit}
        onClose={() => setDrawerVisit(null)}
      />

      <CompleteCaseModal
        open={completeOpen}
        visit={draftVisit}
        hasNextWaitingToken={hasNextWaitingToken}
        onClose={() => setCompleteOpen(false)}
        onSaveDraft={() => {
          handleSaveDraft();
          setCompleteOpen(false);
        }}
        onConfirm={handleCompleteConfirm}
      />
    </div>
  );
}
