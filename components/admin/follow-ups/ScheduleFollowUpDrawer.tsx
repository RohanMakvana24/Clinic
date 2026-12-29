"use client";

import { useEffect, useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  FormField,
  Input,
  Select,
  SideDrawer,
  Textarea,
} from "@/components/admin/ui";
import { calculateFollowUpDate } from "@/lib/admin-rx";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { getSlotsForDate } from "@/lib/admin-slots";
import type { FollowUp } from "@/lib/admin-types";

type Props = {
  open: boolean;
  onClose: () => void;
  initialPatientId?: string;
  initialCaseId?: string;
  initialVisitId?: string;
  initialPrescriptionId?: string;
};

export function ScheduleFollowUpDrawer({
  open,
  onClose,
  initialPatientId,
  initialCaseId,
  initialVisitId,
  initialPrescriptionId,
}: Props) {
  const { state, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [todayISO, setTodayISO] = useState("");
  const [patientId, setPatientId] = useState(initialPatientId ?? "");
  const [caseId, setCaseId] = useState(initialCaseId ?? "");
  const [dueDate, setDueDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [purpose, setPurpose] = useState("");
  const [priority, setPriority] = useState<NonNullable<FollowUp["priority"]>>("Normal");
  const [instructions, setInstructions] = useState("");
  const [internalRemarks, setInternalRemarks] = useState("");
  const [bookAppt, setBookAppt] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const iso = getKolkataDateISO(Date.now());
      setTodayISO(iso);
      setDueDate((prev) => prev || calculateFollowUpDate("days", 7, iso));
      if (initialPatientId) setPatientId(initialPatientId);
      if (initialCaseId) setCaseId(initialCaseId);
    }, 0);
    return () => window.clearTimeout(t);
  }, [initialPatientId, initialCaseId, open]);

  const activePatients = useMemo(
    () => (state?.patients ?? []).filter((p) => p.status !== "Archived"),
    [state],
  );

  const patientCases = useMemo(
    () =>
      (state?.clinicalCases ?? []).filter(
        (c) => c.patientId === (patientId || activePatients[0]?.id),
      ),
    [state, patientId, activePatients],
  );

  const slots = useMemo(
    () => (dueDate && state ? getSlotsForDate(dueDate, state.appointments) : []),
    [dueDate, state],
  );

  function applyOffset(mode: "days" | "weeks" | "months", value: number) {
    const base = todayISO || dueDate || "2026-01-01";
    setDueDate(calculateFollowUpDate(mode, value, base));
    setPreferredTime("");
  }

  function handleSave() {
    const chosenPatient = patientId || activePatients[0]?.id;
    if (!chosenPatient) {
      notify("Select a patient.", "error");
      return;
    }
    if (!dueDate) {
      notify("Choose a follow-up date.", "error");
      return;
    }
    if (!purpose.trim()) {
      notify("Enter a follow-up purpose / reason.", "error");
      return;
    }
    const { followUp, appointmentId } = actions.scheduleFollowUp({
      patientId: chosenPatient,
      caseId: caseId || patientCases[0]?.id || undefined,
      visitId: initialVisitId,
      prescriptionId: initialPrescriptionId,
      dueDate,
      preferredTime: preferredTime || undefined,
      purpose,
      priority,
      instructions,
      internalRemarks,
      bookAppointment: bookAppt && Boolean(preferredTime),
    });
    notify(
      appointmentId
        ? `Scheduled ${followUp.id} with confirmed appointment ${appointmentId}.`
        : `Scheduled reminder-only follow-up ${followUp.id}.`,
    );
    setPurpose("");
    setInstructions("");
    setInternalRemarks("");
    setPreferredTime("");
    setBookAppt(false);
    onClose();
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Schedule Follow-up"
      description="Create a follow-up reminder and optionally reserve an available clinic appointment slot."
      widthClass="max-w-md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save Follow-up</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <FormField label="Patient" required>
          <Select
            value={patientId || activePatients[0]?.id || ""}
            onChange={(e) => {
              setPatientId(e.target.value);
              setCaseId("");
            }}
          >
            {activePatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.id})
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Linked Case (Optional)">
          <Select value={caseId} onChange={(e) => setCaseId(e.target.value)}>
            <option value="">General / No specific case</option>
            {patientCases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseNumber} — {c.primaryComplaint || c.category}
              </option>
            ))}
          </Select>
        </FormField>

        <div>
          <span className="mb-1.5 block text-[12px] font-semibold text-[#33464f]">
            Quick Date Calculator
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "+3 days", mode: "days" as const, val: 3 },
              { label: "+7 days", mode: "days" as const, val: 7 },
              { label: "+14 days", mode: "days" as const, val: 14 },
              { label: "+1 month", mode: "months" as const, val: 1 },
              { label: "+3 months", mode: "months" as const, val: 3 },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => applyOffset(q.mode, q.val)}
                className="rounded-md border border-[#dce3e7] bg-[#f8fafb] px-2.5 py-1 text-[11.5px] font-semibold text-[#33464f] hover:border-[#0f766e] hover:bg-[#e7f4f2] hover:text-[#0c4f49]"
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Due Date" required>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                setPreferredTime("");
              }}
            />
          </FormField>
          <FormField label="Priority">
            <Select
              value={priority}
              onChange={(e) =>
                setPriority(e.target.value as NonNullable<FollowUp["priority"]>)
              }
            >
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </Select>
          </FormField>
        </div>

        <FormField label="Clinic Slot (Optional)">
          <Select
            value={preferredTime}
            onChange={(e) => setPreferredTime(e.target.value)}
          >
            <option value="">No slot (Reminder only)</option>
            {slots
              .filter((s) => !s.booked && !s.blocked)
              .map((s) => (
                <option key={s.time} value={s.time}>
                  {s.label} ({s.session})
                </option>
              ))}
          </Select>
        </FormField>

        <label className="flex cursor-pointer items-center gap-2 rounded-[9px] border border-[#dce3e7] bg-[#f8fafb] px-3 py-2 text-[12.5px] text-[#33464f]">
          <input
            type="checkbox"
            disabled={!preferredTime}
            checked={bookAppt && Boolean(preferredTime)}
            onChange={(e) => setBookAppt(e.target.checked)}
            className="h-4 w-4 rounded text-[#0f766e]"
          />
          Create confirmed appointment for selected slot
        </label>

        <FormField label="Reason / Purpose" required>
          <Input
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="e.g. Symptom progress review"
          />
        </FormField>

        <FormField label="Patient-Visible Instructions">
          <Textarea
            rows={2}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Shown on follow-up slip"
          />
        </FormField>

        <FormField label="Internal Remarks (Private — Never Printed)">
          <Textarea
            rows={2}
            value={internalRemarks}
            onChange={(e) => setInternalRemarks(e.target.value)}
            placeholder="Strictly private staff note"
          />
        </FormField>
      </div>
    </SideDrawer>
  );
}
