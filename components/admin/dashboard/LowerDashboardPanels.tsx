"use client";

import {
  Activity,
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Eye,
  FileText,
  Pill,
  Receipt,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  Button,
  DatePicker,
  EmptyState,
  PatientAvatar,
  SideDrawer,
  StatusBadge,
} from "@/components/admin/ui";
import {
  formatDate,
  formatRelativeDate,
  formatRelativeTime,
  toISODate,
} from "@/lib/admin-format";
import type { ActivityLog, FollowUp } from "@/lib/admin-types";
import { AllActivityDrawer } from "./AllActivityDrawer";

type LowerDashboardPanelsProps = {
  followUps: FollowUp[];
  activityLogs: ActivityLog[];
  onCompleteFollowUp: (id: string, patientName: string) => void;
  onRescheduleFollowUp: (id: string, newDate: string, patientName: string) => void;
  onOpenPatient?: (patientId: string) => void;
};

function getActivityIcon(entityType: string) {
  switch (entityType) {
    case "Patient":
      return UserPlus;
    case "Appointment":
    case "Queue":
    case "Follow-up":
      return CalendarCheck;
    case "Payment":
      return CreditCard;
    case "Invoice":
    case "Expense":
      return Receipt;
    case "Prescription":
    case "Inventory":
    case "Medicine":
      return Pill;
    case "Case Paper":
      return FileText;
    default:
      return Activity;
  }
}

export function LowerDashboardPanels({
  followUps,
  activityLogs,
  onCompleteFollowUp,
  onRescheduleFollowUp,
  onOpenPatient,
}: LowerDashboardPanelsProps) {
  const [selectedFollowUpId, setSelectedFollowUpId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [showAllActivity, setShowAllActivity] = useState(false);
  const todayISO = toISODate(new Date());

  const visibleFollowUps = [...followUps]
    .filter((f) => f.status === "Due Today" || f.status === "Overdue")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 6);

  const visibleLogs = activityLogs.slice(0, 7);

  const selectedFollowUp = selectedFollowUpId
    ? followUps.find((f) => f.id === selectedFollowUpId) ?? null
    : null;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Today's Follow-ups (live operational — independent of historical range) */}
      <section
        aria-label="Today's follow-ups"
        className="flex min-w-0 flex-col rounded-[14px] border border-[#e5e9ec] bg-white"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#eef1f3] px-5 py-4">
          <div>
            <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#162123]">
              Today&apos;s Follow-ups
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#647175] tabular-nums">
              {visibleFollowUps.length} patients due or overdue for review
            </p>
          </div>
          <Link
            href="/admin/follow-ups"
            className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-medium text-[#046c4b] transition-colors hover:text-[#035a3e] hover:underline whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>

        <div className="flex-1 p-5">
          {visibleFollowUps.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No pending follow-ups"
              description="Every patient scheduled for a review today has been completed."
              className="border-dashed py-10"
            />
          ) : (
            <ul className="divide-y divide-[#f0f3f4]">
              {visibleFollowUps.map((fu) => (
                <li
                  key={fu.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => onOpenPatient?.(fu.patientId)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                  >
                    <PatientAvatar name={fu.patientName} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[#162123] hover:text-[#046c4b]">
                        {fu.patientName}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-[#647175]">
                        {fu.purpose}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <div className="hidden text-right sm:block">
                      <StatusBadge status={fu.status} />
                      <p className="mt-1 text-[11px] text-[#7a878a] tabular-nums">
                        {formatRelativeDate(fu.dueDate)}
                      </p>
                    </div>
                    <Link
                      href={`/admin/follow-ups/${encodeURIComponent(fu.id)}`}
                      className="inline-flex h-8 items-center rounded-lg border border-[#dce3e1] bg-white px-2.5 text-[12px] font-medium text-[#046c4b] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2]"
                    >
                      Open
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFollowUpId(fu.id);
                        setRescheduleDate(fu.dueDate);
                      }}
                      aria-label={`View follow-up for ${fu.patientName}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#dce3e1] bg-white px-2.5 text-[12px] font-medium text-[#2c383b] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b]"
                    >
                      <Eye className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      <span className="hidden sm:inline">View</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Recent Activity Timeline */}
      <section
        aria-label="Recent activity"
        className="flex min-w-0 flex-col rounded-[14px] border border-[#e5e9ec] bg-white"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#eef1f3] px-5 py-4">
          <div>
            <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#162123]">
              Recent Activity
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#647175]">
              Latest clinic updates across consultations and billing
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllActivity(true)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[12.5px] font-medium text-[#046c4b] transition-colors hover:text-[#035a3e] hover:underline whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 p-5">
          {visibleLogs.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity recorded yet"
              description="Actions taken in the clinic portal will appear here in chronological order."
              className="border-dashed py-10"
            />
          ) : (
            <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-[#e8edeb]">
              {visibleLogs.map((log) => {
                const Icon = getActivityIcon(log.entityType);
                return (
                  <li key={log.id} className="relative flex items-start gap-3.5 pl-0">
                    <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-[#e2eae6] bg-[#f6faf8] text-[#046c4b]">
                      <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-[#162123]">
                          {log.action}
                        </p>
                        <span className="shrink-0 text-[11px] text-[#7a878a] tabular-nums">
                          {formatRelativeTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12.5px] leading-[1.45] text-[#5c696d]">
                        {log.details}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#7a878a]">
                        <span>{log.actor}</span>
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">{log.entityId}</span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      {/* Follow-up Detail Drawer with Complete + Reschedule */}
      <SideDrawer
        open={Boolean(selectedFollowUp)}
        onClose={() => setSelectedFollowUpId(null)}
        title={selectedFollowUp ? `Follow-up ${selectedFollowUp.id}` : "Follow-up"}
        description={
          selectedFollowUp
            ? `Due ${formatDate(selectedFollowUp.dueDate)}`
            : undefined
        }
        footer={
          selectedFollowUp && (
            <>
              {selectedFollowUp.status !== "Completed" && (
                <Button
                  size="sm"
                  icon={CheckCircle2}
                  onClick={() => {
                    onCompleteFollowUp(selectedFollowUp.id, selectedFollowUp.patientName);
                    setSelectedFollowUpId(null);
                  }}
                >
                  Mark Completed
                </Button>
              )}
              <Link
                href="/admin/follow-ups"
                className="inline-flex h-8 items-center rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
              >
                Open Follow-ups
              </Link>
            </>
          )
        }
      >
        {selectedFollowUp && (
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => {
                setSelectedFollowUpId(null);
                onOpenPatient?.(selectedFollowUp.patientId);
              }}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4 text-left transition-colors hover:border-[#b9d4c9]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <PatientAvatar name={selectedFollowUp.patientName} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-[#162123]">
                    {selectedFollowUp.patientName}
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] text-[#647175] tabular-nums">
                    {selectedFollowUp.patientId} · {selectedFollowUp.caseId}
                  </p>
                </div>
              </div>
              <StatusBadge status={selectedFollowUp.status} />
            </button>

            <div>
              <p className="text-[12px] font-medium text-[#6d7a7d]">Review purpose</p>
              <p className="mt-1 text-[14px] leading-[1.55] text-[#162123]">
                {selectedFollowUp.purpose}
              </p>
            </div>

            {selectedFollowUp.notes && (
              <div className="border-t border-[#eef1f3] pt-4">
                <p className="text-[12px] font-medium text-[#6d7a7d]">Notes</p>
                <p className="mt-1 text-[13.5px] leading-[1.55] text-[#5c696d]">
                  {selectedFollowUp.notes}
                </p>
              </div>
            )}

            {selectedFollowUp.status !== "Completed" && (
              <div className="space-y-2.5 border-t border-[#eef1f3] pt-4">
                <p className="text-[12.5px] font-semibold text-[#162123]">
                  Reschedule Review Date
                </p>
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <DatePicker
                      value={rescheduleDate}
                      min={todayISO}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={
                      !rescheduleDate || rescheduleDate === selectedFollowUp.dueDate
                    }
                    onClick={() => {
                      onRescheduleFollowUp(
                        selectedFollowUp.id,
                        rescheduleDate,
                        selectedFollowUp.patientName,
                      );
                      setSelectedFollowUpId(null);
                    }}
                  >
                    Move Date
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </SideDrawer>

      {showAllActivity && (
        <AllActivityDrawer
          logs={activityLogs}
          onClose={() => setShowAllActivity(false)}
        />
      )}
    </div>
  );
}
