"use client";

import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  EyeOff,
  Globe,
  Hash,
  Link2,
  Play,
  Send,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import { formatDate, formatTime } from "@/lib/admin-format";
import type { AppointmentStatusEvent } from "@/lib/admin-types";

function formatEventTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function getEventMeta(ev: AppointmentStatusEvent) {
  const label = (ev.action || ev.status).toLowerCase();
  if (label.includes("request submitted")) {
    return { icon: Send, tone: "bg-[#fffbeb] text-[#b45309] ring-[#fde68a]" };
  }
  if (label.includes("linked") || label.includes("registered")) {
    return { icon: Link2, tone: "bg-[#eff6ff] text-[#1d4ed8] ring-[#bfdbfe]" };
  }
  if (label.includes("reschedul") || label.includes("suggested")) {
    return {
      icon: CalendarClock,
      tone: "bg-[#eef2ff] text-[#4338ca] ring-[#c7d2fe]",
    };
  }
  if (label.includes("token")) {
    return { icon: Hash, tone: "bg-[#f0fdfa] text-[#0f766e] ring-[#99f6e4]" };
  }
  if (label.includes("checked in")) {
    return {
      icon: UserCheck,
      tone: "bg-[#ecfeff] text-[#0e7490] ring-[#a5f3fc]",
    };
  }
  if (label.includes("consultation started") || ev.status === "In Consultation") {
    return { icon: Play, tone: "bg-[#f5f3ff] text-[#6d28d9] ring-[#ddd6fe]" };
  }
  if (label.includes("confirmed")) {
    return {
      icon: CheckCircle2,
      tone: "bg-[#eff6ff] text-[#1d4ed8] ring-[#bfdbfe]",
    };
  }
  if (label.includes("completed") || ev.status === "Completed") {
    return {
      icon: CheckCircle2,
      tone: "bg-[#ecfdf5] text-[#046c4b] ring-[#a7f3d0]",
    };
  }
  if (label.includes("no show") || ev.status === "No Show") {
    return { icon: UserX, tone: "bg-[#f3f4f6] text-[#4b5563] ring-[#d1d5db]" };
  }
  if (
    label.includes("cancel") ||
    label.includes("reject") ||
    ev.status === "Cancelled"
  ) {
    return { icon: XCircle, tone: "bg-[#fef2f2] text-[#b42318] ring-[#fecaca]" };
  }
  return { icon: Clock, tone: "bg-[#f3f6f5] text-[#475458] ring-[#d5dcdf]" };
}

export function AppointmentActivityTimeline({
  events,
}: {
  events: AppointmentStatusEvent[];
}) {
  if (events.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-[#dce3e1] px-3 py-3 text-[12px] text-[#647175]">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-3.5 pl-8 before:absolute before:bottom-3 before:left-[13px] before:top-3 before:w-[2px] before:bg-[#e5e9ec]">
      {events.map((ev, idx) => {
        const meta = getEventMeta(ev);
        const Icon = meta.icon;
        return (
          <li
            key={`${ev.status}-${ev.at}-${idx}`}
            className="relative rounded-xl border border-[#edf1f2] bg-[#fafbfb] px-3 py-2.5 text-[12px]"
          >
            <span
              aria-hidden="true"
              className={`absolute -left-8 top-2 grid size-7 place-items-center rounded-full ring-2 ring-white ${meta.tone}`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
            </span>

            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold text-[#162123]">
                {ev.action || ev.status}
              </p>
              <span className="text-[10.5px] text-[#6d7a7d] tabular-nums">
                {formatEventTime(ev.at)}
              </span>
            </div>

            {ev.previousDate && ev.previousTime && ev.newDate && ev.newTime && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded border border-[#e5e9ec] bg-white px-1.5 py-0.5 text-[#526063] line-through tabular-nums">
                  {formatDate(ev.previousDate)} · {formatTime(ev.previousTime)}
                </span>
                <ArrowRight className="size-3 text-[#046c4b]" aria-hidden="true" />
                <span className="rounded border border-[#a7f3d0] bg-[#ecfdf5] px-1.5 py-0.5 text-[#065f46] tabular-nums">
                  {formatDate(ev.newDate)} · {formatTime(ev.newTime)}
                </span>
              </div>
            )}

            {ev.note && !ev.patientMessage && (
              <p className="mt-1 text-[#475458]">{ev.note}</p>
            )}

            {ev.patientMessage && (
              <p className="mt-1.5 flex items-start gap-1.5 rounded-md border border-[#d5e8df] bg-[#edf6f2]/80 px-2 py-1 text-[11px] text-[#065f46]">
                <Globe className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Patient-visible:</strong>{" "}
                  {ev.patientMessage}
                </span>
              </p>
            )}

            {ev.internalRemark && (
              <p className="mt-1.5 flex items-start gap-1.5 rounded-md border border-[#fde68a] bg-[#fffbeb] px-2 py-1 text-[11px] text-[#92400e]">
                <EyeOff className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">Internal:</strong>{" "}
                  {ev.internalRemark}
                </span>
              </p>
            )}

            {ev.by && (
              <p className="mt-1.5 text-[10.5px] text-[#7a878a]">
                By {ev.by}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
