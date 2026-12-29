"use client";

import { ArrowUpRight, Clock, ListOrdered, PhoneCall } from "lucide-react";
import Link from "next/link";
import { Button, EmptyState, PatientAvatar } from "@/components/admin/ui";
import { formatTime } from "@/lib/admin-format";
import {
  formatTokenNumber,
  getKolkataDateISO,
  isHighPriority,
  isTokenOnDate,
  sortQueueTokens,
} from "@/lib/admin-queue";
import type { QueueToken } from "@/lib/admin-types";

type LiveQueuePanelProps = {
  tokens: QueueToken[];
  onCallNext: () => void;
  onOpenPatient?: (patientId: string) => void;
};

function getWaitEstimate(index: number): string {
  const mins = (index + 1) * 12;
  return `~${mins} min wait`;
}

export function LiveQueuePanel({
  tokens,
  onCallNext,
  onOpenPatient,
}: LiveQueuePanelProps) {
  const todayISO = getKolkataDateISO();
  const todays = tokens.filter(
    (t) => t.status !== "Cancelled" && isTokenOnDate(t, todayISO),
  );
  const current =
    todays.find((t) => t.status === "In Consultation") ??
    todays.find((t) => t.status === "Called") ??
    null;
  const waiting = sortQueueTokens(todays.filter((t) => t.status === "Waiting"));
  const nextFour = waiting.slice(0, 4);

  return (
    <section
      aria-label="Live patient queue"
      className="flex h-full min-w-0 flex-col rounded-[14px] border border-[#e5e9ec] bg-white"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#eef1f3] px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="relative flex size-2.5 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#16a34a] opacity-45" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[#16a34a]" />
          </span>
          <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#162123]">
            Live Queue
          </h2>
          <span className="text-[12px] font-medium text-[#647175] tabular-nums">
            · {waiting.length} waiting
          </span>
        </div>

        <Link
          href="/admin/queue"
          className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-[#046c4b] transition-colors hover:text-[#035a3e] hover:underline whitespace-nowrap"
        >
          <span>Full Queue</span>
          <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Current Token */}
        {current ? (
          <div className="rounded-xl border border-[#cde3d9] bg-[#edf6f2] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-[#046c4b]">
                Current Token
              </span>
              <span className="font-mono text-[13px] font-bold text-[#046c4b] tabular-nums">
                #{formatTokenNumber(current.tokenNumber)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenPatient?.(current.patientId)}
              className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-lg text-left transition-opacity hover:opacity-85"
            >
              <PatientAvatar name={current.patientName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold text-[#162123] hover:text-[#046c4b]">
                  {current.patientName}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#3d5c50] tabular-nums">
                  <span className="font-mono">{current.patientId}</span>
                  <span aria-hidden="true">·</span>
                  <Clock className="size-3 shrink-0" aria-hidden="true" />
                  <span>{formatTime(current.checkedInAt)}</span>
                </p>
              </div>
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#dce3e1] bg-[#fafbfb] px-4 py-5 text-center">
            <p className="text-[13px] font-medium text-[#3b474a]">
              No active consultation
            </p>
            <p className="mt-0.5 text-[12px] text-[#6d7a7d]">
              Call the next waiting patient to begin.
            </p>
          </div>
        )}

        {/* Next 4 Waiting */}
        <div className="flex-1">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[#5c696d]">
              Next in line
            </p>
            <span className="text-[11.5px] text-[#7a878a] tabular-nums">
              Showing {nextFour.length} of {waiting.length}
            </span>
          </div>

          {nextFour.length === 0 ? (
            <EmptyState
              icon={ListOrdered}
              title="Queue is clear"
              description="All checked-in patients have been attended."
              className="border-dashed py-8"
            />
          ) : (
            <ul className="divide-y divide-[#f0f3f4] rounded-xl border border-[#eef1f3]">
              {nextFour.map((token, idx) => (
                <li
                  key={token.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#fafbfb]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenPatient?.(token.patientId)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-[#f3f6f5] font-mono text-[11.5px] font-semibold text-[#2c383b] tabular-nums">
                      #{formatTokenNumber(token.tokenNumber)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#162123] hover:text-[#046c4b]">
                        {token.patientName}
                      </p>
                      <p className="truncate text-[11.5px] text-[#6d7a7d] tabular-nums">
                        {isHighPriority(token.priority) ? "Priority · " : ""}
                        {formatTime(token.checkedInAt)}
                      </p>
                    </div>
                  </button>
                  <span className="shrink-0 text-[11.5px] font-medium text-[#5c696d] tabular-nums">
                    {getWaitEstimate(idx)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Call Next action */}
        <Button
          icon={PhoneCall}
          onClick={onCallNext}
          disabled={waiting.length === 0}
          className="h-10 w-full rounded-xl"
        >
          {waiting.length === 0
            ? "No Patients Waiting"
            : `Call Next (Token #${formatTokenNumber(nextFour[0].tokenNumber)})`}
        </Button>
      </div>
    </section>
  );
}
