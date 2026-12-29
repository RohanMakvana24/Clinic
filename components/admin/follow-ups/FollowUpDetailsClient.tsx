"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BellOff,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Lock,
  PhoneCall,
  Printer,
  Stethoscope,
  XCircle,
} from "lucide-react";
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
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import { getFollowUpTimeBadge, getFollowUpWorkflowStatus } from "@/lib/admin-rx";
import { addDaysISO, formatDate } from "@/lib/admin-format";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { getSlotsForDate } from "@/lib/admin-slots";

type Props = {
  id: string;
};

export function FollowUpDetailsClient({ id }: Props) {
  const { state, ready, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [todayISO, setTodayISO] = useState("");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");

  const [bookOpen, setBookOpen] = useState(false);
  const [bookDate, setBookDate] = useState("");
  const [bookTime, setBookTime] = useState("");

  const [contactOpen, setContactOpen] = useState(false);
  const [contactMethod, setContactMethod] = useState<"Phone" | "In Person" | "Note">("Phone");
  const [contactOutcome, setContactOutcome] = useState("");
  const [contactNotes, setContactNotes] = useState("");

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTodayISO(getKolkataDateISO(Date.now()));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const fu = useMemo(
    () => (state?.followUps ?? []).find((f) => f.id === id),
    [state, id],
  );

  const bookSlots = useMemo(
    () => (bookDate && state ? getSlotsForDate(bookDate, state.appointments) : []),
    [bookDate, state],
  );

  if (!ready || !state) {
    return (
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-8 text-center text-[13px] text-[#64747d]">
        Loading follow-up...
      </div>
    );
  }

  if (!fu) {
    return (
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-10">
        <EmptyState
          icon={CalendarClock}
          title="Follow-up not found"
          description="The requested follow-up record could not be located."
          action={
            <Link href="/admin/follow-ups">
              <Button>Back to Follow-ups</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const wf = getFollowUpWorkflowStatus(fu);
  const badge = getFollowUpTimeBadge(fu, todayISO);
  const patient = state.patients.find((p) => p.id === fu.patientId);
  const linkedCase =
    fu.caseId !== "GENERAL"
      ? (state.clinicalCases ?? []).find((c) => c.id === fu.caseId)
      : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        icon={CalendarClock}
        title={`Follow-up ${fu.id}`}
        description={`${fu.patientName} (${fu.patientId}) · Due ${formatDate(fu.dueDate)}${fu.preferredTime ? ` at ${fu.preferredTime}` : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/follow-ups">
              <Button variant="secondary">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            </Link>
            {linkedCase && (
              <Link href={`/admin/cases/${linkedCase.id}/follow-up`}>
                <Button variant="secondary">
                  <Stethoscope className="h-3.5 w-3.5" />
                  Start Follow-up Consultation
                </Button>
              </Link>
            )}
            {!fu.appointmentId && wf !== "Completed" && wf !== "Cancelled" && (
              <Button
                variant="secondary"
                onClick={() => {
                  setBookDate(fu.dueDate);
                  setBookTime("");
                  setBookOpen(true);
                }}
              >
                <CalendarCheck className="h-3.5 w-3.5" />
                Book Appointment
              </Button>
            )}
            {wf !== "Completed" && wf !== "Cancelled" && (
              <Button
                onClick={() => {
                  actions.updateFollowUpWorkflow(fu.id, "Completed");
                  notify(`Marked ${fu.id} Completed.`);
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Complete
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={wf} showDot />
                {badge && <StatusBadge status={badge} />}
                <span className="rounded bg-[#f0f4f5] px-2 py-0.5 text-[11px] font-medium text-[#475861]">
                  {fu.appointmentId ? `Appt: ${fu.appointmentId}` : "Reminder Only"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setNewDate(fu.dueDate);
                    setNewTime(fu.preferredTime ?? "");
                    setRescheduleOpen(true);
                  }}
                >
                  Reschedule
                </Button>
                {wf !== "Missed" && wf !== "Completed" && wf !== "Cancelled" && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      actions.updateFollowUpWorkflow(fu.id, "Missed");
                      notify("Marked follow-up as Missed.");
                    }}
                  >
                    Mark Missed
                  </Button>
                )}
                {wf !== "Cancelled" && wf !== "Completed" && (
                  <Button variant="ghost" onClick={() => setCancelOpen(true)}>
                    <XCircle className="h-3.5 w-3.5 text-red-600" />
                    Cancel
                  </Button>
                )}
                <Button variant="ghost" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-3">
              <div>
                <span className="block text-[10.5px] font-semibold uppercase text-[#64747d]">
                  Patient
                </span>
                <Link
                  href={`/admin/patients/${fu.patientId}`}
                  className="font-bold text-[#0f766e] hover:underline"
                >
                  {fu.patientName}
                </Link>
                {patient && <div className="text-[11.5px] text-[#64747d]">{patient.phone}</div>}
              </div>
              <div>
                <span className="block text-[10.5px] font-semibold uppercase text-[#64747d]">
                  Linked Case
                </span>
                {linkedCase ? (
                  <Link
                    href={`/admin/cases/${linkedCase.id}`}
                    className="font-semibold text-[#0f766e] hover:underline"
                  >
                    {linkedCase.caseNumber}
                  </Link>
                ) : (
                  "—"
                )}
              </div>
              <div>
                <span className="block text-[10.5px] font-semibold uppercase text-[#64747d]">
                  Linked Rx
                </span>
                {fu.prescriptionId ? (
                  <Link
                    href={`/admin/prescriptions/${fu.prescriptionId}`}
                    className="font-semibold text-[#0f766e] hover:underline"
                  >
                    {fu.prescriptionId}
                  </Link>
                ) : (
                  "—"
                )}
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-[#eef2f4] pt-3 text-[13px]">
              <p>
                <strong>Purpose:</strong> {fu.purpose}
              </p>
              {fu.instructions && (
                <p>
                  <strong>Patient Instructions:</strong> {fu.instructions}
                </p>
              )}
              {fu.cancelReason && (
                <p className="text-red-700">
                  <strong>Cancellation Reason:</strong> {fu.cancelReason}
                </p>
              )}
            </div>
          </div>

          {/* Contact Attempts */}
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[14px] font-bold text-[#111e24]">
                Manual Contact Attempts ({fu.contactAttempts?.length ?? 0})
              </h2>
              <Button variant="secondary" onClick={() => setContactOpen(true)}>
                <PhoneCall className="h-3.5 w-3.5" />
                Log Contact
              </Button>
            </div>
            {(fu.contactAttempts ?? []).length === 0 ? (
              <p className="text-[12.5px] text-[#64747d]">No manual contact attempts logged.</p>
            ) : (
              <div className="space-y-2">
                {(fu.contactAttempts ?? []).map((ca) => (
                  <div
                    key={ca.id}
                    className="rounded-[9px] border border-[#dce3e7] bg-[#f8fafb] p-3 text-[12.5px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#111e24]">
                        {ca.method} — {ca.outcome}
                      </span>
                      <span className="text-[11px] text-[#64747d]">
                        {formatDate(ca.at.slice(0, 10))} · {ca.by}
                      </span>
                    </div>
                    {ca.notes && <p className="mt-1 text-[#475861]">{ca.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Activity History */}
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h2 className="mb-3 text-[14px] font-bold text-[#111e24]">Activity History</h2>
            {(fu.activityHistory ?? []).length === 0 ? (
              <p className="text-[12.5px] text-[#64747d]">No activity history recorded yet.</p>
            ) : (
              <ul className="space-y-2 text-[12.5px]">
                {(fu.activityHistory ?? []).map((act) => (
                  <li key={act.id} className="border-l-2 border-[#99ccc6] pl-3">
                    <p className="font-semibold text-[#111e24]">{act.action}</p>
                    <p className="text-[#475861]">{act.details}</p>
                    <p className="text-[11px] text-[#8a979e]">
                      {formatDate(act.at.slice(0, 10))} · {act.by}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right Sidebar: Reminder Controls + Private Internal Remarks */}
        <div className="space-y-4">
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
            <h3 className="mb-2 text-[13.5px] font-bold text-[#111e24]">
              In-App Reminder State
            </h3>
            <p className="mb-3 text-[12px] text-[#64747d]">
              {fu.reminderState?.dismissedAt
                ? "Dismissed from active reminder banner."
                : fu.reminderState?.snoozedUntil
                  ? `Snoozed until ${formatDate(fu.reminderState.snoozedUntil)}.`
                  : fu.reminderState?.readAt
                    ? "Marked as read."
                    : "Active in-app reminder."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  actions.updateFollowUpReminderState(fu.id, {
                    readAt: new Date().toISOString(),
                  });
                  notify("Reminder marked as read.");
                }}
              >
                Mark Read
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const base = todayISO || getKolkataDateISO(Date.now());
                  const tomorrow = addDaysISO(new Date(`${base}T12:00:00`), 1);
                  actions.updateFollowUpReminderState(fu.id, {
                    snoozedUntil: tomorrow,
                  });
                  notify(`Snoozed reminder until ${formatDate(tomorrow)}.`);
                }}
              >
                Snooze 1 Day
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  actions.updateFollowUpReminderState(fu.id, {
                    dismissedAt: new Date().toISOString(),
                  });
                  notify("Reminder dismissed.");
                }}
              >
                <BellOff className="h-3.5 w-3.5" />
                Dismiss
              </Button>
            </div>
          </div>

          <div className="rounded-[14px] border border-[#f1d5a7] bg-[#fffaf0] p-4">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-bold text-[#7c4f0a]">
              <Lock className="h-3.5 w-3.5" />
              Internal Remarks (Private)
            </h3>
            <p className="text-[12.5px] text-[#5e3d0a]">
              {fu.internalRemarks?.trim() || "No internal remarks recorded."}
            </p>
            <p className="mt-2 text-[11px] text-[#9b6c22]">
              Strictly excluded from follow-up slips, printouts, CSV exports, and global search.
            </p>
          </div>
        </div>
      </div>

      {/* Reschedule Modal */}
      <Modal
        open={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        title="Reschedule Follow-up"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRescheduleOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!newDate) return;
                actions.rescheduleFollowUp(fu.id, newDate, newTime || undefined, rescheduleReason);
                setRescheduleOpen(false);
                notify("Follow-up rescheduled.");
              }}
            >
              Save New Date
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="New Date" required>
            <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          </FormField>
          <FormField label="Preferred Time (Optional)">
            <Input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
          </FormField>
          <FormField label="Reason">
            <Textarea
              rows={2}
              value={rescheduleReason}
              onChange={(e) => setRescheduleReason(e.target.value)}
            />
          </FormField>
        </div>
      </Modal>

      {/* Book Appointment Modal */}
      <Modal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Book Clinic Appointment for Follow-up"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setBookOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!bookDate || !bookTime}
              onClick={() => {
                const res = actions.bookAppointmentForFollowUp(fu.id, bookDate, bookTime);
                if (res.ok) {
                  notify(`Booked confirmed appointment ${res.appointmentId}.`);
                  setBookOpen(false);
                } else {
                  notify(res.error, "error");
                }
              }}
            >
              Confirm Booking
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="Date" required>
            <Input
              type="date"
              value={bookDate}
              onChange={(e) => {
                setBookDate(e.target.value);
                setBookTime("");
              }}
            />
          </FormField>
          <FormField label="Available Slot" required>
            <Select value={bookTime} onChange={(e) => setBookTime(e.target.value)}>
              <option value="">Select slot...</option>
              {bookSlots
                .filter((s) => !s.booked && !s.blocked)
                .map((s) => (
                  <option key={s.time} value={s.time}>
                    {s.label} ({s.session})
                  </option>
                ))}
            </Select>
          </FormField>
        </div>
      </Modal>

      {/* Contact Attempt Modal */}
      <Modal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title="Log Manual Contact Attempt"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setContactOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!contactOutcome.trim()) {
                  notify("Enter contact outcome.", "error");
                  return;
                }
                actions.addFollowUpContactAttempt(fu.id, {
                  method: contactMethod,
                  outcome: contactOutcome.trim(),
                  notes: contactNotes.trim() || undefined,
                });
                setContactOpen(false);
                setContactOutcome("");
                setContactNotes("");
                notify("Logged manual contact attempt.");
              }}
            >
              Save
            </Button>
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
              <option value="Note">Note</option>
            </Select>
          </FormField>
          <FormField label="Outcome" required>
            <Input value={contactOutcome} onChange={(e) => setContactOutcome(e.target.value)} />
          </FormField>
          <FormField label="Notes">
            <Textarea rows={2} value={contactNotes} onChange={(e) => setContactNotes(e.target.value)} />
          </FormField>
        </div>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel Follow-up"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelOpen(false)}>
              Back
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                actions.updateFollowUpWorkflow(fu.id, "Cancelled", cancelReason || "Cancelled");
                setCancelOpen(false);
                notify("Follow-up cancelled.");
              }}
            >
              Confirm Cancel
            </Button>
          </div>
        }
      >
        <FormField label="Reason">
          <Textarea
            rows={2}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancellation"
          />
        </FormField>
      </Modal>
    </div>
  );
}
