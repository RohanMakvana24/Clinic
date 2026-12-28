"use client";

import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Download,
  IndianRupee,
  ListOrdered,
  Plus,
  Printer,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { AppointmentOverviewChart } from "@/components/admin/analytics/AppointmentOverviewChart";
import { PatientGrowthChart } from "@/components/admin/analytics/PatientGrowthChart";
import { PaymentBreakdownPanel } from "@/components/admin/analytics/PaymentBreakdownPanel";
import { RevenueOverviewChart } from "@/components/admin/analytics/RevenueOverviewChart";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { AppointmentsPanel } from "@/components/admin/dashboard/AppointmentsPanel";
import { DashboardDateFilter } from "@/components/admin/dashboard/DashboardDateFilter";
import { DashboardMetricCard } from "@/components/admin/dashboard/DashboardMetricCard";
import { DashboardSummaryPrint } from "@/components/admin/dashboard/DashboardSummaryPrint";
import { LiveQueuePanel } from "@/components/admin/dashboard/LiveQueuePanel";
import { LowerDashboardPanels } from "@/components/admin/dashboard/LowerDashboardPanels";
import {
  MetricDetailDrawer,
  type MetricDetailKey,
} from "@/components/admin/dashboard/MetricDetailDrawer";
import { QuickActionsStrip } from "@/components/admin/dashboard/QuickActionsStrip";
import { Skeleton } from "@/components/admin/ui";
import {
  exportRowsToCSV,
  type PatientGrowthPeriod,
  type RevenuePeriod,
} from "@/lib/admin-analytics";
import {
  computeDashboardMetrics,
  getISTFormattedDate,
  getISTGreeting,
  type DateRangeKey,
} from "@/lib/admin-dashboard-metrics";
import { addDaysISO, formatINR, toISODate } from "@/lib/admin-format";
import type { Appointment, AppointmentStatus } from "@/lib/admin-types";

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-56 rounded-lg" />
          <Skeleton className="h-9 w-36 rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4"
          >
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.86fr)_minmax(310px,1fr)]">
        <Skeleton className="h-[360px] rounded-[14px]" />
        <Skeleton className="h-[360px] rounded-[14px]" />
      </div>
    </div>
  );
}

export function AdminDashboardClient() {
  const { state, ready, actions } = useClinicStore();
  const {
    openBookAppointment,
    openRescheduleAppointment,
    openPatientDetails,
    openQuickBilling,
    notify,
  } = useAdminActions();

  const [range, setRange] = useState<DateRangeKey>("today");
  const [customStart, setCustomStart] = useState(() => addDaysISO(new Date(), -13));
  const [customEnd, setCustomEnd] = useState(() => toISODate(new Date()));
  const [metricDrawer, setMetricDrawer] = useState<MetricDetailKey | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const metrics = useMemo(() => {
    if (!state) return null;
    return computeDashboardMetrics(state, range, { customStart, customEnd });
  }, [state, range, customStart, customEnd]);

  const greeting = ready ? getISTGreeting() : "Welcome, Dr. Vijay";
  const currentDate = ready ? getISTFormattedDate() : "";

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    actions.refreshClinicStore();
    window.setTimeout(() => setRefreshing(false), 380);
    notify("Dashboard synced with latest clinic records");
  }, [actions, notify]);

  const handleExportSummaryCSV = useCallback(() => {
    if (!metrics) return;
    exportRowsToCSV(
      `aastha-dashboard-summary-${metrics.resolved.startISO}-to-${metrics.resolved.endISO}.csv`,
      ["Metric", "Value", "Period"],
      [
        ["Appointments", metrics.appointments.value, metrics.resolved.label],
        ["Completed Consultations", metrics.completedConsultations.value, metrics.resolved.label],
        ["Collection (INR)", metrics.collection.value, metrics.resolved.label],
        ["Successful Payments", metrics.collection.count, metrics.resolved.label],
        ["New Patients", metrics.newPatients.value, metrics.resolved.label],
        ["Total Patients", metrics.totalPatients.value, "All Time"],
        ["Live Waiting Queue", metrics.waitingPatients.value, "Live"],
        ["Pending Receivables (INR)", metrics.pendingPayments.amount, "Current"],
        ["Follow-ups Due Today", metrics.followUpsToday.dueToday, "Live"],
        ["Overdue Follow-ups", metrics.followUpsToday.overdue, "Live"],
      ],
    );
    notify(`Exported dashboard summary (${metrics.resolved.label}) CSV`);
  }, [metrics, notify]);

  const handlePrintSummary = useCallback(() => {
    window.print();
  }, []);

  const handleCallNext = useCallback(() => {
    if (!state) return;
    const current = state.queueTokens.find((t) => t.status === "In Consultation");
    const nextWaiting = [...state.queueTokens]
      .filter((t) => t.status === "Waiting")
      .sort((a, b) => a.tokenNumber - b.tokenNumber)[0];

    if (!nextWaiting) {
      notify("No waiting patients left in the queue.", "info");
      return;
    }

    if (current) {
      actions.updateQueueToken(current.id, { status: "Completed" });
      if (current.appointmentId) {
        actions.updateAppointment(current.appointmentId, { status: "Completed" });
      }
    }

    actions.updateQueueToken(nextWaiting.id, { status: "In Consultation" });
    if (nextWaiting.appointmentId) {
      actions.updateAppointment(nextWaiting.appointmentId, {
        status: "In Consultation",
      });
    }

    notify(
      `Now calling Token #${String(nextWaiting.tokenNumber).padStart(2, "0")} — ${nextWaiting.patientName}`,
    );
  }, [state, actions, notify]);

  const handleGenerateToken = useCallback(
    (appointment: Appointment) => {
      if (!state) return;
      const existing = state.queueTokens.find(
        (t) =>
          (t.appointmentId === appointment.id ||
            t.patientId === appointment.patientId) &&
          (t.status === "Waiting" || t.status === "In Consultation"),
      );
      if (existing) {
        notify(
          `${appointment.patientName} already has active Token #${String(existing.tokenNumber).padStart(2, "0")}`,
          "info",
        );
        return;
      }

      const now = new Date();
      const created = actions.createQueueToken({
        patientId: appointment.patientId,
        patientName: appointment.patientName,
        appointmentId: appointment.id,
        checkedInAt: `${String(now.getHours()).padStart(2, "0")}:${String(
          now.getMinutes(),
        ).padStart(2, "0")}`,
        session: now.getHours() < 15 ? "Morning" : "Evening",
        priority: appointment.type === "Follow-up" ? "Follow-up" : "Normal",
        status: "Waiting",
      });
      if (appointment.status === "Scheduled" || appointment.status === "Confirmed") {
        actions.updateAppointment(appointment.id, { status: "Checked In" });
      }
      notify(
        `Assigned Token #${String(created.tokenNumber).padStart(2, "0")} to ${appointment.patientName}`,
      );
    },
    [state, actions, notify],
  );

  const handleUpdateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus, patientName: string) => {
      actions.updateAppointment(id, { status });
      const appt = state?.appointments.find((a) => a.id === id);
      const matchingToken = state?.queueTokens.find((q) => q.appointmentId === id);

      if (matchingToken) {
        if (status === "Completed") {
          actions.updateQueueToken(matchingToken.id, { status: "Completed" });
        } else if (status === "In Consultation") {
          actions.updateQueueToken(matchingToken.id, { status: "In Consultation" });
        } else if (status === "Cancelled" || status === "No Show") {
          actions.updateQueueToken(matchingToken.id, { status: "Skipped" });
        }
      } else if (status === "In Consultation" && appt) {
        const now = new Date();
        actions.createQueueToken({
          patientId: appt.patientId,
          patientName: appt.patientName,
          appointmentId: appt.id,
          checkedInAt: `${String(now.getHours()).padStart(2, "0")}:${String(
            now.getMinutes(),
          ).padStart(2, "0")}`,
          session: now.getHours() < 15 ? "Morning" : "Evening",
          priority: "Normal",
          status: "In Consultation",
        });
      }

      if (status === "Completed" && appt) {
        const patient = state?.patients.find((p) => p.id === appt.patientId);
        if (patient) {
          actions.updatePatient(patient.id, {
            lastVisit: toISODate(new Date()),
            totalVisits: patient.totalVisits + 1,
          });
        }
      }

      notify(`${patientName} marked as ${status}`);
    },
    [actions, state, notify],
  );

  const handleCompleteFollowUp = useCallback(
    (id: string, patientName: string) => {
      actions.updateFollowUp(id, { status: "Completed" });
      notify(`Follow-up completed for ${patientName}`);
    },
    [actions, notify],
  );

  const handleRescheduleFollowUp = useCallback(
    (id: string, newDate: string, patientName: string) => {
      const todayISO = toISODate(new Date());
      const nextStatus =
        newDate === todayISO ? "Due Today" : newDate > todayISO ? "Upcoming" : "Overdue";
      actions.updateFollowUp(id, { dueDate: newDate, status: nextStatus });
      notify(`Rescheduled ${patientName}'s follow-up to ${newDate}`);
    },
    [actions, notify],
  );

  const bounds = useMemo(
    () =>
      metrics
        ? { startISO: metrics.resolved.startISO, endISO: metrics.resolved.endISO }
        : undefined,
    [metrics],
  );

  if (!ready || !state || !metrics) {
    return <DashboardSkeleton />;
  }

  const revenueDefaultPeriod: RevenuePeriod =
    range === "today" || range === "yesterday"
      ? "daily"
      : range === "7d"
        ? "weekly"
        : "monthly";
  const growthDefaultPeriod: PatientGrowthPeriod =
    range === "7d"
      ? "7d"
      : range === "this_month" || range === "last_month"
        ? "30d"
        : "6m";

  return (
    <div className="space-y-6">
      {/* 1. Dashboard Header (hidden when printing summary) */}
      <header className="admin-print-hidden flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {currentDate && (
              <p className="text-[12.5px] font-medium text-[#647175]">
                {currentDate}
              </p>
            )}
            <h1 className="mt-1 text-[24px] font-semibold leading-[1.18] tracking-[-0.028em] text-[#162123] sm:text-[26px]">
              {greeting}
            </h1>
            <p className="mt-1 text-[14px] text-[#5c696d]">
              Here&apos;s what&apos;s happening at your clinic today.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              title="Refresh dashboard data"
              aria-label="Refresh dashboard data"
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-[#dfe5e3] bg-white text-[#475458] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b]"
            >
              <RefreshCw
                className={`size-4 ${refreshing ? "animate-spin" : ""}`}
                strokeWidth={1.9}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={handleExportSummaryCSV}
              title="Export filtered dashboard summary CSV"
              aria-label="Export dashboard summary as CSV"
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#dfe5e3] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b]"
            >
              <Download className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrintSummary}
              title="Print dashboard summary"
              aria-label="Print dashboard summary"
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-[#dfe5e3] bg-white text-[#475458] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b]"
            >
              <Printer className="size-4" strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openBookAppointment()}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#046c4b] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#035a3e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#046c4b] whitespace-nowrap"
            >
              <Plus className="size-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              <span>New Appointment</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <DashboardDateFilter
            range={range}
            customStart={customStart}
            customEnd={customEnd}
            onChangeRange={setRange}
            onApplyCustom={(startISO, endISO) => {
              setCustomStart(startISO);
              setCustomEnd(endISO);
              setRange("custom");
            }}
          />
          {range !== "today" && (
            <p className="text-[12px] text-[#647175]">
              Live queue &amp; today&apos;s follow-ups stay real-time.
            </p>
          )}
        </div>
      </header>

      {/* 2. 8 Clickable Data-Driven Metric Cards */}
      <section aria-label="Clinic summary metrics" className="admin-print-hidden">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <DashboardMetricCard
            label={
              range === "today"
                ? "Today's Appointments"
                : `${metrics.rangeLabel} Appointments`
            }
            value={metrics.appointments.value}
            icon={CalendarCheck}
            accent="emerald"
            onClick={() => setMetricDrawer("appointments")}
            meta="Active scheduled visits"
            delta={metrics.appointments.delta}
            sparkline={metrics.appointments.sparkline}
          />

          <DashboardMetricCard
            label="Waiting Patients"
            value={metrics.waitingPatients.value}
            icon={ListOrdered}
            accent="amber"
            onClick={() => setMetricDrawer("waiting")}
            meta={
              metrics.waitingPatients.inConsultation > 0
                ? `${metrics.waitingPatients.inConsultation} in consultation now`
                : "No active consultation"
            }
          />

          <DashboardMetricCard
            label="Completed Consultations"
            value={metrics.completedConsultations.value}
            icon={CheckCircle2}
            accent="teal"
            onClick={() => setMetricDrawer("completed")}
            meta="Consultations finished"
            delta={metrics.completedConsultations.delta}
            sparkline={metrics.completedConsultations.sparkline}
          />

          <DashboardMetricCard
            label={
              range === "today"
                ? "Today's Collection"
                : `${metrics.rangeLabel} Collection`
            }
            value={formatINR(metrics.collection.value)}
            icon={IndianRupee}
            accent="emerald"
            onClick={() => setMetricDrawer("collection")}
            meta={`${metrics.collection.count} payment${metrics.collection.count === 1 ? "" : "s"}`}
            delta={metrics.collection.delta}
            sparkline={metrics.collection.sparkline}
          />

          <DashboardMetricCard
            label="Total Patients"
            value={metrics.totalPatients.value}
            icon={Users}
            accent="blue"
            onClick={() => setMetricDrawer("total-patients")}
            meta={`${metrics.totalPatients.active} active records`}
          />

          <DashboardMetricCard
            label={range === "today" ? "New Patients" : `New Patients (${metrics.rangeLabel})`}
            value={metrics.newPatients.value}
            icon={UserPlus}
            accent="blue"
            onClick={() => setMetricDrawer("new-patients")}
            meta="Newly registered"
            delta={metrics.newPatients.delta}
            sparkline={metrics.newPatients.sparkline}
          />

          <DashboardMetricCard
            label="Pending Payments"
            value={formatINR(metrics.pendingPayments.amount)}
            icon={CreditCard}
            accent="rose"
            onClick={() => setMetricDrawer("pending-payments")}
            meta={`${metrics.pendingPayments.invoiceCount} unpaid invoice${metrics.pendingPayments.invoiceCount === 1 ? "" : "s"}`}
          />

          <DashboardMetricCard
            label="Follow-ups Today"
            value={metrics.followUpsToday.dueToday}
            icon={CalendarClock}
            accent="amber"
            onClick={() => setMetricDrawer("follow-ups")}
            meta={
              metrics.followUpsToday.overdue > 0
                ? `${metrics.followUpsToday.overdue} overdue for review`
                : "No overdue reviews"
            }
          />
        </div>
      </section>

      {/* 3 & 4. Appointments (65%) + Live Queue (35%) */}
      <div className="admin-print-hidden grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.86fr)_minmax(310px,1fr)]">
        <AppointmentsPanel
          appointments={state.appointments}
          patients={state.patients}
          queueTokens={state.queueTokens}
          resolved={metrics.resolved}
          onUpdateStatus={handleUpdateAppointmentStatus}
          onGenerateToken={handleGenerateToken}
          onReschedule={openRescheduleAppointment}
          onOpenPatient={openPatientDetails}
          onGenerateBill={(appt) =>
            openQuickBilling({
              initialPatientId: appt.patientId,
              initialAppointmentId: appt.id,
              initialFee: appt.fee,
            })
          }
        />
        <LiveQueuePanel
          tokens={state.queueTokens}
          onCallNext={handleCallNext}
          onOpenPatient={openPatientDetails}
        />
      </div>

      {/* Phase 2B: Patient Growth (65%) + Payment Breakdown (35%) */}
      <div className="admin-print-hidden grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.86fr)_minmax(310px,1fr)]">
        <PatientGrowthChart
          key={`growth-${range}`}
          state={state}
          defaultPeriod={growthDefaultPeriod}
          onExported={notify}
        />
        <PaymentBreakdownPanel
          state={state}
          daysWindow={metrics.resolved.days}
          bounds={bounds}
          rangeLabel={metrics.resolved.label}
          onExported={notify}
        />
      </div>

      {/* 5. Quick Actions */}
      <div className="admin-print-hidden">
        <QuickActionsStrip />
      </div>

      {/* Phase 2B: Revenue Overview (65%) + Appointment Overview (35%) */}
      <div className="admin-print-hidden grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.86fr)_minmax(310px,1fr)]">
        <RevenueOverviewChart
          key={`rev-${range}`}
          state={state}
          defaultPeriod={revenueDefaultPeriod}
          onExported={notify}
        />
        <AppointmentOverviewChart
          state={state}
          daysWindow={metrics.resolved.days}
          bounds={bounds}
          rangeLabel={metrics.resolved.label}
          onExported={notify}
        />
      </div>

      {/* 6. Lower Dashboard: Today's Follow-ups + Recent Activity */}
      <div className="admin-print-hidden">
        <LowerDashboardPanels
          followUps={state.followUps}
          activityLogs={state.activityLogs}
          onCompleteFollowUp={handleCompleteFollowUp}
          onRescheduleFollowUp={handleRescheduleFollowUp}
          onOpenPatient={openPatientDetails}
        />
      </div>

      {/* Print-only summary */}
      <DashboardSummaryPrint
        metrics={metrics}
        generatedAtLabel={currentDate || toISODate(new Date())}
      />

      {/* Metric card filtered detail drawer */}
      {metricDrawer && (
        <MetricDetailDrawer
          metricKey={metricDrawer}
          state={state}
          resolved={metrics.resolved}
          onClose={() => setMetricDrawer(null)}
          onOpenPatient={openPatientDetails}
          onGenerateBill={(patientId) =>
            openQuickBilling({ initialPatientId: patientId })
          }
        />
      )}
    </div>
  );
}
