"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FlaskConical,
  History,
  LayoutTemplate,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  FormField,
  Input,
  PageHeader,
  Select,
  SideDrawer,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import { RxMedicineRow } from "./RxMedicineRow";
import { RxPreviewSheet } from "./RxPreviewSheet";
import { RxReviewModal } from "./RxReviewModal";
import {
  calculateFollowUpDate,
  createEmptyDigitalRx,
  createEmptyRxItem,
  formatRxNumber,
  INSTRUCTION_LANGUAGES,
  RX_CATEGORIES,
  validateRxForFinalization,
} from "@/lib/admin-rx";
import {
  deleteRxDraft,
  findLatestDraftForContext,
  readRxDraft,
  saveRxDraft,
} from "@/lib/admin-rx-drafts";
import { DEFAULT_RX_PRINT_SETTINGS, loadRxPrintSettings } from "@/lib/admin-rx-print-prefs";
import type {
  DigitalPrescription,
  InstructionLanguage,
  PrescriptionDraft,
  PrescriptionPrintSettings,
  PrescriptionTemplate,
  RxCategory,
  RxInvestigationRef,
  RxLineItem,
  SavedMedicineEntry,
} from "@/lib/admin-rx-types";
import { formatDate } from "@/lib/admin-format";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { getSlotsForDate } from "@/lib/admin-slots";

type Props = {
  prescriptionId?: string;
};

export function RxBuilderClient({ prescriptionId }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, ready, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [todayISO, setTodayISO] = useState("");
  const [rx, setRx] = useState<DigitalPrescription | null>(null);
  const [printSettings, setPrintSettings] = useState<PrescriptionPrintSettings>(
    DEFAULT_RX_PRINT_SETTINGS,
  );
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const [mobileView, setMobileView] = useState<"editor" | "preview">("editor");
  const [previewExpanded, setPreviewExpanded] = useState(true);
  const [previewZoom, setPreviewZoom] = useState(0.72);
  const [previewMode, setPreviewMode] = useState<"prescription" | "instruction-sheet">(
    "prescription",
  );
  const [saveLabel, setSaveLabel] = useState("Ready");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [prevRxDrawerOpen, setPrevRxDrawerOpen] = useState(false);
  const [savedEntriesDrawerOpen, setSavedEntriesDrawerOpen] = useState(false);
  const [conflictDraft, setConflictDraft] = useState<PrescriptionDraft | null>(null);
  const [recoveryDraft, setRecoveryDraft] = useState<PrescriptionDraft | null>(null);
  const [newInvName, setNewInvName] = useState("");
  const [newInvInstr, setNewInvInstr] = useState("");

  const initializedRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);

  const queryPatientId = searchParams.get("patientId") || "";
  const queryCaseId = searchParams.get("caseId") || "";
  const queryVisitId = searchParams.get("visitId") || "";
  const queryApptId = searchParams.get("appointmentId") || "";
  const queryTokenId = searchParams.get("tokenId") || "";
  const queryTemplateId = searchParams.get("templateId") || "";

  // Initial hydration (deferred to satisfy react-hooks/set-state-in-effect)
  useEffect(() => {
    if (!ready || !state || initializedRef.current) return;
    initializedRef.current = true;
    const snap = state;
    const t = window.setTimeout(() => {
      const now = new Date();
      const iso = getKolkataDateISO(now.getTime());
      const hhmm = now.toTimeString().slice(0, 5);
      setTodayISO(iso);
      setPrintSettings(loadRxPrintSettings());

      if (prescriptionId) {
        const existing = (snap.digitalPrescriptions ?? []).find(
          (r) => r.id === prescriptionId,
        );
        if (existing) {
          setRx(existing);
          const draft = readRxDraft(existing.id, existing.patientId);
          if (draft && draft.savedAt > existing.updatedAt) {
            setRecoveryDraft(draft);
          }
          return;
        }
      }

      const defaultPatient =
        (queryPatientId && snap.patients.find((p) => p.id === queryPatientId)) ||
        snap.patients.find((p) => p.status !== "Archived") ||
        snap.patients[0];

      const linkedCase = queryCaseId
        ? (snap.clinicalCases ?? []).find((c) => c.id === queryCaseId)
        : undefined;
      const linkedVisit = queryVisitId
        ? (snap.consultationVisits ?? []).find((v) => v.id === queryVisitId)
        : undefined;

      const allNums = (snap.digitalPrescriptions ?? []).map((r) => r.prescriptionNumber);
      const nextNum = formatRxNumber(allNums, Number(iso.slice(0, 4)) || 2026);
      const fresh = createEmptyDigitalRx({
        id: nextNum,
        prescriptionNumber: nextNum,
        patientId: defaultPatient?.id ?? "UNKNOWN",
        patientName: defaultPatient?.name ?? "Select Patient",
        assignedDoctor: snap.doctor.name,
        date: iso,
        time: hhmm,
        nowIso: now.toISOString(),
        caseId: linkedCase?.id || queryCaseId || undefined,
        caseNumber: linkedCase?.caseNumber || undefined,
        visitId: linkedVisit?.id || queryVisitId || undefined,
        visitNumber: linkedVisit?.visitNumber,
        appointmentId: queryApptId || undefined,
        queueTokenId: queryTokenId || undefined,
      });

      if (queryTemplateId) {
        const tpl = (snap.prescriptionTemplates ?? []).find(
          (t) => t.id === queryTemplateId && !t.archived,
        );
        if (tpl) {
          fresh.category = tpl.rxCategory;
          fresh.printLanguage = tpl.defaultLanguage;
          if (tpl.medicineEntries.length > 0) {
            fresh.items = tpl.medicineEntries.map((m) => ({
              ...m,
              id: `rxi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            }));
          }
          if (tpl.adviceSnippet) {
            fresh.advice = { ...fresh.advice, ...tpl.adviceSnippet };
          }
        }
      }

      if (defaultPatient) {
        const openDraft = findLatestDraftForContext({
          patientId: defaultPatient.id,
          caseId: fresh.caseId,
          visitId: fresh.visitId,
        });
        if (openDraft && openDraft.prescription.status === "Draft") {
          setRecoveryDraft(openDraft);
        }
      }
      setRx(fresh);
    }, 0);
    return () => window.clearTimeout(t);
  }, [
    ready,
    prescriptionId,
    state,
    queryPatientId,
    queryCaseId,
    queryVisitId,
    queryApptId,
    queryTokenId,
    queryTemplateId,
  ]);

  // Debounced auto-save to isolated draft storage
  useEffect(() => {
    if (!rx || rx.status !== "Draft") return;
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(() => {
      const res = saveRxDraft({ prescription: rx, baseRevision: rx.revision });
      if (res.ok) {
        if (res.conflict) {
          setConflictDraft(res.conflict);
          setSaveLabel("Conflict in another tab");
        } else {
          setSaveLabel(`Draft auto-saved ${new Date().toTimeString().slice(0, 5)}`);
        }
      } else {
        setSaveLabel("Draft save failed");
      }
    }, 900);
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, [rx]);

  const patient = useMemo(
    () => (rx ? state?.patients.find((p) => p.id === rx.patientId) : undefined),
    [state, rx],
  );

  const isArchivedPatient = patient?.status === "Archived";

  const linkedCase = useMemo(
    () =>
      rx?.caseId
        ? (state?.clinicalCases ?? []).find((c) => c.id === rx.caseId)
        : undefined,
    [state, rx],
  );

  const linkedVisit = useMemo(
    () =>
      rx?.visitId
        ? (state?.consultationVisits ?? []).find((v) => v.id === rx.visitId)
        : undefined,
    [state, rx],
  );

  const previousRxList = useMemo(() => {
    if (!rx) return [];
    return (state?.digitalPrescriptions ?? [])
      .filter((r) => r.patientId === rx.patientId && r.id !== rx.id && !r.archivedAt)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [state, rx]);

  const availableSlots = useMemo(() => {
    if (!rx?.followUpPlan.date || !state) return [];
    return getSlotsForDate(rx.followUpPlan.date, state.appointments);
  }, [rx, state]);

  const { duplicateNames } = useMemo(
    () =>
      rx
        ? validateRxForFinalization(rx)
        : { duplicateNames: [] as string[] },
    [rx],
  );

  const duplicateSet = useMemo(
    () => new Set(duplicateNames.map((n) => n.toLowerCase())),
    [duplicateNames],
  );

  const savedEntries = useMemo(
    () =>
      [...(state?.savedMedicineEntries ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
    [state],
  );

  const snippets = useMemo(
    () => (state?.instructionSnippets ?? []).filter((s) => !s.archived),
    [state],
  );

  const templates = useMemo(
    () => (state?.prescriptionTemplates ?? []).filter((t) => !t.archived),
    [state],
  );

  const handleSaveDraft = useCallback(() => {
    if (!rx) return;
    if (isArchivedPatient) {
      notify("Cannot save a new prescription for an archived patient.", "error");
      return;
    }
    const saved = actions.saveDigitalRxDraft(rx);
    setRx(saved);
    saveRxDraft({ prescription: saved, baseRevision: saved.revision });
    setSaveLabel(`Saved draft (${saved.prescriptionNumber})`);
    notify(`Saved draft ${saved.prescriptionNumber}.`);
  }, [rx, isArchivedPatient, actions, notify]);

  // Keyboard shortcuts: Ctrl/Cmd+S draft save, Ctrl/Cmd+P preview
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveDraft();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "p") {
        if (rx) {
          e.preventDefault();
          setReviewOpen(true);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSaveDraft, rx]);

  function updateItem(idx: number, nextItem: RxLineItem) {
    setRx((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((it, i) => (i === idx ? nextItem : it));
      return { ...prev, items };
    });
  }

  function moveItem(idx: number, dir: -1 | 1) {
    setRx((prev) => {
      if (!prev) return prev;
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.items.length) return prev;
      const copy = [...prev.items];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return { ...prev, items: copy };
    });
  }

  function duplicateItem(idx: number) {
    setRx((prev) => {
      if (!prev) return prev;
      const target = prev.items[idx];
      const copy = [...prev.items];
      copy.splice(idx + 1, 0, {
        ...target,
        id: `rxi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      });
      return { ...prev, items: copy };
    });
  }

  function removeItem(idx: number) {
    setRx((prev) => {
      if (!prev) return prev;
      const copy = prev.items.filter((_, i) => i !== idx);
      return {
        ...prev,
        items: copy.length > 0 ? copy : [createEmptyRxItem({ instructionLanguage: prev.printLanguage })],
      };
    });
  }

  function handleSaveAsReusable(item: RxLineItem) {
    if (!item.medicineName.trim()) {
      notify("Enter a medicine name first.", "error");
      return;
    }
    const nowIso = new Date().toISOString();
    const { id: _unusedId, snapshotUpdatedAt: _s, timingReviewed: _t, ...template } = item;
    void _unusedId;
    void _s;
    void _t;
    const entry: SavedMedicineEntry = {
      id: `sme-${savedEntries.length + 1}-${item.medicineName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 16)}`,
      label: `${item.medicineName}${item.strengthOrPotency ? ` ${item.strengthOrPotency}` : ""}`,
      category: item.category,
      itemTemplate: template,
      sortOrder: savedEntries.length + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    actions.saveSavedMedicineEntry(entry);
    notify(`Saved "${entry.label}" as a reusable entry.`);
  }

  function applyTemplate(tpl: PrescriptionTemplate) {
    setRx((prev) => {
      if (!prev) return prev;
      const newItems =
        tpl.medicineEntries.length > 0
          ? tpl.medicineEntries.map((m) => ({
              ...m,
              id: `rxi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            }))
          : prev.items;
      return {
        ...prev,
        category: tpl.rxCategory,
        printLanguage: tpl.defaultLanguage,
        items: newItems,
        advice: tpl.adviceSnippet ? { ...prev.advice, ...tpl.adviceSnippet } : prev.advice,
      };
    });
    notify(`Applied template "${tpl.name}".`);
  }

  function insertSavedEntry(entry: SavedMedicineEntry) {
    setRx((prev) => {
      if (!prev) return prev;
      const newRow: RxLineItem = {
        ...entry.itemTemplate,
        id: `rxi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const hasOnlyBlank =
        prev.items.length === 1 && !prev.items[0].medicineName.trim();
      return {
        ...prev,
        items: hasOnlyBlank ? [newRow] : [...prev.items, newRow],
      };
    });
    notify(`Inserted "${entry.label}".`);
  }

  function addInvestigation() {
    const trimmed = newInvName.trim();
    if (!trimmed || !rx) return;
    const existsOnCase = linkedVisit?.investigations.find(
      (i) => i.name.toLowerCase() === trimmed.toLowerCase(),
    );
    const inv: RxInvestigationRef = {
      id: `rxi-inv-${Date.now()}`,
      name: trimmed,
      instructions: newInvInstr.trim() || undefined,
      linkedCaseInvestigationId: existsOnCase?.id,
      includeInPrint: true,
    };
    setRx({ ...rx, investigations: [...rx.investigations, inv] });
    setNewInvName("");
    setNewInvInstr("");
  }

  function handleFinalize(after: "stay" | "print" | "bill" | "desk") {
    if (!rx) return;
    if (isArchivedPatient) {
      notify("Cannot finalize a prescription for an archived patient.", "error");
      return;
    }
    const { prescription: finalized } = actions.finalizeDigitalRx(rx, {
      bookFollowUpAppointment: rx.followUpPlan.bookAppointment,
    });
    deleteRxDraft(rx.id, rx.patientId);
    setReviewOpen(false);
    notify(`Finalized ${finalized.prescriptionNumber}.`);

    if (after === "print") {
      router.push(`/admin/prescriptions/${finalized.id}/print`);
    } else if (after === "bill") {
      router.push(`/admin/billing?patientId=${finalized.patientId}&rxId=${finalized.id}`);
    } else if (after === "desk") {
      router.push("/admin/doctor-desk");
    } else {
      router.push(`/admin/prescriptions/${finalized.id}`);
    }
  }

  if (!ready || !state || !rx) {
    return (
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-10 text-center text-[13px] text-[#64747d]">
        Loading prescription builder...
      </div>
    );
  }

  const isLocked = rx.status === "Finalized" || rx.status === "Revised" || rx.status === "Cancelled";

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Save}
        title={prescriptionId ? `Edit ${rx.prescriptionNumber}` : `New Prescription`}
        description={`Draft reference ${rx.prescriptionNumber} · ${saveLabel}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/prescriptions">
              <Button variant="secondary">
                <ArrowLeft className="h-3.5 w-3.5" />
                Directory
              </Button>
            </Link>
            <Button
              variant="secondary"
              disabled={isLocked || isArchivedPatient}
              onClick={handleSaveDraft}
            >
              <Save className="h-3.5 w-3.5" />
              Save Draft
            </Button>
            <Button
              variant="secondary"
              onClick={() => setPreviewExpanded((v) => !v)}
              className="hidden lg:inline-flex"
            >
              <Eye className="h-3.5 w-3.5" />
              {previewExpanded ? "Hide Preview" : "Show Preview"}
            </Button>
            <Button
              disabled={isLocked || isArchivedPatient}
              onClick={() => setReviewOpen(true)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Review & Finalize
            </Button>
          </div>
        }
      />

      {/* Archived Patient Guard */}
      {isArchivedPatient && (
        <div className="flex items-center gap-2 rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          This patient is archived. Creating or finalizing new prescriptions is disabled until the patient is restored.
        </div>
      )}

      {/* Locked Record Guard */}
      {isLocked && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            This prescription is {rx.status}. To record formal changes, use the Revision workflow from the details page.
          </span>
          <Link href={`/admin/prescriptions/${rx.id}`}>
            <Button variant="secondary">Open Prescription Details</Button>
          </Link>
        </div>
      )}

      {/* Draft Recovery Banner */}
      {recoveryDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#99ccc6] bg-[#eef7f6] px-4 py-2.5 text-[12.5px] text-[#0c4f49]">
          <span className="font-medium">
            Recovered unsaved draft from{" "}
            {new Date(recoveryDraft.savedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            ({recoveryDraft.prescription.items.length} medicine rows).
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setRx(recoveryDraft.prescription);
                setRecoveryDraft(null);
                notify("Restored unsaved draft.");
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Draft
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                deleteRxDraft(recoveryDraft.prescriptionId, recoveryDraft.patientId);
                setRecoveryDraft(null);
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      {/* Cross-Tab Conflict Banner */}
      {conflictDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-amber-300 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-900">
          <span className="font-medium">
            A newer revision of this draft was saved in another browser tab.
          </span>
          <Button
            variant="secondary"
            onClick={() => {
              setRx(conflictDraft.prescription);
              setConflictDraft(null);
              notify("Loaded latest draft from other tab.");
            }}
          >
            Load Latest
          </Button>
        </div>
      )}

      {/* Mobile View Switcher */}
      <div className="flex rounded-[10px] bg-[#edf2f4] p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileView("editor")}
          className={`flex-1 rounded-[7px] py-2 text-[12.5px] font-semibold ${
            mobileView === "editor" ? "bg-white text-[#0c4f49] shadow-sm" : "text-[#586a73]"
          }`}
        >
          Prescription Editor
        </button>
        <button
          type="button"
          onClick={() => setMobileView("preview")}
          className={`flex-1 rounded-[7px] py-2 text-[12.5px] font-semibold ${
            mobileView === "preview" ? "bg-white text-[#0c4f49] shadow-sm" : "text-[#586a73]"
          }`}
        >
          Live Preview
        </button>
      </div>

      {/* Main Split-Screen Workspace */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          previewExpanded ? "lg:grid-cols-12" : "lg:grid-cols-1"
        }`}
      >
        {/* LEFT: EDITOR */}
        <div
          className={`space-y-4 ${
            previewExpanded ? "lg:col-span-7" : "lg:col-span-1"
          } ${mobileView === "preview" ? "hidden lg:block" : ""}`}
        >
          {/* Collapsible Patient Clinical Summary */}
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white">
            <button
              type="button"
              onClick={() => setSummaryExpanded((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[13.5px] font-bold text-[#111e24]">
                  Patient & Encounter Context
                </span>
                <StatusBadge status={rx.status} showDot />
                {patient?.allergies?.trim() ? (
                  <span className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                    Allergy: {patient.allergies.trim()}
                  </span>
                ) : (
                  <span className="rounded bg-[#f0f4f5] px-2 py-0.5 text-[11px] text-[#64747d]">
                    Allergy not recorded
                  </span>
                )}
              </div>
              {summaryExpanded ? (
                <ChevronUp className="h-4 w-4 text-[#64747d]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#64747d]" />
              )}
            </button>

            {summaryExpanded && (
              <div className="space-y-3 border-t border-[#eef2f4] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <FormField label="Patient">
                      <Select
                        disabled={isLocked}
                        value={rx.patientId}
                        onChange={(e) => {
                          const nextP = state.patients.find((p) => p.id === e.target.value);
                          if (nextP) {
                            setRx({
                              ...rx,
                              patientId: nextP.id,
                              patientName: nextP.name,
                              caseId: undefined,
                              caseNumber: undefined,
                              visitId: undefined,
                            });
                          }
                        }}
                      >
                        {state.patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.id}){p.status === "Archived" ? " [Archived]" : ""}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  </div>
                  <FormField label="Category">
                    <Select
                      disabled={isLocked}
                      value={rx.category}
                      onChange={(e) =>
                        setRx({ ...rx, category: e.target.value as RxCategory })
                      }
                    >
                      {RX_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Print Language">
                    <Select
                      disabled={isLocked}
                      value={rx.printLanguage}
                      onChange={(e) =>
                        setRx({
                          ...rx,
                          printLanguage: e.target.value as InstructionLanguage,
                        })
                      }
                    >
                      {INSTRUCTION_LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[#f8fafb] px-3 py-2 text-[12px] text-[#475861]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {patient && (
                      <span>
                        {patient.age} yrs / {patient.gender} · {patient.bloodGroup || "BG N/A"}
                      </span>
                    )}
                    {linkedCase && (
                      <span>
                        Case:{" "}
                        <Link
                          href={`/admin/cases/${linkedCase.id}`}
                          className="font-semibold text-[#0f766e] hover:underline"
                        >
                          {linkedCase.caseNumber}
                        </Link>
                      </span>
                    )}
                    {linkedVisit && (
                      <span>
                        Visit #{linkedVisit.visitNumber}
                        {linkedVisit.vitals.bpSystolic
                          ? ` · BP ${linkedVisit.vitals.bpSystolic}/${linkedVisit.vitals.bpDiastolic ?? ""}`
                          : ""}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrevRxDrawerOpen(true)}
                    className="inline-flex items-center gap-1 font-semibold text-[#0f766e] hover:underline"
                  >
                    <History className="h-3.5 w-3.5" />
                    Previous Rx ({previousRxList.length})
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Templates & Saved Reusable Entries Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#e5e9ec] bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <LayoutTemplate className="h-4 w-4 text-[#0f766e]" />
              <span className="text-[12px] font-semibold text-[#33464f]">Apply Template:</span>
              <Select
                disabled={isLocked}
                value=""
                onChange={(e) => {
                  const found = templates.find((t) => t.id === e.target.value);
                  if (found) applyTemplate(found);
                }}
                className="h-8 w-52 text-[12px]"
              >
                <option value="">Choose blank/custom template...</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant="secondary"
              disabled={isLocked}
              onClick={() => setSavedEntriesDrawerOpen(true)}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Saved Entries ({savedEntries.length})
            </Button>
          </div>

          {/* Medicines Builder */}
          <div className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-bold text-[#111e24]">
                  Medicines ({rx.items.length})
                </h2>
                <p className="text-[11.5px] text-[#64747d]">
                  Manual entry only — verify potency, dose, timing, and duration before finalizing.
                </p>
              </div>
              <Button
                disabled={isLocked}
                onClick={() =>
                  setRx({
                    ...rx,
                    items: [
                      ...rx.items,
                      createEmptyRxItem({ instructionLanguage: rx.printLanguage }),
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Medicine
              </Button>
            </div>

            <div className="space-y-3">
              {rx.items.map((item, idx) => {
                const catalogEntry = item.medicineId
                  ? (state.medicineCatalog ?? []).find((m) => m.id === item.medicineId)
                  : undefined;
                return (
                  <RxMedicineRow
                    key={item.id}
                    item={item}
                    index={idx}
                    total={rx.items.length}
                    isDuplicate={
                      Boolean(item.medicineName.trim()) &&
                      duplicateSet.has(item.medicineName.trim().toLowerCase())
                    }
                    isFavourite={Boolean(catalogEntry?.isFavourite)}
                    onChange={(nextItem) => updateItem(idx, nextItem)}
                    onMoveUp={() => moveItem(idx, -1)}
                    onMoveDown={() => moveItem(idx, 1)}
                    onDuplicate={() => duplicateItem(idx)}
                    onRemove={() => removeItem(idx)}
                    onToggleFavourite={() => {
                      if (item.medicineId) actions.toggleMedicineFavourite(item.medicineId);
                    }}
                    onSaveAsReusable={() => handleSaveAsReusable(item)}
                  />
                );
              })}
            </div>
          </div>

          {/* Advice & Snippets */}
          <div className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-[#111e24]">
                Patient Advice & Instructions
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[#475861]">
                <input
                  type="checkbox"
                  checked={rx.advice.includeInPrint}
                  onChange={(e) =>
                    setRx({
                      ...rx,
                      advice: { ...rx.advice, includeInPrint: e.target.checked },
                    })
                  }
                  className="h-3.5 w-3.5 rounded text-[#0f766e]"
                />
                Include on Printout
              </label>
            </div>

            {snippets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#64747d]">
                  Insert snippet:
                </span>
                {snippets.slice(0, 6).map((sn) => (
                  <button
                    key={sn.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      setRx({
                        ...rx,
                        advice: {
                          ...rx.advice,
                          general: rx.advice.general
                            ? `${rx.advice.general}\n${sn.content}`
                            : sn.content,
                        },
                      })
                    }
                    className="rounded-md border border-[#dce3e7] bg-[#f8fafb] px-2 py-1 text-[11px] font-medium text-[#33464f] hover:border-[#0f766e] hover:bg-[#e7f4f2] hover:text-[#0c4f49]"
                  >
                    + {sn.title} ({sn.language.slice(0, 2).toUpperCase()})
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="General Advice">
                <AutoTextarea
                  value={rx.advice.general ?? ""}
                  onChange={(e) =>
                    setRx({
                      ...rx,
                      advice: { ...rx.advice, general: e.target.value },
                    })
                  }
                  placeholder="General instructions (EN / GU / HI)"
                />
              </FormField>
              <FormField label="Dietary Advice">
                <AutoTextarea
                  value={rx.advice.dietary ?? ""}
                  onChange={(e) =>
                    setRx({
                      ...rx,
                      advice: { ...rx.advice, dietary: e.target.value },
                    })
                  }
                  placeholder="Diet or fluid notes"
                />
              </FormField>
              <FormField label="Lifestyle & Activity">
                <AutoTextarea
                  value={rx.advice.lifestyle ?? ""}
                  onChange={(e) =>
                    setRx({
                      ...rx,
                      advice: { ...rx.advice, lifestyle: e.target.value },
                    })
                  }
                  placeholder="Sleep, rest, routine"
                />
              </FormField>
              <FormField label="Precautions">
                <AutoTextarea
                  value={rx.advice.precautions ?? ""}
                  onChange={(e) =>
                    setRx({
                      ...rx,
                      advice: { ...rx.advice, precautions: e.target.value },
                    })
                  }
                  placeholder="Precautions / when to review earlier"
                />
              </FormField>
            </div>
          </div>

          {/* Investigations & Follow-up */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-[#0f766e]" />
                <h2 className="text-[14px] font-bold text-[#111e24]">
                  Advised Investigations
                </h2>
              </div>
              <div className="flex gap-2">
                <Input
                  value={newInvName}
                  onChange={(e) => setNewInvName(e.target.value)}
                  placeholder="Test / investigation name"
                />
                <Input
                  value={newInvInstr}
                  onChange={(e) => setNewInvInstr(e.target.value)}
                  placeholder="Note (opt.)"
                />
                <Button variant="secondary" disabled={isLocked} onClick={addInvestigation}>
                  Add
                </Button>
              </div>
              {rx.investigations.length > 0 && (
                <ul className="space-y-1.5">
                  {rx.investigations.map((inv) => (
                    <li
                      key={inv.id}
                      className="flex items-center justify-between gap-2 rounded-[8px] border border-[#e5e9ec] px-2.5 py-1.5 text-[12px]"
                    >
                      <span className="truncate">
                        <strong className="text-[#111e24]">{inv.name}</strong>
                        {inv.instructions ? ` — ${inv.instructions}` : ""}
                        {inv.linkedCaseInvestigationId && (
                          <span className="ml-1.5 rounded bg-[#e7f4f2] px-1.5 py-0.5 text-[10px] text-[#0c4f49]">
                            Linked to case
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRx({
                            ...rx,
                            investigations: rx.investigations.filter((x) => x.id !== inv.id),
                          })
                        }
                        className="text-[#8a979e] hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#0f766e]" />
                <h2 className="text-[14px] font-bold text-[#111e24]">
                  Follow-up Plan
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["none", "None"],
                    ["days", "+Days"],
                    ["weeks", "+Weeks"],
                    ["months", "+Months"],
                    ["date", "Pick Date"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      if (m === "none") {
                        setRx({ ...rx, followUpPlan: { mode: "none", bookAppointment: false } });
                      } else if (m === "date") {
                        setRx({
                          ...rx,
                          followUpPlan: {
                            ...rx.followUpPlan,
                            mode: "date",
                            date: rx.followUpPlan.date || todayISO,
                          },
                        });
                      } else {
                        const offset = m === "days" ? 7 : 1;
                        const nextDate = calculateFollowUpDate(
                          m,
                          offset,
                          rx.date || todayISO,
                        );
                        setRx({
                          ...rx,
                          followUpPlan: {
                            ...rx.followUpPlan,
                            mode: m,
                            offsetValue: offset,
                            date: nextDate,
                          },
                        });
                      }
                    }}
                    className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${
                      rx.followUpPlan.mode === m
                        ? "bg-[#0f766e] text-white"
                        : "bg-[#f0f4f5] text-[#475861] hover:bg-[#e3ebee]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {rx.followUpPlan.mode !== "none" && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    {(rx.followUpPlan.mode === "days" ||
                      rx.followUpPlan.mode === "weeks" ||
                      rx.followUpPlan.mode === "months") && (
                      <FormField label={`Count (${rx.followUpPlan.mode})`}>
                        <Input
                          type="number"
                          min={1}
                          value={rx.followUpPlan.offsetValue ?? 1}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            const nextDate = calculateFollowUpDate(
                              rx.followUpPlan.mode as "days" | "weeks" | "months",
                              val,
                              rx.date || todayISO,
                            );
                            setRx({
                              ...rx,
                              followUpPlan: {
                                ...rx.followUpPlan,
                                offsetValue: val,
                                date: nextDate,
                              },
                            });
                          }}
                        />
                      </FormField>
                    )}
                    <FormField label="Follow-up Date">
                      <Input
                        type="date"
                        value={rx.followUpPlan.date ?? ""}
                        onChange={(e) =>
                          setRx({
                            ...rx,
                            followUpPlan: {
                              ...rx.followUpPlan,
                              date: e.target.value,
                              time: undefined,
                            },
                          })
                        }
                      />
                    </FormField>
                  </div>

                  {rx.followUpPlan.date && (
                    <FormField label="Preferred Clinic Slot (Optional)">
                      <Select
                        value={rx.followUpPlan.time ?? ""}
                        onChange={(e) =>
                          setRx({
                            ...rx,
                            followUpPlan: {
                              ...rx.followUpPlan,
                              time: e.target.value || undefined,
                            },
                          })
                        }
                      >
                        <option value="">No slot selected (Reminder only)</option>
                        {availableSlots
                          .filter((s) => !s.booked && !s.blocked)
                          .map((s) => (
                            <option key={s.time} value={s.time}>
                              {s.label} ({s.session})
                            </option>
                          ))}
                      </Select>
                    </FormField>
                  )}

                  <FormField label="Purpose / Reason">
                    <Input
                      value={rx.followUpPlan.reason ?? ""}
                      onChange={(e) =>
                        setRx({
                          ...rx,
                          followUpPlan: { ...rx.followUpPlan, reason: e.target.value },
                        })
                      }
                      placeholder="e.g. Symptom progress review"
                    />
                  </FormField>

                  <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#33464f]">
                    <input
                      type="checkbox"
                      disabled={!rx.followUpPlan.time}
                      checked={rx.followUpPlan.bookAppointment && Boolean(rx.followUpPlan.time)}
                      onChange={(e) =>
                        setRx({
                          ...rx,
                          followUpPlan: {
                            ...rx.followUpPlan,
                            bookAppointment: e.target.checked,
                          },
                        })
                      }
                      className="h-3.5 w-3.5 rounded text-[#0f766e]"
                    />
                    Also create confirmed follow-up appointment (requires slot)
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Strictly Private Internal Notes */}
          <div className="rounded-[14px] border border-[#f1d5a7] bg-[#fffaf0] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#7c4f0a]">
                <Lock className="h-3.5 w-3.5" />
                Internal Doctor Notes (Private)
              </span>
              <span className="rounded bg-[#f7ebd2] px-2 py-0.5 text-[10.5px] font-semibold text-[#7c4f0a]">
                Never printed or exported
              </span>
            </div>
            <Textarea
              rows={2}
              value={rx.internalNotes ?? ""}
              onChange={(e) => setRx({ ...rx, internalNotes: e.target.value })}
              placeholder="Private observations strictly excluded from live preview, printouts, CSV exports, and global search."
              className="bg-white"
            />
          </div>
        </div>

        {/* RIGHT: LIVE PREVIEW */}
        {previewExpanded && (
          <div
            className={`lg:col-span-5 ${
              mobileView === "editor" ? "hidden lg:block" : ""
            }`}
          >
            <div className="sticky top-20 space-y-3 rounded-[14px] border border-[#e5e9ec] bg-[#eef2f4] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-white px-3 py-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewMode("prescription")}
                    className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${
                      previewMode === "prescription"
                        ? "bg-[#0f766e] text-white"
                        : "text-[#475861] hover:bg-[#f0f4f5]"
                    }`}
                  >
                    Rx Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode("instruction-sheet")}
                    className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${
                      previewMode === "instruction-sheet"
                        ? "bg-[#0f766e] text-white"
                        : "text-[#475861] hover:bg-[#f0f4f5]"
                    }`}
                  >
                    Instruction Sheet
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Zoom out preview"
                    onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                    className="rounded p-1 text-[#475861] hover:bg-[#f0f4f5]"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center text-[11px] font-semibold text-[#33464f]">
                    {Math.round(previewZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in preview"
                    onClick={() => setPreviewZoom((z) => Math.min(1.1, Number((z + 0.1).toFixed(2))))}
                    className="rounded p-1 text-[#475861] hover:bg-[#f0f4f5]"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Open Print Studio"
                    onClick={() => {
                      const saved = actions.saveDigitalRxDraft(rx);
                      router.push(`/admin/prescriptions/${saved.id}/print`);
                    }}
                    className="ml-1 rounded p-1 text-[#0f766e] hover:bg-[#e7f4f2]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="max-h-[calc(100vh-190px)] overflow-auto rounded-[10px] p-1">
                <div
                  style={{
                    transform: `scale(${previewZoom})`,
                    transformOrigin: "top center",
                    width: `${Math.round(100 / previewZoom)}%`,
                  }}
                >
                  <RxPreviewSheet
                    rx={rx}
                    patient={patient}
                    doctor={state.doctor}
                    settings={printSettings}
                    mode={previewMode}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Previous Rx Read-Only Drawer */}
      <SideDrawer
        open={prevRxDrawerOpen}
        onClose={() => setPrevRxDrawerOpen(false)}
        title={`Previous Prescriptions — ${rx.patientName}`}
        description="Read-only view so you never lose your active draft."
        widthClass="max-w-lg"
      >
        {previousRxList.length === 0 ? (
          <p className="text-[13px] text-[#64747d]">
            No previous prescriptions recorded for this patient.
          </p>
        ) : (
          <div className="space-y-3">
            {previousRxList.map((prev) => (
              <div
                key={prev.id}
                className="rounded-[12px] border border-[#dce3e7] bg-white p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#111e24]">{prev.prescriptionNumber}</p>
                    <p className="text-[11.5px] text-[#64747d]">
                      {formatDate(prev.date)} · {prev.category} · {prev.printLanguage}
                    </p>
                  </div>
                  <StatusBadge status={prev.status} />
                </div>
                <ul className="mt-2 space-y-1 text-[12px] text-[#33464f]">
                  {prev.items.map((it) => (
                    <li key={it.id}>
                      • <strong>{it.medicineName}</strong>
                      {it.strengthOrPotency ? ` (${it.strengthOrPotency})` : ""}
                      {it.durationValue ? ` — ${it.durationValue} ${it.durationUnit}` : ""}
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 flex justify-end gap-2">
                  <Link href={`/admin/prescriptions/${prev.id}`} target="_blank">
                    <Button variant="ghost">View Full</Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </SideDrawer>

      {/* Reusable Saved Medicine Entries Drawer */}
      <SideDrawer
        open={savedEntriesDrawerOpen}
        onClose={() => setSavedEntriesDrawerOpen(false)}
        title="Reusable Medicine Entries"
        description="Doctor-configured labels with zero patient data. Click to insert into the current prescription."
        widthClass="max-w-md"
      >
        {savedEntries.length === 0 ? (
          <p className="text-[13px] text-[#64747d]">
            No saved entries yet. Click the bookmark icon on any medicine row to save it.
          </p>
        ) : (
          <div className="space-y-2.5">
            {savedEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-[#dce3e7] p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-[#111e24]">
                    {entry.label}
                  </p>
                  <p className="text-[11px] text-[#64747d]">
                    {entry.category} · {entry.itemTemplate.formulation}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => {
                    insertSavedEntry(entry);
                    setSavedEntriesDrawerOpen(false);
                  }}
                >
                  Insert
                </Button>
              </div>
            ))}
          </div>
        )}
      </SideDrawer>

      <RxReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        rx={rx}
        patient={patient}
        onSaveDraft={handleSaveDraft}
        onFinalize={handleFinalize}
        showReturnToDesk={Boolean(queryTokenId)}
      />
    </div>
  );
}
