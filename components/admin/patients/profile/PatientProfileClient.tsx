"use client";

import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  FilePlus2,
  FileText,
  FlaskConical,
  FolderOpen,
  HeartPulse,
  History,
  MoreHorizontal,
  Pencil,
  Pill,
  Printer,
  ReceiptText,
  ShieldAlert,
  Stethoscope,
  StickyNote,
  User,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { PatientCardPrintModal } from "@/components/admin/patients/PatientCardPrintModal";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PatientAvatar,
  Skeleton,
  StatusBadge,
} from "@/components/admin/ui";
import { deleteDocumentBlob, isLabCategory } from "@/lib/admin-doc-db";
import { formatDate, formatINR, toISODate } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import { enrichPatients } from "@/lib/admin-patients";
import { buildPatientTimeline } from "@/lib/admin-timeline";
import type { PatientDocument } from "@/lib/admin-types";
import { BillingTab } from "./BillingTab";
import {
  AppointmentsTab,
  CaseHistoryTab,
  PrescriptionsTab,
} from "./ClinicalTabs";
import { DocumentsTab } from "./DocumentsTabs";
import { FollowUpsTab, NotesTab } from "./FollowUpsNotesTabs";
import { OverviewTab, type ProfileTabId } from "./OverviewTab";
import { PatientSummaryPrintModal } from "./PatientSummaryPrintModal";
import { TimelineTab } from "./TimelineTab";
import { VitalsTab } from "./VitalsTab";

const TAB_ITEMS: ReadonlyArray<{
  id: ProfileTabId;
  label: string;
  icon: typeof User;
}> = [
  { id: "overview", label: "Overview", icon: User },
  { id: "timeline", label: "Timeline", icon: History },
  { id: "cases", label: "Case History", icon: FileText },
  { id: "prescriptions", label: "Prescriptions", icon: Pill },
  { id: "appointments", label: "Appointments", icon: CalendarDays },
  { id: "vitals", label: "Vitals", icon: HeartPulse },
  { id: "labs", label: "Lab Reports", icon: FlaskConical },
  { id: "billing", label: "Billing", icon: Wallet },
  { id: "followups", label: "Follow-ups", icon: CalendarClock },
  { id: "documents", label: "Documents", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: StickyNote },
];

const VALID_TAB_IDS = new Set<string>(TAB_ITEMS.map((t) => t.id));

function ProfileSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-[136px] rounded-[14px]" />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[88px] rounded-[14px]" />
        ))}
      </div>
      <Skeleton className="h-11 rounded-xl" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Skeleton className="h-[340px] rounded-[14px]" />
        <Skeleton className="h-[340px] rounded-[14px]" />
      </div>
    </div>
  );
}

export function PatientProfileClient({ patientId }: { patientId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { state, ready, actions } = useClinicStore();
  const {
    openBookAppointment,
    openRescheduleAppointment,
    openQuickBilling,
    openPrintCenter,
    notify,
  } = useAdminActions();

  const rawTab = searchParams.get("tab") ?? "overview";
  const activeTab: ProfileTabId = VALID_TAB_IDS.has(rawTab)
    ? (rawTab as ProfileTabId)
    : "overview";

  const [menuOpen, setMenuOpen] = useState(false);
  const [printCardOpen, setPrintCardOpen] = useState(false);
  const [printSummaryOpen, setPrintSummaryOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [jumpDocId, setJumpDocId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const setActiveTab = (tab: ProfileTabId) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "overview") params.delete("tab");
    else params.set("tab", tab);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // Strictly isolated patient-scoped dataset
  const data = useMemo(() => {
    if (!state) return null;
    const enrichedRow =
      enrichPatients(state).find((p) => p.id === patientId) ?? null;
    if (!enrichedRow) return null;

    const todayISO = toISODate(new Date());
    const appointments = state.appointments.filter((a) => a.patientId === patientId);
    const casePapers = state.casePapers
      .filter((c) => c.patientId === patientId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const prescriptions = state.prescriptions.filter(
      (r) => r.patientId === patientId,
    );
    const followUps = state.followUps.filter((f) => f.patientId === patientId);
    const invoices = state.invoices.filter((i) => i.patientId === patientId);
    const payments = state.payments.filter((p) => p.patientId === patientId);
    const vitals = (state.vitals ?? [])
      .filter((v) => v.patientId === patientId)
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    const documents = (state.documents ?? []).filter(
      (d) => d.patientId === patientId,
    );
    const labReports = documents.filter((d) => isLabCategory(d.category));
    const notes = (state.patientNotes ?? []).filter(
      (n) => n.patientId === patientId,
    );
    const familyMembers = (enrichedRow.familyMemberIds ?? [])
      .map((fid) => state.patients.find((p) => p.id === fid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const recentActivity = state.activityLogs
      .filter(
        (log) =>
          log.entityId === patientId ||
          log.details.includes(patientId) ||
          log.details.toLowerCase().includes(enrichedRow.name.toLowerCase()),
      )
      .slice(0, 6);

    const upcomingAppointments = appointments
      .filter(
        (a) =>
          a.date >= todayISO &&
          a.status !== "Cancelled" &&
          a.status !== "Completed" &&
          a.status !== "No Show",
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

    const nextFollowUp =
      followUps
        .filter(
          (f) =>
            f.status === "Due Today" ||
            f.status === "Upcoming" ||
            f.status === "Overdue",
        )
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null;

    const followUpsByCaseId = new Map<string, string>();
    for (const fu of followUps) {
      if (!followUpsByCaseId.has(fu.caseId) && fu.status !== "Cancelled") {
        followUpsByCaseId.set(fu.caseId, fu.dueDate);
      }
    }

    const timelineEvents = buildPatientTimeline(enrichedRow, state);

    return {
      patient: enrichedRow,
      timelineEvents,
      appointments,
      upcomingAppointments,
      casePapers,
      prescriptions,
      followUps,
      followUpsByCaseId,
      nextFollowUp,
      invoices,
      payments,
      vitals,
      documents,
      labReports,
      notes,
      familyMembers,
      recentActivity,
    };
  }, [state, patientId]);

  if (!ready || !state) {
    return <ProfileSkeleton />;
  }

  if (!data) {
    return (
      <div className="py-12">
        <EmptyState
          icon={User}
          title="Patient profile not found"
          description={`No patient record exists with ID "${patientId}". It may have been removed or reset in demo data.`}
          action={
            <Link
              href="/admin/patients"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#046c4b] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#03553b]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back to Patients</span>
            </Link>
          }
        />
      </div>
    );
  }

  const { patient } = data;
  const isArchived = patient.status === "Archived";
  const hasAllergy =
    patient.allergies &&
    patient.allergies.trim().toLowerCase() !== "none known" &&
    patient.allergies.trim().toLowerCase() !== "none";

  const tabCounts: Partial<Record<ProfileTabId, number>> = {
    timeline: data.timelineEvents.length,
    cases: data.casePapers.length,
    prescriptions: data.prescriptions.length,
    appointments: data.appointments.length,
    vitals: data.vitals.length,
    labs: data.labReports.length,
    billing: data.invoices.length,
    followups: data.followUps.length,
    documents: data.documents.length,
    notes: data.notes.length,
  };

  const handleDeleteDocument = (doc: PatientDocument) => {
    if (doc.blobKey) {
      void deleteDocumentBlob(doc.blobKey).catch(() => {});
    }
    actions.deleteDocument(doc.id);
    notify(`Removed "${doc.name}"`, "info");
  };

  const handleOpenTimelineDocument = (documentId: string) => {
    const target = data.documents.find((d) => d.id === documentId);
    if (!target) return;
    setJumpDocId(documentId);
    setActiveTab(isLabCategory(target.category) ? "labs" : "documents");
  };

  const handleStartConsultation = () => {
    if (isArchived) {
      notify("Restore this archived patient before starting a consultation.", "info");
      return;
    }
    const activeAppt = data.appointments.find(
      (a) =>
        a.status !== "Cancelled" &&
        a.status !== "Completed" &&
        a.status !== "No Show",
    );
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes(),
    ).padStart(2, "0")}`;

    if (activeAppt) {
      actions.updateAppointment(activeAppt.id, { status: "In Consultation" });
      const token = actions.createQueueToken({
        patientId: patient.id,
        patientName: patient.name,
        appointmentId: activeAppt.id,
        checkedInAt: hhmm,
        session: now.getHours() < 15 ? "Morning" : "Evening",
        priority: "Normal",
        status: "In Consultation",
      });
      notify(
        `Started consultation with ${patient.name} (Token #${String(
          token.tokenNumber,
        ).padStart(2, "0")})`,
      );
    } else {
      notify(
        `No active appointment for ${patient.name} — opening booking drawer`,
        "info",
      );
      openBookAppointment({ initialPatientId: patient.id });
    }
  };

  const handleToggleArchive = () => {
    const nextStatus = isArchived ? "Active" : "Archived";
    actions.updatePatient(patient.id, { status: nextStatus });
    notify(
      isArchived
        ? `Restored ${patient.name} to Active status`
        : `Archived ${patient.name} (${patient.id})`,
    );
    setArchiveConfirmOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-[#647175]"
      >
        <span>Clinical</span>
        <span aria-hidden="true">/</span>
        <Link href="/admin/patients" className="hover:text-[#046c4b]">
          Patients
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-mono text-[#162123]">{patient.id}</span>
      </nav>

      {/* Archived banner */}
      {isArchived && (
        <div
          role="status"
          className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#f5d08a] bg-[#fffbeb] px-4 py-3 text-[13px] text-[#78350f] sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0 text-[#d97706]" aria-hidden="true" />
            <span>
              This patient profile is <strong>Archived</strong>. Creating new
              visits, cases, prescriptions, vitals, bills, or follow-ups is paused
              until restored.
            </span>
          </div>
          <Button
            size="sm"
            icon={ArchiveRestore}
            onClick={() => setArchiveConfirmOpen(true)}
            className="shrink-0 self-start sm:self-auto"
          >
            Restore Patient
          </Button>
        </div>
      )}

      {/* 1. Compact Profile Header */}
      <header className="rounded-[14px] border border-[#e5e9ec] bg-white p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <PatientAvatar
              name={patient.name}
              src={patient.photoDataUrl}
              size="lg"
              className="!size-14 !text-[17px] sm:!size-16 sm:!text-[19px]"
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[21px] font-semibold leading-[1.2] tracking-[-0.025em] text-[#162123] sm:text-[23px]">
                  {[patient.title, patient.name].filter(Boolean).join(" ")}
                </h1>
                <span className="rounded-md border border-[#cde3d9] bg-[#edf6f2] px-2 py-0.5 font-mono text-[12px] font-semibold text-[#046c4b] tabular-nums">
                  {patient.id}
                </span>
                <StatusBadge status={patient.status} />
              </div>

              <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#475458]">
                <span>
                  {formatPatientAge(patient.age, patient.ageUnit, patient.ageIsApprox)}{" "}
                  · {patient.gender} · Blood <strong>{patient.bloodGroup}</strong>
                </span>
                <span aria-hidden="true" className="text-[#cbd5d2]">
                  |
                </span>
                <span className="font-mono text-[12.5px]">{patient.phone}</span>
                <span aria-hidden="true" className="text-[#cbd5d2]">
                  |
                </span>
                <span>{patient.city}</span>
              </p>

              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#6d7a7d] tabular-nums">
                <span>Registered: {formatDate(patient.createdAt)}</span>
                <span>Last Visit: {formatDate(patient.lastVisitResolved)}</span>
              </p>

              {/* Prominent allergy & medical alert badges */}
              {(hasAllergy || patient.specialAlerts?.trim()) && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {patient.specialAlerts?.trim() && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#f5c2c0] bg-[#fef3f2] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#b42318]">
                      <ShieldAlert className="size-3.5" aria-hidden="true" />
                      <span>Alert: {patient.specialAlerts}</span>
                    </span>
                  )}
                  {hasAllergy && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#f5d08a] bg-[#fffbeb] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#92400e]">
                      <AlertTriangle className="size-3.5" aria-hidden="true" />
                      <span>Allergy: {patient.allergies}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Header actions */}
          <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
            <Link
              href={`/admin/patients/${patient.id}/edit`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3.5 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              <span>Edit Patient</span>
            </Link>

            <Button
              variant="secondary"
              size="sm"
              icon={CalendarPlus}
              disabled={isArchived}
              onClick={() => openBookAppointment({ initialPatientId: patient.id })}
              className="h-9"
            >
              Book Appointment
            </Button>

            <Button
              size="sm"
              icon={Stethoscope}
              disabled={isArchived}
              onClick={handleStartConsultation}
              className="h-9"
            >
              Start Consultation
            </Button>

            {/* More Actions dropdown */}
            <div ref={menuRef} className="relative">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="h-9"
                aria-expanded={menuOpen}
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">More</span>
                <ChevronDown className="size-3.5 opacity-70" aria-hidden="true" />
              </Button>

              {menuOpen && (
                <div
                  role="menu"
                  className="admin-popover absolute right-0 top-[calc(100%+6px)] z-30 w-[224px] rounded-xl border border-[#dce3e1] bg-white p-1.5 text-left shadow-[0_14px_34px_-12px_rgb(2_59_41/0.24)]"
                >
                  {isArchived ? (
                    <>
                      <span className="block px-2.5 py-1.5 text-[11.5px] text-[#7a878a]">
                        Restore to create new clinical records
                      </span>
                      <div className="my-1 border-t border-[#eef1f3]" />
                    </>
                  ) : (
                    <>
                      <Link
                        href={`/admin/case-papers/new?patientId=${patient.id}`}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                      >
                        <FilePlus2 className="size-3.5" aria-hidden="true" />
                        <span>New Case</span>
                      </Link>
                      <Link
                        href={`/admin/prescriptions/new?patientId=${patient.id}`}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                      >
                        <Pill className="size-3.5" aria-hidden="true" />
                        <span>Create Prescription</span>
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          openQuickBilling({ initialPatientId: patient.id });
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                      >
                        <ReceiptText className="size-3.5" aria-hidden="true" />
                        <span>Generate Bill</span>
                      </button>
                      <div className="my-1 border-t border-[#eef1f3]" />
                    </>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      openPrintCenter({ docType: "id-card", patientIds: [patient.id] });
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                  >
                    <Printer className="size-3.5" aria-hidden="true" />
                    <span>Print ID Card</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      openPrintCenter({ docType: "registration-slip", patientIds: [patient.id] });
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                  >
                    <ReceiptText className="size-3.5" aria-hidden="true" />
                    <span>Print Registration Slip</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      openPrintCenter({ docType: "registration-form", patientIds: [patient.id] });
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                  >
                    <FileText className="size-3.5" aria-hidden="true" />
                    <span>Print Registration Form</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      openPrintCenter({ docType: "case-paper", patientIds: [patient.id] });
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                  >
                    <Stethoscope className="size-3.5" aria-hidden="true" />
                    <span>Print Case Paper</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      openPrintCenter({ docType: "patient-summary", patientIds: [patient.id] });
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                  >
                    <FileText className="size-3.5" aria-hidden="true" />
                    <span>Print Patient Summary</span>
                  </button>
                  <div className="my-1 border-t border-[#eef1f3]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setArchiveConfirmOpen(true);
                    }}
                    className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium ${
                      isArchived
                        ? "text-[#046c4b] hover:bg-[#edf6f2]"
                        : "text-[#b42318] hover:bg-[#fef2f2]"
                    }`}
                  >
                    {isArchived ? (
                      <>
                        <ArchiveRestore className="size-3.5" aria-hidden="true" />
                        <span>Restore Patient</span>
                      </>
                    ) : (
                      <>
                        <Archive className="size-3.5" aria-hidden="true" />
                        <span>Archive Patient</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 2. Four Summary Metrics */}
      <section aria-label="Patient summary metrics">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <p className="text-[12px] font-medium text-[#647175]">Total Visits</p>
            <p className="mt-1.5 text-[24px] font-semibold leading-none tracking-[-0.025em] text-[#162123] tabular-nums">
              {patient.computedVisits}
            </p>
            <p className="mt-1.5 text-[11.5px] text-[#7a878a]">
              {data.appointments.length} appointment record
              {data.appointments.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <p className="text-[12px] font-medium text-[#647175]">
              Total Amount Paid
            </p>
            <p className="mt-1.5 text-[24px] font-semibold leading-none tracking-[-0.025em] text-[#046c4b] tabular-nums">
              {formatINR(patient.totalPaid)}
            </p>
            <p className="mt-1.5 text-[11.5px] text-[#7a878a]">
              Across {data.payments.filter((p) => p.status === "Success").length}{" "}
              payment{data.payments.filter((p) => p.status === "Success").length === 1 ? "" : "s"}
            </p>
          </div>

          <div
            className={`rounded-[14px] border p-4 ${
              patient.outstandingBalance > 0
                ? "border-[#f5c2c0] bg-[#fef7f6]"
                : "border-[#e5e9ec] bg-white"
            }`}
          >
            <p className="text-[12px] font-medium text-[#647175]">
              Outstanding Balance
            </p>
            <p
              className={`mt-1.5 text-[24px] font-semibold leading-none tracking-[-0.025em] tabular-nums ${
                patient.outstandingBalance > 0
                  ? "text-[#b42318]"
                  : "text-[#046c4b]"
              }`}
            >
              {formatINR(patient.outstandingBalance)}
            </p>
            <p className="mt-1.5 text-[11.5px] text-[#7a878a]">
              {patient.paymentStatus}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("followups")}
            className="cursor-pointer rounded-[14px] border border-[#e5e9ec] bg-white p-4 text-left transition-colors hover:border-[#b9d4c9]"
          >
            <p className="text-[12px] font-medium text-[#647175]">Next Follow-up</p>
            <p className="mt-1.5 text-[19px] font-semibold leading-tight tracking-[-0.02em] text-[#162123] tabular-nums">
              {data.nextFollowUp
                ? formatDate(data.nextFollowUp.dueDate)
                : "None scheduled"}
            </p>
            <p className="mt-1 truncate text-[11.5px] text-[#7a878a]">
              {data.nextFollowUp
                ? `${data.nextFollowUp.status} · ${data.nextFollowUp.purpose}`
                : "Click to schedule review"}
            </p>
          </button>
        </div>
      </section>

      {/* 3. Sticky Horizontal-Scroll Profile Tabs */}
      <div className="sticky top-[68px] z-20 -mx-4 border-y border-[#e5e9ec] bg-[#f6f8fa]/95 px-4 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div
          role="tablist"
          aria-label="Patient profile sections"
          className="flex gap-1 overflow-x-auto py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TAB_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const count = tabCounts[item.id];
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#edf6f2] text-[#046c4b] ring-1 ring-[#cde3d9]"
                    : "text-[#526063] hover:bg-white hover:text-[#162123]"
                }`}
              >
                <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>{item.label}</span>
                {typeof count === "number" && count > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-[10.5px] font-semibold leading-4 tabular-nums ${
                      active
                        ? "bg-[#046c4b] text-white"
                        : "bg-[#e5eaec] text-[#475458]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Body */}
      <div role="tabpanel">
        {activeTab === "overview" && (
          <OverviewTab
            patient={patient}
            familyMembers={data.familyMembers}
            latestCase={data.casePapers[0] ?? null}
            latestVital={data.vitals[0] ?? null}
            upcomingAppointment={data.upcomingAppointments[0] ?? null}
            recentActivity={data.recentActivity}
            onSwitchTab={setActiveTab}
          />
        )}

        {activeTab === "timeline" && (
          <TimelineTab
            patient={patient}
            events={data.timelineEvents}
            onSwitchTab={setActiveTab}
            onOpenDocument={handleOpenTimelineDocument}
          />
        )}

        {activeTab === "cases" && (
          <CaseHistoryTab
            patient={patient}
            casePapers={data.casePapers}
            doctorName={state.doctor.name}
            followUpsByCaseId={data.followUpsByCaseId}
            isArchived={isArchived}
          />
        )}

        {activeTab === "prescriptions" && (
          <PrescriptionsTab
            patient={patient}
            prescriptions={data.prescriptions}
            doctorName={state.doctor.name}
            isArchived={isArchived}
          />
        )}

        {activeTab === "appointments" && (
          <AppointmentsTab
            patient={patient}
            appointments={data.appointments}
            isArchived={isArchived}
            onBook={() => openBookAppointment({ initialPatientId: patient.id })}
            onReschedule={(id) => openRescheduleAppointment(id)}
            onCancel={(id) => {
              actions.updateAppointment(id, { status: "Cancelled" });
              notify(`Cancelled appointment ${id}`);
            }}
          />
        )}

        {activeTab === "vitals" && (
          <VitalsTab
            patient={patient}
            vitals={data.vitals}
            recordedBy={state.doctor.name}
            isArchived={isArchived}
            onAddVital={(input) => {
              actions.createVital(input);
              notify("Saved new vitals measurement");
            }}
            onDeleteVital={(id) => {
              actions.deleteVital(id);
              notify("Removed vital measurement", "info");
            }}
          />
        )}

        {activeTab === "labs" && (
          <DocumentsTab
            patient={patient}
            documents={data.documents}
            variant="labs"
            isArchived={isArchived}
            uploadedBy={state.doctor.name}
            initialOpenDocId={jumpDocId}
            onClearInitialDoc={() => setJumpDocId(null)}
            onUpdateDocument={(id, patch) => actions.updateDocument(id, patch)}
            onDeleteDocument={handleDeleteDocument}
            onNotify={notify}
          />
        )}

        {activeTab === "billing" && (
          <BillingTab
            patient={patient}
            invoices={data.invoices}
            payments={data.payments}
            isArchived={isArchived}
            onGenerateBill={() => openQuickBilling({ initialPatientId: patient.id })}
            onRecordPayment={(input) => {
              const pay = actions.createPayment(input);
              notify(`Recorded payment ${pay.id} (${formatINR(pay.amount)})`);
            }}
          />
        )}

        {activeTab === "followups" && (
          <FollowUpsTab
            patient={patient}
            followUps={data.followUps}
            casePapers={data.casePapers}
            isArchived={isArchived}
            onCreateFollowUp={(input) => {
              const fu = actions.createFollowUp(input);
              notify(`Scheduled follow-up ${fu.id}`);
            }}
            onUpdateFollowUp={(id, patch) => {
              actions.updateFollowUp(id, patch);
              notify(
                patch.status === "Completed"
                  ? "Marked follow-up completed"
                  : patch.status === "Cancelled"
                    ? "Cancelled follow-up"
                    : "Updated follow-up schedule",
              );
            }}
          />
        )}

        {activeTab === "documents" && (
          <DocumentsTab
            patient={patient}
            documents={data.documents}
            variant="all"
            isArchived={isArchived}
            uploadedBy={state.doctor.name}
            initialOpenDocId={jumpDocId}
            onClearInitialDoc={() => setJumpDocId(null)}
            onUpdateDocument={(id, patch) => actions.updateDocument(id, patch)}
            onDeleteDocument={handleDeleteDocument}
            onNotify={notify}
          />
        )}

        {activeTab === "notes" && (
          <NotesTab
            patient={patient}
            notes={data.notes}
            authorName={state.doctor.name}
            isArchived={isArchived}
            onAddNote={(input) => {
              actions.createPatientNote(input);
              notify("Saved internal doctor note");
            }}
            onUpdateNote={(id, patch) => {
              actions.updatePatientNote(id, patch);
              notify("Updated note");
            }}
            onDeleteNote={(id) => {
              actions.deletePatientNote(id);
              notify("Deleted note", "info");
            }}
          />
        )}
      </div>

      {/* Print & Confirm Modals */}
      {printCardOpen && (
        <PatientCardPrintModal
          patients={[patient]}
          mode="card"
          onClose={() => setPrintCardOpen(false)}
        />
      )}

      {printSummaryOpen && (
        <PatientSummaryPrintModal
          patient={patient}
          casePapers={data.casePapers}
          prescriptions={data.prescriptions}
          upcomingAppointments={data.upcomingAppointments}
          latestVital={data.vitals[0] ?? null}
          totalVisits={patient.computedVisits}
          totalPaid={patient.totalPaid}
          outstandingBalance={patient.outstandingBalance}
          onClose={() => setPrintSummaryOpen(false)}
        />
      )}

      <ConfirmDialog
        open={archiveConfirmOpen}
        tone={isArchived ? "primary" : "danger"}
        title={isArchived ? "Restore patient record?" : "Archive patient record?"}
        description={
          isArchived
            ? `Restore ${patient.name} (${patient.id}) back to Active status so new clinical records can be added?`
            : `Soft-archive ${patient.name} (${patient.id})? All historical visits, cases, prescriptions, and billing stay intact and can be restored anytime.`
        }
        confirmLabel={isArchived ? "Restore Patient" : "Archive Patient"}
        cancelLabel="Cancel"
        onCancel={() => setArchiveConfirmOpen(false)}
        onConfirm={handleToggleArchive}
      />
    </div>
  );
}
