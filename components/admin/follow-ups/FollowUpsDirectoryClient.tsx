"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  List,
  PhoneCall,
  Printer,
  Search,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  StatCard,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import { ScheduleFollowUpDrawer } from "./ScheduleFollowUpDrawer";
import {
  buildFollowUpsCsv,
  computeFollowUpMetrics,
  getDaysOverdue,
  getFollowUpTimeBadge,
  getFollowUpWorkflowStatus,
} from "@/lib/admin-rx";
import type { FollowUpPrintDocType } from "@/lib/admin-rx-types";
import { addDaysISO, formatDate } from "@/lib/admin-format";
import { getKolkataDateISO } from "@/lib/admin-queue";
import type { FollowUp } from "@/lib/admin-types";

type QuickTab =
  | "all"
  | "today"
  | "tomorrow"
  | "upcoming"
  | "overdue"
  | "completed"
  | "missed"
  | "cancelled";

type ViewMode = "list" | "calendar" | "overdue";

export function FollowUpsDirectoryClient() {
  const { state, ready, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [todayISO, setTodayISO] = useState("");
  const [tab, setTab] = useState<QuickTab>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [search, setSearch] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);

  // Calendar state
  const [calMonth, setCalMonth] = useState(""); // YYYY-MM

  // Manual Contact Attempt Modal
  const [contactTarget, setContactTarget] = useState<FollowUp | null>(null);
  const [contactMethod, setContactMethod] = useState<"Phone" | "In Person" | "Note">("Phone");
  const [contactOutcome, setContactOutcome] = useState("");
  const [contactNotes, setContactNotes] = useState("");

  // Print Modal
  const [printOpen, setPrintOpen] = useState(false);
  const [printDocType, setPrintDocType] = useState<FollowUpPrintDocType>("daily-register");
  const [printSlipTarget, setPrintSlipTarget] = useState<FollowUp | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const iso = getKolkataDateISO(Date.now());
      setTodayISO(iso);
      setCalMonth(iso.slice(0, 7));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const metrics = useMemo(
    () => computeFollowUpMetrics(state?.followUps ?? [], todayISO),
    [state, todayISO],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (state?.followUps ?? [])
      .filter((fu) => {
        const wf = getFollowUpWorkflowStatus(fu);
        const badge = getFollowUpTimeBadge(fu, todayISO);
        if (tab === "today" && badge !== "Due Today") return false;
        if (tab === "tomorrow" && badge !== "Tomorrow") return false;
        if (tab === "upcoming" && badge !== "Upcoming" && badge !== "Tomorrow") return false;
        if (tab === "overdue" && badge !== "Overdue") return false;
        if (tab === "completed" && wf !== "Completed") return false;
        if (tab === "missed" && wf !== "Missed") return false;
        if (tab === "cancelled" && wf !== "Cancelled") return false;

        if (q) {
          const hit =
            fu.id.toLowerCase().includes(q) ||
            fu.patientName.toLowerCase().includes(q) ||
            fu.patientId.toLowerCase().includes(q) ||
            fu.caseId.toLowerCase().includes(q) ||
            fu.purpose.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [state, todayISO, tab, search]);

  const overdueAndMissed = useMemo(() => {
    return (state?.followUps ?? [])
      .filter((fu) => {
        const wf = getFollowUpWorkflowStatus(fu);
        const badge = getFollowUpTimeBadge(fu, todayISO);
        return wf === "Missed" || badge === "Overdue";
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [state, todayISO]);

  // Calendar month cells
  const calendarDays = useMemo(() => {
    if (!calMonth) return [];
    const [yStr, mStr] = calMonth.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    const first = new Date(y, m - 1, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: Array<{ dateISO: string | null; day: number | null; items: FollowUp[] }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateISO: null, day: null, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calMonth}-${String(d).padStart(2, "0")}`;
      cells.push({
        dateISO: iso,
        day: d,
        items: (state?.followUps ?? []).filter((f) => f.dueDate === iso),
      });
    }
    return cells;
  }, [calMonth, state]);

  // Recharts summary dataset
  const chartData = useMemo(
    () => [
      { label: "Due Today", count: metrics.dueToday },
      { label: "Upcoming", count: metrics.upcoming },
      { label: "Overdue", count: metrics.overdue },
      { label: "Completed", count: metrics.completed },
      { label: "Missed", count: metrics.missed },
      { label: "Cancelled", count: metrics.cancelled },
    ],
    [metrics],
  );

  function shiftMonth(delta: number) {
    if (!calMonth) return;
    const [y, m] = calMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setCalMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  function handleExportCsv() {
    const csv = buildFollowUpsCsv(filtered, todayISO);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aastha-follow-ups-${todayISO || "export"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify("Exported follow-ups CSV (private internal remarks excluded).");
  }

  function saveContactAttempt() {
    if (!contactTarget || !contactOutcome.trim()) {
      notify("Enter contact outcome.", "error");
      return;
    }
    actions.addFollowUpContactAttempt(contactTarget.id, {
      method: contactMethod,
      outcome: contactOutcome.trim(),
      notes: contactNotes.trim() || undefined,
    });
    setContactTarget(null);
    setContactOutcome("");
    setContactNotes("");
    notify("Manual contact attempt recorded.");
  }

  const printableList = useMemo(() => {
    if (printDocType === "slip" && printSlipTarget) return [printSlipTarget];
    if (printDocType === "daily-register") {
      return (state?.followUps ?? []).filter((f) => f.dueDate === todayISO);
    }
    if (printDocType === "missed-report") {
      return overdueAndMissed;
    }
    const end = todayISO ? addDaysISO(new Date(`${todayISO}T12:00:00`), 14) : "";
    return (state?.followUps ?? []).filter((f) => {
      const wf = getFollowUpWorkflowStatus(f);
      return wf !== "Completed" && wf !== "Cancelled" && f.dueDate >= todayISO && (!end || f.dueDate <= end);
    });
  }, [printDocType, printSlipTarget, state, todayISO, overdueAndMissed]);

  return (
    <div className="space-y-5">
      <PageHeader
        icon={CalendarClock}
        title="Follow-up Management"
        description="Track scheduled reminders, confirmed appointments, overdue visits, manual outreach logs, and follow-up slips."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setPrintSlipTarget(null);
                setPrintDocType("daily-register");
                setPrintOpen(true);
              }}
            >
              <Printer className="h-3.5 w-3.5" />
              Print Register
            </Button>
            <Button onClick={() => setScheduleOpen(true)}>
              <CalendarPlus className="h-3.5 w-3.5" />
              Schedule Follow-up
            </Button>
          </div>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <button type="button" onClick={() => { setViewMode("list"); setTab("today"); }} className="text-left">
          <StatCard label="Due Today" value={metrics.dueToday} icon={CalendarClock} />
        </button>
        <button type="button" onClick={() => { setViewMode("list"); setTab("upcoming"); }} className="text-left">
          <StatCard label="Upcoming" value={metrics.upcoming} icon={Clock} />
        </button>
        <button type="button" onClick={() => setViewMode("overdue")} className="text-left">
          <StatCard label="Overdue" value={metrics.overdue} icon={AlertTriangle} />
        </button>
        <button type="button" onClick={() => { setViewMode("list"); setTab("completed"); }} className="text-left">
          <StatCard label="Completed" value={metrics.completed} icon={CheckCircle2} />
        </button>
        <button type="button" onClick={() => { setViewMode("list"); setTab("missed"); }} className="text-left">
          <StatCard label="Missed" value={metrics.missed} icon={XCircle} />
        </button>
        <StatCard
          label="Completion Rate"
          value={`${metrics.completionRate}%`}
          icon={CheckCircle2}
        />
      </div>

      {/* View Toggle + Filter Bar */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-[10px] bg-[#f2f6f7] p-1">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-semibold ${
                  viewMode === "list"
                    ? "bg-white text-[#0c4f49] shadow-sm"
                    : "text-[#586a73]"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-semibold ${
                  viewMode === "calendar"
                    ? "bg-white text-[#0c4f49] shadow-sm"
                    : "text-[#586a73]"
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setViewMode("overdue")}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-semibold ${
                  viewMode === "overdue"
                    ? "bg-white text-red-700 shadow-sm"
                    : "text-[#586a73]"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Overdue & Missed ({overdueAndMissed.length})
              </button>
            </div>
          </div>

          <div className="relative w-64 max-w-full">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[#8a979e]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient, ID, purpose..."
              className="pl-8"
            />
          </div>
        </div>

        {viewMode === "list" && (
          <div className="mt-3 flex flex-wrap gap-1 border-t border-[#eef2f4] pt-3">
            {(
              [
                ["all", "All"],
                ["today", "Due Today"],
                ["tomorrow", "Tomorrow"],
                ["upcoming", "Upcoming"],
                ["overdue", "Overdue"],
                ["completed", "Completed"],
                ["missed", "Missed"],
                ["cancelled", "Cancelled"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-md px-2.5 py-1 text-[12px] font-semibold ${
                  tab === key
                    ? "bg-[#e7f4f2] text-[#0c4f49]"
                    : "text-[#586a73] hover:bg-[#f2f6f7]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* LIST VIEW */}
      {viewMode === "list" && (
        <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
          {!ready ? (
            <div className="p-8 text-center text-[13px] text-[#64747d]">
              Loading follow-ups...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={CalendarClock}
                title="No matching follow-ups"
                description="Try switching tabs or schedule a new follow-up reminder."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-[13px]">
                <thead className="border-b border-[#e5e9ec] bg-[#f8fafb] text-[11px] font-bold uppercase tracking-wider text-[#64747d]">
                  <tr>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Purpose / Linked</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Workflow Status</th>
                    <th className="px-4 py-3">Timing Flag</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((fu) => {
                    const wf = getFollowUpWorkflowStatus(fu);
                    const badge = getFollowUpTimeBadge(fu, todayISO);
                    return (
                      <tr
                        key={fu.id}
                        className="border-b border-[#eef2f4] last:border-b-0 hover:bg-[#fafcfd]"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#111e24]">
                            {formatDate(fu.dueDate)}
                          </div>
                          {fu.preferredTime && (
                            <div className="text-[11px] text-[#64747d]">
                              {fu.preferredTime}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/patients/${fu.patientId}`}
                            className="font-semibold text-[#111e24] hover:text-[#0f766e]"
                          >
                            {fu.patientName}
                          </Link>
                          <div className="text-[11px] text-[#64747d]">{fu.patientId}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#111e24]">{fu.purpose}</div>
                          <div className="flex flex-wrap gap-2 text-[11px] text-[#64747d]">
                            {fu.caseId !== "GENERAL" && (
                              <Link
                                href={`/admin/cases/${fu.caseId}`}
                                className="hover:text-[#0f766e] hover:underline"
                              >
                                {fu.caseId}
                              </Link>
                            )}
                            {fu.prescriptionId && (
                              <Link
                                href={`/admin/prescriptions/${fu.prescriptionId}`}
                                className="hover:text-[#0f766e] hover:underline"
                              >
                                {fu.prescriptionId}
                              </Link>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {fu.appointmentId ? (
                            <span className="rounded bg-[#e7f4f2] px-2 py-0.5 text-[11px] font-semibold text-[#0c4f49]">
                              Appointment
                            </span>
                          ) : (
                            <span className="rounded bg-[#f0f4f5] px-2 py-0.5 text-[11px] font-medium text-[#475861]">
                              Reminder Only
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={wf} showDot />
                        </td>
                        <td className="px-4 py-3">
                          {badge ? <StatusBadge status={badge} /> : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/admin/follow-ups/${fu.id}`}
                              title="View Details"
                              className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            <button
                              type="button"
                              title="Log Manual Contact"
                              onClick={() => setContactTarget(fu)}
                              className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                            >
                              <PhoneCall className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="Print Slip"
                              onClick={() => {
                                setPrintSlipTarget(fu);
                                setPrintDocType("slip");
                                setPrintOpen(true);
                              }}
                              className="rounded p-1.5 text-[#586a73] hover:bg-[#e7f4f2] hover:text-[#0f766e]"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                            {wf !== "Completed" && wf !== "Cancelled" && (
                              <button
                                type="button"
                                title="Mark Completed"
                                onClick={() => {
                                  actions.updateFollowUpWorkflow(fu.id, "Completed");
                                  notify(`Marked ${fu.id} as Completed.`);
                                }}
                                className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CALENDAR VIEW */}
      {viewMode === "calendar" && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => shiftMonth(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="min-w-[120px] text-center text-[15px] font-bold text-[#111e24]">
                {calMonth || "—"}
              </span>
              <Button variant="secondary" onClick={() => shiftMonth(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] font-medium text-[#586a73]">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0f766e]" /> Confirmed Appt
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Reminder Only
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> Overdue / Missed
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Completed
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase text-[#64747d]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => (
              <div
                key={idx}
                className={`min-h-[88px] rounded-[9px] border p-1.5 text-left ${
                  cell.dateISO === todayISO
                    ? "border-[#0f766e] bg-[#f1f9f8]"
                    : cell.dateISO
                      ? "border-[#e5e9ec] bg-white"
                      : "border-transparent bg-transparent"
                }`}
              >
                {cell.day && (
                  <>
                    <div className="mb-1 text-[11px] font-bold text-[#475861]">
                      {cell.day}
                    </div>
                    <div className="space-y-1">
                      {cell.items.slice(0, 3).map((fu) => {
                        const wf = getFollowUpWorkflowStatus(fu);
                        const badge = getFollowUpTimeBadge(fu, todayISO);
                        const colorClass =
                          wf === "Completed"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : wf === "Missed" || badge === "Overdue"
                              ? "bg-red-50 text-red-800 border-red-200"
                              : fu.appointmentId
                                ? "bg-[#e7f4f2] text-[#0c4f49] border-[#99ccc6]"
                                : "bg-sky-50 text-sky-800 border-sky-200";
                        return (
                          <Link
                            key={fu.id}
                            href={`/admin/follow-ups/${fu.id}`}
                            className={`block truncate rounded border px-1.5 py-0.5 text-[10px] font-semibold ${colorClass}`}
                          >
                            {fu.patientName}
                          </Link>
                        );
                      })}
                      {cell.items.length > 3 && (
                        <div className="text-[10px] text-[#64747d]">
                          +{cell.items.length - 3} more
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OVERDUE & MISSED VIEW */}
      {viewMode === "overdue" && (
        <div className="space-y-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[#111e24]">
                Overdue & Missed Follow-ups ({overdueAndMissed.length})
              </h2>
              <p className="text-[12px] text-[#64747d]">
                Log manual phone or in-person contact attempts here. No automated SMS/WhatsApp is sent.
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setPrintSlipTarget(null);
                setPrintDocType("missed-report");
                setPrintOpen(true);
              }}
            >
              <Printer className="h-3.5 w-3.5" />
              Print Missed Report
            </Button>
          </div>

          {overdueAndMissed.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No overdue or missed follow-ups"
              description="All scheduled follow-ups are up to date."
            />
          ) : (
            <div className="space-y-2.5">
              {overdueAndMissed.map((fu) => {
                const daysLate = getDaysOverdue(fu.dueDate, todayISO);
                const wf = getFollowUpWorkflowStatus(fu);
                return (
                  <div
                    key={fu.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-red-200 bg-red-50/30 p-3.5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/follow-ups/${fu.id}`}
                          className="text-[14px] font-bold text-[#111e24] hover:text-[#0f766e]"
                        >
                          {fu.patientName}
                        </Link>
                        <StatusBadge status={wf} />
                        {daysLate > 0 && (
                          <span className="rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                            {daysLate}d overdue
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#475861]">
                        Due {formatDate(fu.dueDate)} · {fu.purpose} · Contact attempts:{" "}
                        {fu.contactAttempts?.length ?? 0}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="secondary" onClick={() => setContactTarget(fu)}>
                        <PhoneCall className="h-3.5 w-3.5" />
                        Log Contact
                      </Button>
                      <Link href={`/admin/follow-ups/${fu.id}`}>
                        <Button>Manage</Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Analytics Bar Chart */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[14px] font-bold text-[#111e24]">
              Follow-up Distribution Overview
            </h2>
            <p className="text-[11.5px] text-[#64747d]">
              Completion rate = Completed ÷ (Completed + Missed + Due Today + Overdue + Upcoming) ={" "}
              <strong>{metrics.completionRate}%</strong>
            </p>
          </div>
          <span className="text-[12px] text-[#475861]">
            Returning patients completed: <strong>{metrics.returningPatients}</strong>
          </span>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e9ec" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#475861" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475861" }} />
              <RechartsTooltip />
              <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Manual Contact Attempt Modal */}
      <Modal
        open={Boolean(contactTarget)}
        onClose={() => setContactTarget(null)}
        title={`Log Contact Attempt — ${contactTarget?.patientName ?? ""}`}
        description="Record a manual outreach note (no external SMS/WhatsApp is sent)."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setContactTarget(null)}>
              Cancel
            </Button>
            <Button onClick={saveContactAttempt}>Save Attempt</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="Method">
            <Select
              value={contactMethod}
              onChange={(e) =>
                setContactMethod(e.target.value as "Phone" | "In Person" | "Note")
              }
            >
              <option value="Phone">Phone</option>
              <option value="In Person">In Person</option>
              <option value="Note">Internal Note</option>
            </Select>
          </FormField>
          <FormField label="Outcome" required>
            <Input
              value={contactOutcome}
              onChange={(e) => setContactOutcome(e.target.value)}
              placeholder="e.g. Left voicemail / Patient requested next week"
            />
          </FormField>
          <FormField label="Notes (Optional)">
            <Textarea
              rows={2}
              value={contactNotes}
              onChange={(e) => setContactNotes(e.target.value)}
            />
          </FormField>
        </div>
      </Modal>

      {/* Print Preview Modal — strictly excludes internalRemarks */}
      <Modal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Follow-up Print Preview"
        description="Private internal remarks are strictly excluded from all follow-up printouts."
        size="lg"
        footer={
          <div className="flex items-center justify-between gap-2">
            <Select
              value={printDocType}
              onChange={(e) => setPrintDocType(e.target.value as FollowUpPrintDocType)}
              className="w-56"
            >
              <option value="daily-register">Daily Follow-up Register</option>
              <option value="upcoming-list">Upcoming List (14 days)</option>
              <option value="missed-report">Overdue / Missed Report</option>
              {printSlipTarget && <option value="slip">Individual Follow-up Slip</option>}
            </Select>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setPrintOpen(false)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-3 rounded-[10px] border border-[#dce3e7] bg-white p-5 text-[12.5px]">
          <div className="border-b-2 border-[#0f766e] pb-2">
            <h3 className="text-[17px] font-bold text-[#0c4f49]">
              {state?.doctor.clinicName ?? "Aastha Clinic"}
            </h3>
            <p className="text-[11px] text-[#475861]">
              {printDocType === "slip"
                ? "Follow-up Reminder Slip"
                : printDocType === "daily-register"
                  ? `Daily Follow-up Register (${formatDate(todayISO)})`
                  : printDocType === "missed-report"
                    ? "Overdue & Missed Follow-up Report"
                    : "Upcoming Follow-ups (Next 14 Days)"}
            </p>
          </div>
          {printableList.length === 0 ? (
            <p className="py-4 text-center text-[#64747d]">
              No records match this printable report.
            </p>
          ) : (
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-[#dce3e7] text-[10px] font-bold uppercase text-[#64747d]">
                <tr>
                  <th className="py-1.5">Date</th>
                  <th className="py-1.5">Patient</th>
                  <th className="py-1.5">Purpose</th>
                  <th className="py-1.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {printableList.map((fu) => (
                  <tr key={fu.id} className="border-b border-[#eef2f4]">
                    <td className="py-1.5">
                      {formatDate(fu.dueDate)}
                      {fu.preferredTime ? ` ${fu.preferredTime}` : ""}
                    </td>
                    <td className="py-1.5 font-semibold">
                      {fu.patientName} ({fu.patientId})
                    </td>
                    <td className="py-1.5">{fu.purpose}</td>
                    <td className="py-1.5">{getFollowUpWorkflowStatus(fu)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Modal>

      <ScheduleFollowUpDrawer open={scheduleOpen} onClose={() => setScheduleOpen(false)} />
    </div>
  );
}
