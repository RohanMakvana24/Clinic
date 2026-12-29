"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPenLine,
  PhoneCall,
  Printer,
  Receipt,
  Save,
} from "lucide-react";
import { Button, Modal } from "@/components/admin/ui";
import type { ConsultationVisit } from "@/lib/admin-case-types";
import { getEssentialCompletionWarnings } from "@/lib/admin-cases";

export type CompletionActionMode =
  | "complete"
  | "complete-rx"
  | "complete-bill"
  | "complete-print"
  | "complete-next";

export function CompleteCaseModal({
  open,
  visit,
  hasNextWaitingToken,
  onClose,
  onSaveDraft,
  onConfirm,
}: {
  open: boolean;
  visit: ConsultationVisit;
  hasNextWaitingToken: boolean;
  onClose: () => void;
  onSaveDraft: () => void;
  onConfirm: (action: CompletionActionMode) => void;
}) {
  const warnings = getEssentialCompletionWarnings(visit);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Review & Complete Consultation"
      size="md"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Return to Editing
            </Button>
            <Button variant="outline" size="sm" icon={Save} onClick={onSaveDraft}>
              Save Draft
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              onClick={() => onConfirm("complete-print")}
            >
              Complete & Print
            </Button>
            <Button
              size="sm"
              icon={CheckCircle2}
              onClick={() => onConfirm("complete")}
            >
              Complete Consultation
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-[13px]">
        <div className="rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
          <p className="font-mono text-[11.5px] font-semibold text-[#046c4b]">
            {visit.caseNumber} · Visit #{visit.visitNumber}
          </p>
          <p className="mt-0.5 text-[14.5px] font-semibold text-[#162123]">
            {visit.patientName} ({visit.patientId})
          </p>
          <p className="mt-0.5 text-[12px] text-[#5c696d]">
            {visit.mode} · {visit.visitType} · {visit.assignedDoctor}
          </p>
        </div>

        {warnings.length > 0 ? (
          <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3.5">
            <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#92400e]">
              <AlertTriangle className="size-4 shrink-0" />
              Essential Fields Incomplete
            </p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[12px] text-[#a16207]">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <p className="mt-2 text-[11.5px] text-[#92400e]">
              Optional sections (past history, homeopathy, vitals) are never required.
              You can return to edit or proceed if clinically appropriate.
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-[#cce4d9] bg-[#edf6f2] p-3 text-[12.5px] font-medium text-[#046c4b]">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>Essential clinical fields look complete. Ready to finalize.</span>
          </div>
        )}

        <div className="space-y-2 border-t border-[#eef1f3] pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
            Quick Post-Completion Workflows
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              variant="outline"
              size="sm"
              icon={ClipboardPenLine}
              onClick={() => onConfirm("complete-rx")}
              className="justify-start"
            >
              Complete & Create Rx
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Receipt}
              onClick={() => onConfirm("complete-bill")}
              className="justify-start"
            >
              Complete & Bill
            </Button>
            {hasNextWaitingToken && (
              <Button
                variant="outline"
                size="sm"
                icon={PhoneCall}
                onClick={() => onConfirm("complete-next")}
                className="justify-start sm:col-span-2"
              >
                Complete & Call Next Waiting Patient
              </Button>
            )}
          </div>
          <p className="text-[11px] text-[#7a878a]">
            Completing updates the linked queue token, appointment, vitals, and follow-up
            once — it never creates invoices or payments automatically.
          </p>
        </div>
      </div>
    </Modal>
  );
}
