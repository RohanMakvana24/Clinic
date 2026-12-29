"use client";

import {
  CheckCircle2,
  PhoneCall,
  Receipt,
  Timer,
} from "lucide-react";
import { useState } from "react";
import { Button, FormField, Input, Modal, Textarea } from "@/components/admin/ui";
import { formatElapsedHHMMSS, formatTokenNumber } from "@/lib/admin-queue";
import type { QueueToken } from "@/lib/admin-types";

export type CompleteConsultationChoice = "complete" | "bill" | "next";

type CompleteConsultationModalProps = {
  open: boolean;
  token: QueueToken;
  elapsedSeconds: number;
  todayISO: string;
  hasWaitingNext: boolean;
  onBreak: boolean;
  onClose: () => void;
  onConfirm: (payload: {
    choice: CompleteConsultationChoice;
    remarks: string;
    followUpDate: string;
    durationSeconds: number;
  }) => void;
};

export function CompleteConsultationModal({
  open,
  token,
  elapsedSeconds,
  todayISO,
  hasWaitingNext,
  onBreak,
  onClose,
  onConfirm,
}: CompleteConsultationModalProps) {
  const [remarks, setRemarks] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");

  const handleAction = (choice: CompleteConsultationChoice) => {
    onConfirm({
      choice,
      remarks: remarks.trim(),
      followUpDate: followUpDate.trim(),
      durationSeconds: Math.max(1, elapsedSeconds),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Complete Consultation"
      description={`Confirm completion for Token ${formatTokenNumber(
        token.tokenNumber,
      )} — ${token.patientName}`}
      size="md"
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Receipt}
              onClick={() => handleAction("bill")}
            >
              Complete &amp; Generate Bill
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={PhoneCall}
              disabled={!hasWaitingNext || onBreak}
              onClick={() => handleAction("next")}
            >
              Complete &amp; Call Next
            </Button>
            <Button
              size="sm"
              icon={CheckCircle2}
              onClick={() => handleAction("complete")}
            >
              Save &amp; Complete
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Duration Summary */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#cce4d9] bg-[#edf6f2] px-4 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#046c4b]">
              Consultation Duration
            </p>
            <p className="mt-0.5 truncate text-[12.5px] text-[#35554a]">
              {token.patientName} ({token.patientId})
              {token.appointmentId ? ` · ${token.appointmentId}` : ""}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[22px] font-bold leading-none text-[#046c4b] tabular-nums">
            <Timer className="size-4" aria-hidden="true" />
            {formatElapsedHHMMSS(elapsedSeconds)}
          </span>
        </div>

        <FormField
          label="Doctor Remarks (optional)"
          htmlFor="cc-remarks"
          hint="Saved to the patient's timeline as a doctor note. Existing case drafts remain untouched."
        >
          <Textarea
            id="cc-remarks"
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Brief consultation summary, advice, or follow-up instructions..."
          />
        </FormField>

        <FormField
          label="Next Follow-up Date (optional)"
          htmlFor="cc-followup"
          hint="Automatically creates a pending follow-up reminder for this patient."
        >
          <Input
            id="cc-followup"
            type="date"
            min={todayISO}
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
          />
        </FormField>

        <p className="text-[11.5px] leading-relaxed text-[#647175]">
          Completing this visit updates the live queue, linked appointment status,
          patient visit summary, dashboard counters, and activity history without
          creating duplicate visit records.
        </p>
      </div>
    </Modal>
  );
}
