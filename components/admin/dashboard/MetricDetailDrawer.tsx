"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { PatientAvatar, SideDrawer, StatusBadge } from "@/components/admin/ui";
import type { ResolvedDateRange } from "@/lib/admin-dashboard-metrics";
import { formatDate, formatINR, formatTime } from "@/lib/admin-format";
import type { ClinicStoreState } from "@/lib/admin-types";

export type MetricDetailKey =
  | "appointments"
  | "waiting"
  | "completed"
  | "collection"
  | "total-patients"
  | "new-patients"
  | "pending-payments"
  | "follow-ups";

type MetricDetailDrawerProps = {
  metricKey: MetricDetailKey;
  state: ClinicStoreState;
  resolved: ResolvedDateRange;
  onClose: () => void;
  onOpenPatient: (patientId: string) => void;
  onGenerateBill?: (patientId: string) => void;
};

const CONFIG: Record<
  MetricDetailKey,
  { title: string; href: string; linkLabel: string }
> = {
  appointments: {
    title: "Appointments in Range",
    href: "/admin/appointments",
    linkLabel: "Open Appointments",
  },
  waiting: {
    title: "Live Waiting Queue",
    href: "/admin/queue",
    linkLabel: "Open Live Queue",
  },
  completed: {
    title: "Completed Consultations",
    href: "/admin/appointments",
    linkLabel: "Open Appointments",
  },
  collection: {
    title: "Collected Payments",
    href: "/admin/payments",
    linkLabel: "Open Payments",
  },
  "total-patients": {
    title: "Patient Directory",
    href: "/admin/patients",
    linkLabel: "Open Patients",
  },
  "new-patients": {
    title: "Newly Registered Patients",
    href: "/admin/patients",
    linkLabel: "Open Patients",
  },
  "pending-payments": {
    title: "Pending & Partial Invoices",
    href: "/admin/outstanding",
    linkLabel: "Open Outstanding",
  },
  "follow-ups": {
    title: "Due & Overdue Follow-ups",
    href: "/admin/follow-ups",
    linkLabel: "Open Follow-ups",
  },
};

export function MetricDetailDrawer({
  metricKey,
  state,
  resolved,
  onClose,
  onOpenPatient,
  onGenerateBill,
}: MetricDetailDrawerProps) {
  const meta = CONFIG[metricKey];
  const { startISO, endISO, label } = resolved;

  const inRange = (d: string) => {
    const day = d.slice(0, 10);
    return day >= startISO && day <= endISO;
  };

  const description =
    metricKey === "waiting" ||
    metricKey === "total-patients" ||
    metricKey === "pending-payments" ||
    metricKey === "follow-ups"
      ? "Current live clinic snapshot"
      : `Filtered by: ${label}`;

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title={meta.title}
      description={description}
      widthClass="max-w-[500px]"
      footer={
        <Link
          href={meta.href}
          onClick={onClose}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#046c4b] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#035a3e]"
        >
          <span>{meta.linkLabel}</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      }
    >
      {(metricKey === "appointments" || metricKey === "completed") && (() => {
        const list = state.appointments
          .filter((a) =>
            metricKey === "completed"
              ? a.status === "Completed" && inRange(a.date)
              : a.status !== "Cancelled" && inRange(a.date),
          )
          .sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));

        if (list.length === 0) {
          return (
            <p className="py-10 text-center text-[13px] text-[#647175]">
              No matching appointments in this period.
            </p>
          );
        }
        return (
          <ul className="divide-y divide-[#f0f3f4]">
            {list.map((appt) => (
              <li key={appt.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPatient(appt.patientId);
                  }}
                  className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
                >
                  <PatientAvatar name={appt.patientName} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#162123] hover:text-[#046c4b]">
                      {appt.patientName}
                    </p>
                    <p className="text-[11.5px] text-[#647175] tabular-nums">
                      {formatDate(appt.date)} · {formatTime(appt.time)} · {appt.type}
                    </p>
                  </div>
                </button>
                <StatusBadge status={appt.status} />
              </li>
            ))}
          </ul>
        );
      })()}

      {metricKey === "waiting" && (() => {
        const list = state.queueTokens
          .filter((t) => t.status === "Waiting" || t.status === "In Consultation")
          .sort((a, b) => a.tokenNumber - b.tokenNumber);
        if (list.length === 0) {
          return (
            <p className="py-10 text-center text-[13px] text-[#647175]">
              Queue is currently clear.
            </p>
          );
        }
        return (
          <ul className="divide-y divide-[#f0f3f4]">
            {list.map((token) => (
              <li key={token.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPatient(token.patientId);
                  }}
                  className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#edf6f2] font-mono text-[12px] font-bold text-[#046c4b] tabular-nums">
                    #{String(token.tokenNumber).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#162123] hover:text-[#046c4b]">
                      {token.patientName}
                    </p>
                    <p className="text-[11.5px] text-[#647175] tabular-nums">
                      {token.patientId} · Checked in {formatTime(token.checkedInAt)}
                    </p>
                  </div>
                </button>
                <StatusBadge status={token.status} />
              </li>
            ))}
          </ul>
        );
      })()}

      {metricKey === "collection" && (() => {
        const list = state.payments
          .filter((p) => p.status === "Success" && inRange(p.date))
          .sort((a, b) => b.date.localeCompare(a.date));
        if (list.length === 0) {
          return (
            <p className="py-10 text-center text-[13px] text-[#647175]">
              No successful payments recorded in this period.
            </p>
          );
        }
        return (
          <ul className="divide-y divide-[#f0f3f4]">
            {list.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPatient(p.patientId);
                    }}
                    className="cursor-pointer truncate text-[13px] font-semibold text-[#162123] hover:text-[#046c4b]"
                  >
                    {p.patientName}
                  </button>
                  <p className="text-[11.5px] text-[#647175] tabular-nums">
                    {p.invoiceId} · {p.method} · {formatDate(p.date)}
                  </p>
                </div>
                <span className="shrink-0 text-[13.5px] font-semibold text-[#046c4b] tabular-nums">
                  {formatINR(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        );
      })()}

      {(metricKey === "total-patients" || metricKey === "new-patients") && (() => {
        const list = state.patients
          .filter((p) => (metricKey === "new-patients" ? inRange(p.createdAt) : true))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 30);
        if (list.length === 0) {
          return (
            <p className="py-10 text-center text-[13px] text-[#647175]">
              No new patients registered in this period.
            </p>
          );
        }
        return (
          <ul className="divide-y divide-[#f0f3f4]">
            {list.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPatient(p.id);
                  }}
                  className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
                >
                  <PatientAvatar name={p.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#162123] hover:text-[#046c4b]">
                      {p.name}
                    </p>
                    <p className="text-[11.5px] text-[#647175] tabular-nums">
                      {p.id} · {p.area} · Reg. {formatDate(p.createdAt)}
                    </p>
                  </div>
                </button>
                <span className="shrink-0 text-[11.5px] text-[#5c696d]">
                  {p.age}y · {p.gender}
                </span>
              </li>
            ))}
          </ul>
        );
      })()}

      {metricKey === "pending-payments" && (() => {
        const list = state.invoices
          .filter((i) => i.balanceDue > 0)
          .sort((a, b) => b.balanceDue - a.balanceDue);
        if (list.length === 0) {
          return (
            <p className="py-10 text-center text-[13px] text-[#647175]">
              All invoices are fully settled!
            </p>
          );
        }
        return (
          <ul className="divide-y divide-[#f0f3f4]">
            {list.map((inv) => (
              <li key={inv.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPatient(inv.patientId);
                    }}
                    className="cursor-pointer truncate text-[13px] font-semibold text-[#162123] hover:text-[#046c4b]"
                  >
                    {inv.patientName}
                  </button>
                  <p className="text-[11.5px] text-[#647175] tabular-nums">
                    {inv.id} · Due {formatDate(inv.dueDate)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#b42318] tabular-nums">
                    {formatINR(inv.balanceDue)}
                  </span>
                  {onGenerateBill && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGenerateBill(inv.patientId);
                      }}
                      className="cursor-pointer rounded-md border border-[#d5dcdf] px-2 py-1 text-[11px] font-medium text-[#2c383b] hover:border-[#046c4b] hover:text-[#046c4b]"
                    >
                      Bill
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        );
      })()}

      {metricKey === "follow-ups" && (() => {
        const list = state.followUps
          .filter((f) => f.status === "Due Today" || f.status === "Overdue")
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
        if (list.length === 0) {
          return (
            <p className="py-10 text-center text-[13px] text-[#647175]">
              No pending or overdue follow-ups.
            </p>
          );
        }
        return (
          <ul className="divide-y divide-[#f0f3f4]">
            {list.map((fu) => (
              <li key={fu.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPatient(fu.patientId);
                  }}
                  className="min-w-0 cursor-pointer text-left"
                >
                  <p className="truncate text-[13px] font-semibold text-[#162123] hover:text-[#046c4b]">
                    {fu.patientName}
                  </p>
                  <p className="truncate text-[11.5px] text-[#647175]">
                    {fu.purpose} · {formatDate(fu.dueDate)}
                  </p>
                </button>
                <StatusBadge status={fu.status} />
              </li>
            ))}
          </ul>
        );
      })()}
    </SideDrawer>
  );
}
