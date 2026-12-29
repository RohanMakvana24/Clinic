"use client";

import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Eye,
  FilePlus2,
  FileText,
  Pill,
  Printer,
  Search,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  Modal,
  StatusBadge,
} from "@/components/admin/ui";
import { formatDate, formatINR, formatTime, toISODate } from "@/lib/admin-format";
import type {
  Appointment,
  CasePaper,
  Patient,
  Prescription,
} from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";

/* ───────────────────── CASE HISTORY TAB ───────────────────── */

export function CaseHistoryTab({
  patient,
  casePapers,
  doctorName,
  followUpsByCaseId,
  isArchived,
}: {
  patient: Patient;
  casePapers: CasePaper[];
  doctorName: string;
  followUpsByCaseId: Map<string, string>;
  isArchived: boolean;
}) {
  const [query, setQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(
    casePapers[0]?.id ?? null,
  );
  const [printCase, setPrintCase] = useState<CasePaper | null>(null);

  useEffect(() => {
    if (!printCase) return;
    document.body.classList.add("admin-printing-receipt");
    return () => {
      document.body.classList.remove("admin-printing-receipt");
    };
  }, [printCase]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...casePapers]
      .filter((c) => {
        if (dateFrom && c.date < dateFrom) return false;
        if (dateTo && c.date > dateTo) return false;
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.chiefComplaint.toLowerCase().includes(q) ||
          c.diagnosis.toLowerCase().includes(q) ||
          c.remedyPlan.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [casePapers, query, dateFrom, dateTo]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4 lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 max-w-[320px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#7a878a]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search complaint, diagnosis, case ID…"
              className="admin-input h-9 w-full rounded-lg border border-[#dce3e1] bg-[#f7f9f8] pl-8 pr-3 text-[13px] text-[#162123] focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <DatePicker
              aria-label="Case date from"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 w-[145px]"
            />
            <span className="text-[12px] text-[#7a878a]">to</span>
            <DatePicker
              aria-label="Case date to"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 w-[145px]"
            />
          </div>
        </div>

        {isArchived ? (
          <Button size="sm" icon={FilePlus2} disabled>
            New Case
          </Button>
        ) : (
          <Link
            href={`/admin/cases/new?patientId=${patient.id}`}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#046c4b] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#03553b]"
          >
            <FilePlus2 className="size-3.5" aria-hidden="true" />
            <span>New Case</span>
          </Link>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={
            casePapers.length === 0
              ? "No case papers yet"
              : "No case papers match your filters"
          }
          description={
            casePapers.length === 0
              ? `No consultation case records have been logged for ${patient.name} yet.`
              : "Try clearing the search text or date range."
          }
          action={
            casePapers.length === 0 && !isArchived ? (
              <Link
                href={`/admin/cases/new?patientId=${patient.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#046c4b] px-4 text-[13px] font-medium text-white hover:bg-[#03553b]"
              >
                <FilePlus2 className="size-3.5" aria-hidden="true" />
                <span>Create First Case Paper</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const expanded = expandedId === c.id;
            const followUpDate = followUpsByCaseId.get(c.id);
            return (
              <article
                key={c.id}
                className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : c.id)}
                  className="flex w-full cursor-pointer items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#fafbfb]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#046c4b]">
                        {c.id}
                      </span>
                      <StatusBadge status={c.status} />
                      <span className="text-[12px] text-[#647175] tabular-nums">
                        {formatDate(c.date)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-[15px] font-semibold text-[#162123]">
                      {c.diagnosis}
                    </h3>
                    <p className="mt-0.5 truncate text-[13px] text-[#526063]">
                      {c.chiefComplaint}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-[12px] text-[#647175]">
                    {followUpDate && (
                      <span className="hidden rounded-md border border-[#e2e8e6] bg-[#f4f7f6] px-2 py-0.5 text-[11px] font-medium text-[#2c383b] sm:inline-block tabular-nums">
                        Follow-up: {formatDate(followUpDate)}
                      </span>
                    )}
                    {expanded ? (
                      <ChevronUp className="size-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="size-4" aria-hidden="true" />
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="space-y-3 border-t border-[#eef1f3] bg-[#fafbfb]/70 px-5 py-4 text-[13px]">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6d7a7d]">
                          Chief Complaints
                        </p>
                        <p className="mt-1 text-[#162123]">
                          {c.chiefComplaint} ({c.duration})
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6d7a7d]">
                          Doctor & Follow-up
                        </p>
                        <p className="mt-1 text-[#162123]">
                          {doctorName}
                          {followUpDate ? ` · Review ${formatDate(followUpDate)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6d7a7d]">
                        Clinical Observations
                      </p>
                      <p className="mt-1 leading-[1.55] text-[#2c383b]">
                        {c.observations}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6d7a7d]">
                        Treatment Summary
                      </p>
                      <p className="mt-1 leading-[1.55] text-[#2c383b]">
                        {c.remedyPlan}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <Link
                        href={`/admin/cases/${encodeURIComponent(c.id)}`}
                        className="inline-flex h-8 items-center rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12px] font-medium text-[#162123] hover:bg-[#f6f8fa]"
                      >
                        View Case
                      </Link>
                      <Link
                        href={`/admin/cases/${encodeURIComponent(c.id)}/follow-up`}
                        className="inline-flex h-8 items-center rounded-lg border border-[#cce4d9] bg-[#edf6f2] px-3 text-[12px] font-medium text-[#046c4b] hover:bg-[#dff0e8]"
                      >
                        Start Follow-up
                      </Link>
                      <Link
                        href={`/admin/cases/${encodeURIComponent(c.id)}/print`}
                        className="inline-flex h-8 items-center rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12px] font-medium text-[#162123] hover:bg-[#f6f8fa]"
                      >
                        Print Case
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Printer}
                        onClick={() => setPrintCase(c)}
                      >
                        Print Preview
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {printCase && (
        <Modal
          open={true}
          onClose={() => setPrintCase(null)}
          title={`Case Paper — ${printCase.id}`}
          size="md"
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setPrintCase(null)}>
                Close
              </Button>
              <Button size="sm" icon={Printer} onClick={() => window.print()}>
                Print
              </Button>
            </>
          }
        >
          <div className="admin-receipt-print-area space-y-4 rounded-xl border border-[#dfe5e3] bg-white p-5 text-[13px]">
            <div className="flex items-start justify-between border-b-2 border-[#046c4b] pb-3">
              <div>
                <p className="text-[16px] font-semibold text-[#046c4b]">
                  Aastha Homoeopathic Clinic
                </p>
                <p className="text-[12px] text-[#526063]">
                  {clinic.doctor}, {clinic.degree}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[13px] font-bold text-[#046c4b]">
                  {printCase.id}
                </p>
                <p className="text-[11.5px] text-[#647175] tabular-nums">
                  {formatDate(printCase.date)}
                </p>
              </div>
            </div>
            <p className="text-[#162123]">
              <strong>Patient:</strong> {patient.name} ({patient.id}) · {patient.age}y /{" "}
              {patient.gender}
            </p>
            <div>
              <p className="text-[11px] font-semibold uppercase text-[#6d7a7d]">
                Chief Complaint
              </p>
              <p className="mt-0.5 text-[#162123]">
                {printCase.chiefComplaint} ({printCase.duration})
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-[#6d7a7d]">
                Diagnosis
              </p>
              <p className="mt-0.5 font-semibold text-[#162123]">
                {printCase.diagnosis}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-[#6d7a7d]">
                Observations
              </p>
              <p className="mt-0.5 text-[#2c383b]">{printCase.observations}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-[#6d7a7d]">
                Treatment Plan
              </p>
              <p className="mt-0.5 text-[#2c383b]">{printCase.remedyPlan}</p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ───────────────────── PRESCRIPTIONS TAB ───────────────────── */

export function PrescriptionsTab({
  patient,
  prescriptions,
  doctorName,
  isArchived,
}: {
  patient: Patient;
  prescriptions: Prescription[];
  doctorName: string;
  isArchived: boolean;
}) {
  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);

  useEffect(() => {
    if (!selectedRx) return;
    document.body.classList.add("admin-printing-receipt");
    return () => {
      document.body.classList.remove("admin-printing-receipt");
    };
  }, [selectedRx]);

  const sorted = useMemo(
    () => [...prescriptions].sort((a, b) => b.date.localeCompare(a.date)),
    [prescriptions],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-5 py-3.5">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[#162123]">
            Prescription History
          </h3>
          <p className="text-[12.5px] text-[#647175]">
            {sorted.length} prescription{sorted.length === 1 ? "" : "s"} issued for{" "}
            {patient.name}.
          </p>
        </div>

        {isArchived ? (
          <Button size="sm" icon={FilePlus2} disabled>
            Create New Prescription
          </Button>
        ) : (
          <Link
            href={`/admin/prescriptions/new?patientId=${patient.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#046c4b] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#03553b]"
          >
            <FilePlus2 className="size-3.5" aria-hidden="true" />
            <span>Create New Prescription</span>
          </Link>
        )}
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="No prescriptions issued"
          description={`Prescriptions created for ${patient.name} will appear here with dosage and follow-up details.`}
          action={
            !isArchived ? (
              <Link
                href={`/admin/prescriptions/new?patientId=${patient.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#046c4b] px-4 text-[13px] font-medium text-white hover:bg-[#03553b]"
              >
                <FilePlus2 className="size-3.5" aria-hidden="true" />
                <span>Create Prescription</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
              <thead className="border-b border-[#e5e9ec] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
                <tr>
                  <th className="px-5 py-3">Prescription ID</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Medicines</th>
                  <th className="px-3 py-3">Doctor</th>
                  <th className="px-3 py-3">Follow-up</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f3f4]">
                {sorted.map((rx) => (
                  <tr key={rx.id} className="hover:bg-[#f7faf9]">
                    <td className="px-5 py-3 font-mono text-[12px] font-semibold text-[#046c4b]">
                      {rx.id}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-[#475458]">
                      {formatDate(rx.date)}
                    </td>
                    <td className="px-3 py-3 font-medium text-[#162123]">
                      {rx.items.length} item{rx.items.length === 1 ? "" : "s"}
                    </td>
                    <td className="px-3 py-3 text-[#475458]">{doctorName}</td>
                    <td className="px-3 py-3 tabular-nums text-[#475458]">
                      {rx.nextReviewDate ? formatDate(rx.nextReviewDate) : "—"}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={rx.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/admin/prescriptions/${encodeURIComponent(rx.id)}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#dce3e1] bg-white px-2.5 text-[12px] font-medium text-[#162123] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          <span>View Details</span>
                        </Link>
                        <Link
                          href={`/admin/prescriptions/${encodeURIComponent(rx.id)}/print`}
                          aria-label={`Print ${rx.id}`}
                          className="grid size-8 place-items-center rounded-lg border border-[#dce3e1] bg-white text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                        >
                          <Printer className="size-3.5" aria-hidden="true" />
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

      {selectedRx && (
        <Modal
          open={true}
          onClose={() => setSelectedRx(null)}
          title={`Prescription ${selectedRx.id}`}
          size="md"
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setSelectedRx(null)}>
                Close
              </Button>
              <Button size="sm" icon={Printer} onClick={() => window.print()}>
                Print
              </Button>
            </>
          }
        >
          <div className="admin-receipt-print-area space-y-4 rounded-xl border border-[#dfe5e3] bg-white p-5 text-[13px]">
            <div className="flex items-start justify-between border-b-2 border-[#046c4b] pb-3">
              <div>
                <p className="text-[16px] font-semibold text-[#046c4b]">
                  Aastha Homoeopathic Clinic
                </p>
                <p className="text-[12px] text-[#526063]">
                  {clinic.doctor}, {clinic.degree}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[13px] font-bold text-[#046c4b]">
                  {selectedRx.id}
                </p>
                <p className="text-[11.5px] text-[#647175] tabular-nums">
                  {formatDate(selectedRx.date)}
                </p>
              </div>
            </div>

            <p className="text-[#162123]">
              <strong>Patient:</strong> {patient.name} ({patient.id}) · Case{" "}
              <span className="font-mono">{selectedRx.caseId}</span>
            </p>

            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-y border-[#e5e9ec] text-[#647175]">
                  <th className="py-2">Medicine</th>
                  <th className="py-2">Potency</th>
                  <th className="py-2">Dosage</th>
                  <th className="py-2 text-right">Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f3f4]">
                {selectedRx.items.map((item, idx) => (
                  <tr key={`${item.medicineId}-${idx}`}>
                    <td className="py-2 font-medium text-[#162123]">
                      {item.medicineName}
                    </td>
                    <td className="py-2 text-[#475458]">{item.potency}</td>
                    <td className="py-2 text-[#475458]">{item.dosage}</td>
                    <td className="py-2 text-right tabular-nums text-[#475458]">
                      {item.durationDays}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="rounded-lg bg-[#f6f8fa] px-3 py-2.5 text-[12.5px] text-[#2c383b]">
              <strong>Instructions:</strong> {selectedRx.instructions}
            </div>
            {selectedRx.nextReviewDate && (
              <p className="text-[12px] text-[#526063] tabular-nums">
                <strong>Next Follow-up:</strong> {formatDate(selectedRx.nextReviewDate)}
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ───────────────────── APPOINTMENTS TAB ───────────────────── */

export function AppointmentsTab({
  patient,
  appointments,
  isArchived,
  onBook,
  onReschedule,
  onCancel,
}: {
  patient: Patient;
  appointments: Appointment[];
  isArchived: boolean;
  onBook: () => void;
  onReschedule: (appointmentId: string) => void;
  onCancel: (appointmentId: string) => void;
}) {
  const todayISO = toISODate(new Date());
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  const upcoming = useMemo(
    () =>
      appointments
        .filter(
          (a) =>
            a.date >= todayISO &&
            a.status !== "Cancelled" &&
            a.status !== "Completed" &&
            a.status !== "No Show",
        )
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)),
    [appointments, todayISO],
  );

  const previous = useMemo(
    () =>
      appointments
        .filter(
          (a) =>
            a.date < todayISO ||
            a.status === "Cancelled" ||
            a.status === "Completed" ||
            a.status === "No Show",
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)),
    [appointments, todayISO],
  );

  const renderTable = (rows: Appointment[], heading: string) => (
    <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
      <div className="border-b border-[#eef1f3] px-5 py-3">
        <h3 className="text-[13.5px] font-semibold text-[#162123]">
          {heading} <span className="font-normal text-[#6d7a7d]">({rows.length})</span>
        </h3>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-[13px] text-[#6d7a7d]">
          No {heading.toLowerCase()} found.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
              <tr>
                <th className="px-5 py-2.5">Date & Time</th>
                <th className="px-3 py-2.5">Visit Type</th>
                <th className="px-3 py-2.5">Reason</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f3f4]">
              {rows.map((a) => {
                const canModify =
                  !isArchived &&
                  a.status !== "Cancelled" &&
                  a.status !== "Completed" &&
                  a.status !== "No Show";
                return (
                  <tr key={a.id} className="hover:bg-[#f7faf9]">
                    <td className="px-5 py-3 tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#162123]">
                        {formatDate(a.date)}
                      </span>
                      <span className="block text-[11.5px] text-[#647175]">
                        {formatTime(a.time)} · {a.mode ?? "Walk-in"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[#2c383b]">{a.type}</td>
                    <td className="max-w-[220px] truncate px-3 py-3 text-[#526063]">
                      {a.reason}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedAppt(a)}
                        >
                          Details
                        </Button>
                        {canModify && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onReschedule(a.id)}
                            >
                              Reschedule
                            </Button>
                            <button
                              type="button"
                              aria-label={`Cancel appointment ${a.id}`}
                              onClick={() => setCancelTarget(a)}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#b42318] hover:bg-[#fef2f2]"
                            >
                              <XCircle className="size-4" aria-hidden="true" />
                            </button>
                          </>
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
    </section>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-5 py-3.5">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[#162123]">
            Patient Appointments
          </h3>
          <p className="text-[12.5px] text-[#647175]">
            {appointments.length} total visit{appointments.length === 1 ? "" : "s"} linked
            to {patient.id}.
          </p>
        </div>
        <Button
          size="sm"
          icon={CalendarPlus}
          disabled={isArchived}
          onClick={onBook}
        >
          Book Appointment
        </Button>
      </div>

      {appointments.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No appointments recorded"
          description={`Schedule the first appointment for ${patient.name} to track visit history.`}
          action={
            !isArchived ? (
              <Button size="sm" icon={CalendarPlus} onClick={onBook}>
                Book Appointment
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {renderTable(upcoming, "Upcoming Appointments")}
          {renderTable(previous, "Previous Appointments")}
        </div>
      )}

      {selectedAppt && (
        <Modal
          open={true}
          onClose={() => setSelectedAppt(null)}
          title={`Appointment ${selectedAppt.id}`}
          size="sm"
          footer={
            <Button variant="outline" size="sm" onClick={() => setSelectedAppt(null)}>
              Close
            </Button>
          }
        >
          <dl className="space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-[#6d7a7d]">Status</dt>
              <dd>
                <StatusBadge status={selectedAppt.status} />
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6d7a7d]">Date & Time</dt>
              <dd className="font-medium text-[#162123] tabular-nums">
                {formatDate(selectedAppt.date)} · {formatTime(selectedAppt.time)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6d7a7d]">Visit Type</dt>
              <dd className="font-medium text-[#162123]">{selectedAppt.type}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6d7a7d]">Mode</dt>
              <dd className="font-medium text-[#162123]">
                {selectedAppt.mode ?? "Walk-in"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6d7a7d]">Doctor</dt>
              <dd className="font-medium text-[#162123]">{selectedAppt.doctorName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6d7a7d]">Fee</dt>
              <dd className="font-semibold text-[#046c4b] tabular-nums">
                {formatINR(selectedAppt.fee)}
              </dd>
            </div>
            <div className="border-t border-[#eef1f3] pt-2.5">
              <dt className="text-[#6d7a7d]">Reason</dt>
              <dd className="mt-0.5 text-[#162123]">{selectedAppt.reason}</dd>
            </div>
            {selectedAppt.notes && (
              <div>
                <dt className="text-[#6d7a7d]">Notes</dt>
                <dd className="mt-0.5 text-[#2c383b]">{selectedAppt.notes}</dd>
              </div>
            )}
          </dl>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        tone="danger"
        title="Cancel appointment?"
        description={
          cancelTarget
            ? `Cancel ${patient.name}'s appointment on ${formatDate(cancelTarget.date)} at ${formatTime(cancelTarget.time)}?`
            : ""
        }
        confirmLabel="Cancel Appointment"
        cancelLabel="Keep"
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) onCancel(cancelTarget.id);
          setCancelTarget(null);
        }}
      />
    </div>
  );
}
