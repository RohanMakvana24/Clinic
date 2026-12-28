"use client";

import {
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  MoreHorizontal,
  ReceiptText,
  Search,
  Stethoscope,
  Ticket,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PatientAvatar,
  SideDrawer,
  StatusBadge,
  Tabs,
} from "@/components/admin/ui";
import type { ResolvedDateRange } from "@/lib/admin-dashboard-metrics";
import {
  formatDate,
  formatINR,
  formatRelativeDate,
  formatTime,
} from "@/lib/admin-format";
import type {
  Appointment,
  AppointmentStatus,
  Patient,
  QueueToken,
} from "@/lib/admin-types";

type AppointmentsPanelProps = {
  appointments: Appointment[];
  patients: Patient[];
  queueTokens: QueueToken[];
  resolved: ResolvedDateRange;
  onUpdateStatus: (id: string, status: AppointmentStatus, patientName: string) => void;
  onGenerateToken: (appointment: Appointment) => void;
  onReschedule: (appointmentId: string) => void;
  onOpenPatient: (patientId: string) => void;
  onGenerateBill: (appointment: Appointment) => void;
};

type ApptTab = "all" | "upcoming" | "completed" | "cancelled";

type PendingConfirm = {
  id: string;
  patientName: string;
  targetStatus: "Cancelled" | "No Show";
} | null;

export function AppointmentsPanel({
  appointments,
  patients,
  queueTokens,
  resolved,
  onUpdateStatus,
  onGenerateToken,
  onReschedule,
  onOpenPatient,
  onGenerateBill,
}: AppointmentsPanelProps) {
  const [tab, setTab] = useState<ApptTab>("all");
  const [query, setQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [selectedApptId, setSelectedApptId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onMouseDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuId]);

  const activeTokenByAppt = useMemo(() => {
    const map = new Map<string, QueueToken>();
    for (const token of queueTokens) {
      if (token.status === "Waiting" || token.status === "In Consultation") {
        if (token.appointmentId) map.set(token.appointmentId, token);
      }
    }
    return map;
  }, [queueTokens]);

  const scopedAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.date >= resolved.startISO && a.date <= resolved.endISO)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.time.localeCompare(b.time);
      });
  }, [appointments, resolved.startISO, resolved.endISO]);

  const tabCounts = useMemo(() => {
    const upcoming = scopedAppointments.filter((a) =>
      ["Scheduled", "Confirmed", "Checked In", "In Consultation"].includes(a.status),
    ).length;
    const completed = scopedAppointments.filter((a) => a.status === "Completed").length;
    const cancelled = scopedAppointments.filter(
      (a) => a.status === "Cancelled" || a.status === "No Show",
    ).length;
    return {
      all: scopedAppointments.length,
      upcoming,
      completed,
      cancelled,
    };
  }, [scopedAppointments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedAppointments.filter((a) => {
      if (
        tab === "upcoming" &&
        !["Scheduled", "Confirmed", "Checked In", "In Consultation"].includes(a.status)
      ) {
        return false;
      }
      if (tab === "completed" && a.status !== "Completed") return false;
      if (tab === "cancelled" && a.status !== "Cancelled" && a.status !== "No Show") {
        return false;
      }
      if (!q) return true;
      return (
        a.patientName.toLowerCase().includes(q) ||
        a.patientId.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.type.toLowerCase().includes(q)
      );
    });
  }, [scopedAppointments, tab, query]);

  const visibleRows = filtered.slice(0, 6);
  const selectedAppt = selectedApptId
    ? appointments.find((a) => a.id === selectedApptId) ?? null
    : null;
  const selectedPatient = selectedAppt
    ? patients.find((p) => p.id === selectedAppt.patientId) ?? null
    : null;

  const isMultiDay = resolved.startISO !== resolved.endISO;

  return (
    <section
      aria-label="Appointments"
      className="flex h-full min-w-0 flex-col rounded-[14px] border border-[#e5e9ec] bg-white"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#eef1f3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#162123]">
            {resolved.label === "Today"
              ? "Today's Appointments"
              : `Appointments (${resolved.label})`}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#647175] tabular-nums">
            Showing {visibleRows.length} of {filtered.length} matching records
          </p>
        </div>

        <Link
          href="/admin/appointments"
          className="inline-flex shrink-0 items-center gap-1 self-start text-[12.5px] font-medium text-[#046c4b] transition-colors hover:text-[#035a3e] hover:underline sm:self-center whitespace-nowrap"
        >
          <span>View All</span>
          <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 border-b border-[#eef1f3] px-5 py-3 xl:flex-row xl:items-center xl:justify-between">
        <Tabs
          variant="segmented"
          activeId={tab}
          onChange={(id) => setTab(id as ApptTab)}
          items={[
            { id: "all", label: "All", count: tabCounts.all },
            { id: "upcoming", label: "Upcoming", count: tabCounts.upcoming },
            { id: "completed", label: "Completed", count: tabCounts.completed },
            { id: "cancelled", label: "Cancelled", count: tabCounts.cancelled },
          ]}
        />

        <div className="relative w-full xl:w-[220px]">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#7a878a]"
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter patient or ID…"
            aria-label="Filter appointments"
            className="admin-input h-8 w-full rounded-lg border border-[#dce3e1] bg-[#f7f9f8] pl-8 pr-3 text-[12.5px] text-[#162123] placeholder:text-[#869396] focus:bg-white"
          />
        </div>
      </div>

      {/* Table */}
      <div ref={menuContainerRef} className="flex-1 overflow-x-auto">
        {visibleRows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Calendar}
              title="No appointments match"
              description="Try switching tabs, adjusting the date filter, or booking a new slot."
              className="border-dashed py-10"
            />
          </div>
        ) : (
          <table className="w-full min-w-[610px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#eef1f3] bg-[#fafbfb]">
                <th scope="col" className="px-5 py-2.5 text-[11.5px] font-semibold text-[#647175]">
                  Patient
                </th>
                <th scope="col" className="px-3 py-2.5 text-[11.5px] font-semibold text-[#647175]">
                  Patient ID
                </th>
                <th scope="col" className="px-3 py-2.5 text-[11.5px] font-semibold text-[#647175]">
                  Time
                </th>
                <th scope="col" className="px-3 py-2.5 text-[11.5px] font-semibold text-[#647175]">
                  Visit Type
                </th>
                <th scope="col" className="px-3 py-2.5 text-[11.5px] font-semibold text-[#647175]">
                  Status
                </th>
                <th scope="col" className="px-5 py-2.5 text-right text-[11.5px] font-semibold text-[#647175]">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f3f4]">
              {visibleRows.map((appt) => {
                const menuOpen = openMenuId === appt.id;
                const activeToken = activeTokenByAppt.get(appt.id);
                const status = appt.status;
                const canConfirm = status === "Scheduled";
                const canCheckIn = status === "Scheduled" || status === "Confirmed";
                const canGenerateToken =
                  (status === "Scheduled" ||
                    status === "Confirmed" ||
                    status === "Checked In") &&
                  !activeToken;
                const canReschedule =
                  status === "Scheduled" ||
                  status === "Confirmed" ||
                  status === "Checked In" ||
                  status === "No Show";
                const canStartConsult =
                  status === "Scheduled" ||
                  status === "Confirmed" ||
                  status === "Checked In";
                const canComplete =
                  status === "Confirmed" ||
                  status === "Checked In" ||
                  status === "In Consultation";
                const canNoShow = status === "Scheduled" || status === "Confirmed";
                const canCancel =
                  status === "Scheduled" ||
                  status === "Confirmed" ||
                  status === "Checked In";

                return (
                  <tr
                    key={appt.id}
                    onClick={() => setSelectedApptId(appt.id)}
                    className="cursor-pointer transition-colors hover:bg-[#f7faf9]"
                  >
                    <td
                      className="px-5 py-3"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenPatient(appt.patientId)}
                        className="group flex cursor-pointer items-center gap-2.5 text-left"
                      >
                        <PatientAvatar name={appt.patientName} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[#162123] group-hover:text-[#046c4b]">
                            {appt.patientName}
                          </p>
                          <p className="truncate text-[11.5px] text-[#6d7a7d] tabular-nums">
                            {appt.id}
                            {activeToken && (
                              <span className="ml-1.5 font-mono text-[10.5px] font-semibold text-[#046c4b]">
                                · Token #{String(activeToken.tokenNumber).padStart(2, "0")}
                              </span>
                            )}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] text-[#475458] tabular-nums">
                      {appt.patientId}
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-[#2c383b] tabular-nums whitespace-nowrap">
                      <span>{formatTime(appt.time)}</span>
                      {isMultiDay && (
                        <span className="block text-[11px] text-[#6d7a7d]">
                          {formatRelativeDate(appt.date)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-[#475458] whitespace-nowrap">
                      {appt.type}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={appt.status} />
                    </td>
                    <td
                      className="relative px-5 py-3 text-right"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`Actions for ${appt.patientName}`}
                        aria-expanded={menuOpen}
                        onClick={() =>
                          setOpenMenuId((prev) => (prev === appt.id ? null : appt.id))
                        }
                        className="inline-grid size-8 cursor-pointer place-items-center rounded-lg text-[#5c696d] transition-colors hover:bg-[#edf1f0] hover:text-[#162123]"
                      >
                        <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden="true" />
                      </button>

                      {menuOpen && (
                        <div
                          role="menu"
                          className="admin-popover absolute right-5 top-[calc(100%-6px)] z-30 w-[204px] rounded-xl border border-[#dce3e1] bg-white p-1.5 text-left shadow-[0_14px_34px_-12px_rgb(2_59_41/0.24)]"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              setSelectedApptId(appt.id);
                            }}
                            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                          >
                            <Calendar className="size-3.5 text-[#647175]" aria-hidden="true" />
                            <span>View Details</span>
                          </button>

                          {canConfirm && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onUpdateStatus(appt.id, "Confirmed", appt.patientName);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2]"
                            >
                              <Check className="size-3.5" aria-hidden="true" />
                              <span>Confirm Appointment</span>
                            </button>
                          )}

                          {canCheckIn && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onUpdateStatus(appt.id, "Checked In", appt.patientName);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#1d4ed8] hover:bg-[#eff6ff]"
                            >
                              <UserCheck className="size-3.5" aria-hidden="true" />
                              <span>Check In</span>
                            </button>
                          )}

                          {canGenerateToken && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onGenerateToken(appt);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#0f766e] hover:bg-[#ecfdf5]"
                            >
                              <Ticket className="size-3.5" aria-hidden="true" />
                              <span>Generate Token</span>
                            </button>
                          )}

                          {canReschedule && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onReschedule(appt.id);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f3f6f5]"
                            >
                              <CalendarClock className="size-3.5 text-[#647175]" aria-hidden="true" />
                              <span>Reschedule</span>
                            </button>
                          )}

                          {canStartConsult && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onUpdateStatus(
                                  appt.id,
                                  "In Consultation",
                                  appt.patientName,
                                );
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2]"
                            >
                              <Stethoscope className="size-3.5" aria-hidden="true" />
                              <span>Start Consultation</span>
                            </button>
                          )}

                          {canComplete && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                onUpdateStatus(appt.id, "Completed", appt.patientName);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2]"
                            >
                              <CheckCircle2 className="size-3.5" aria-hidden="true" />
                              <span>Mark Completed</span>
                            </button>
                          )}

                          {(canNoShow || canCancel) && (
                            <div className="my-1 border-t border-[#eef1f3]" />
                          )}

                          {canNoShow && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setPendingConfirm({
                                  id: appt.id,
                                  patientName: appt.patientName,
                                  targetStatus: "No Show",
                                });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#b45309] hover:bg-[#fffbeb]"
                            >
                              <UserX className="size-3.5" aria-hidden="true" />
                              <span>Mark No Show</span>
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuId(null);
                                setPendingConfirm({
                                  id: appt.id,
                                  patientName: appt.patientName,
                                  targetStatus: "Cancelled",
                                });
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#b42318] hover:bg-[#fef2f2]"
                            >
                              <XCircle className="size-3.5" aria-hidden="true" />
                              <span>Cancel Appointment</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Appointment Detail Drawer */}
      <SideDrawer
        open={Boolean(selectedAppt)}
        onClose={() => setSelectedApptId(null)}
        title={selectedAppt ? `Appointment ${selectedAppt.id}` : "Appointment"}
        description={
          selectedAppt
            ? `${formatDate(selectedAppt.date)} · ${formatTime(selectedAppt.time)}`
            : undefined
        }
        footer={
          selectedAppt && (
            <>
              <Button
                size="sm"
                variant="outline"
                icon={ReceiptText}
                onClick={() => {
                  const target = selectedAppt;
                  setSelectedApptId(null);
                  onGenerateBill(target);
                }}
              >
                Generate Bill
              </Button>
              {selectedAppt.status !== "Completed" &&
                selectedAppt.status !== "Cancelled" && (
                  <Button
                    size="sm"
                    icon={CheckCircle2}
                    onClick={() => {
                      onUpdateStatus(
                        selectedAppt.id,
                        "Completed",
                        selectedAppt.patientName,
                      );
                    }}
                  >
                    Mark Completed
                  </Button>
                )}
            </>
          )
        }
      >
        {selectedAppt && (
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => {
                setSelectedApptId(null);
                onOpenPatient(selectedAppt.patientId);
              }}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4 text-left transition-colors hover:border-[#b9d4c9]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <PatientAvatar name={selectedAppt.patientName} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-[#162123]">
                    {selectedAppt.patientName}
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] text-[#647175] tabular-nums">
                    {selectedAppt.patientId}
                  </p>
                </div>
              </div>
              <StatusBadge status={selectedAppt.status} />
            </button>

            <dl className="grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <dt className="text-[11.5px] text-[#6d7a7d]">Visit Type</dt>
                <dd className="mt-0.5 font-medium text-[#162123]">
                  {selectedAppt.type}
                  {selectedAppt.mode ? ` · ${selectedAppt.mode}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#6d7a7d]">Consultation Fee</dt>
                <dd className="mt-0.5 font-medium text-[#162123] tabular-nums">
                  {formatINR(selectedAppt.fee)}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#6d7a7d]">Schedule</dt>
                <dd className="mt-0.5 flex items-center gap-1 font-medium text-[#162123] tabular-nums">
                  <Clock className="size-3.5 text-[#647175]" aria-hidden="true" />
                  <span>
                    {formatTime(selectedAppt.time)} ({selectedAppt.durationMins}m)
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#6d7a7d]">Doctor</dt>
                <dd className="mt-0.5 font-medium text-[#162123]">
                  {selectedAppt.doctorName}
                </dd>
              </div>
            </dl>

            <div className="border-t border-[#eef1f3] pt-4">
              <p className="text-[12px] font-medium text-[#6d7a7d]">Reason for visit</p>
              <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#2c383b]">
                {selectedAppt.reason}
              </p>
              {selectedAppt.notes && (
                <p className="mt-2 rounded-lg bg-[#f6f8fa] px-3 py-2 text-[12.5px] text-[#526063]">
                  {selectedAppt.notes}
                </p>
              )}
            </div>

            {selectedPatient && (
              <div className="border-t border-[#eef1f3] pt-4">
                <p className="text-[12px] font-medium text-[#6d7a7d]">Patient summary</p>
                <dl className="mt-2.5 grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <dt className="text-[11.5px] text-[#7a878a]">Age / Gender</dt>
                    <dd className="mt-0.5 font-medium text-[#162123]">
                      {selectedPatient.age} yrs · {selectedPatient.gender}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[#7a878a]">Blood Group</dt>
                    <dd className="mt-0.5 font-medium text-[#162123]">
                      {selectedPatient.bloodGroup}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[#7a878a]">Location</dt>
                    <dd className="mt-0.5 font-medium text-[#162123]">
                      {selectedPatient.area}, {selectedPatient.city}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11.5px] text-[#7a878a]">Allergies</dt>
                    <dd className="mt-0.5 font-medium text-[#162123]">
                      {selectedPatient.allergies}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-[#eef1f3] pt-4">
              {selectedAppt.status === "Scheduled" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onUpdateStatus(
                      selectedAppt.id,
                      "Confirmed",
                      selectedAppt.patientName,
                    )
                  }
                >
                  Confirm
                </Button>
              )}
              {(selectedAppt.status === "Scheduled" ||
                selectedAppt.status === "Confirmed") && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onUpdateStatus(
                      selectedAppt.id,
                      "Checked In",
                      selectedAppt.patientName,
                    )
                  }
                >
                  Check In
                </Button>
              )}
              {(selectedAppt.status === "Scheduled" ||
                selectedAppt.status === "Confirmed" ||
                selectedAppt.status === "Checked In") && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onUpdateStatus(
                      selectedAppt.id,
                      "In Consultation",
                      selectedAppt.patientName,
                    )
                  }
                >
                  Start Consultation
                </Button>
              )}
              {selectedAppt.status !== "Completed" &&
                selectedAppt.status !== "Cancelled" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const id = selectedAppt.id;
                      setSelectedApptId(null);
                      onReschedule(id);
                    }}
                  >
                    Reschedule
                  </Button>
                )}
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Destructive status confirmation */}
      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          if (pendingConfirm) {
            onUpdateStatus(
              pendingConfirm.id,
              pendingConfirm.targetStatus,
              pendingConfirm.patientName,
            );
          }
          setPendingConfirm(null);
        }}
        title={
          pendingConfirm?.targetStatus === "Cancelled"
            ? "Cancel appointment?"
            : "Mark patient as No Show?"
        }
        description={
          pendingConfirm?.targetStatus === "Cancelled"
            ? `Cancel ${pendingConfirm.patientName}'s appointment (${pendingConfirm.id})? Any linked active queue token will be skipped.`
            : `Record ${pendingConfirm?.patientName} as No Show for appointment ${pendingConfirm?.id}? You can reschedule them later if needed.`
        }
        confirmLabel={
          pendingConfirm?.targetStatus === "Cancelled"
            ? "Cancel Appointment"
            : "Mark No Show"
        }
        cancelLabel="Keep Appointment"
      />
    </section>
  );
}
