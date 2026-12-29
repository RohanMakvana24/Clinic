"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Printer, Receipt, Stethoscope } from "lucide-react";
import { Button, Modal } from "@/components/admin/ui";
import {
  formatItemDuration,
  formatItemInstructionsSummary,
  validateRxForFinalization,
} from "@/lib/admin-rx";
import type { DigitalPrescription } from "@/lib/admin-rx-types";
import type { Patient } from "@/lib/admin-types";
import { formatDate } from "@/lib/admin-format";

type Props = {
  open: boolean;
  onClose: () => void;
  rx: DigitalPrescription;
  patient?: Patient;
  onSaveDraft: () => void;
  onFinalize: (after: "stay" | "print" | "bill" | "desk") => void;
  showReturnToDesk?: boolean;
};

export function RxReviewModal({
  open,
  onClose,
  rx,
  patient,
  onSaveDraft,
  onFinalize,
  showReturnToDesk,
}: Props) {
  const { blockingErrors, reviewWarnings } = validateRxForFinalization(rx);
  const canFinalize = blockingErrors.length === 0;
  const allergies = patient?.allergies?.trim();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Review & Finalize Prescription"
      description="Confirm patient identity, recorded allergies, medicines, and follow-up details before finalizing."
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose}>
              Return to Edit
            </Button>
            <Button variant="ghost" onClick={onSaveDraft}>
              Save Draft
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!canFinalize} variant="secondary" onClick={() => onFinalize("print")}>
              <Printer className="h-3.5 w-3.5" />
              Finalize & Print
            </Button>
            <Button disabled={!canFinalize} variant="secondary" onClick={() => onFinalize("bill")}>
              <Receipt className="h-3.5 w-3.5" />
              Finalize & Bill
            </Button>
            {showReturnToDesk && (
              <Button disabled={!canFinalize} variant="secondary" onClick={() => onFinalize("desk")}>
                <Stethoscope className="h-3.5 w-3.5" />
                Finalize & Return
              </Button>
            )}
            <Button disabled={!canFinalize} onClick={() => onFinalize("stay")}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Finalize
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Patient Summary + Allergies */}
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-[12px] border border-[#dce3e7] bg-[#f8fafb] p-3.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64747d]">
              Patient & Reference
            </p>
            <p className="mt-0.5 text-[15px] font-bold text-[#111e24]">
              {rx.patientName}{" "}
              <span className="text-[13px] font-normal text-[#475861]">
                ({rx.patientId})
              </span>
            </p>
            <p className="mt-0.5 text-[12px] text-[#475861]">
              {rx.prescriptionNumber} · {formatDate(rx.date)} · {rx.category} · {rx.printLanguage}
            </p>
          </div>
          <div
            className={`rounded-[9px] border px-3 py-2 text-[12px] ${
              allergies
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-[#dce3e7] bg-white text-[#475861]"
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider">Allergies</p>
            <p className="font-semibold">
              {allergies || "Allergy information not recorded."}
            </p>
          </div>
        </div>

        {/* Blocking Errors */}
        {blockingErrors.length > 0 && (
          <div className="rounded-[12px] border border-red-200 bg-red-50 p-3.5">
            <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-red-800">
              <AlertCircle className="h-4 w-4" />
              Fix before finalizing ({blockingErrors.length})
            </p>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-[12px] text-red-700">
              {blockingErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Manual Review Warnings */}
        {reviewWarnings.length > 0 && (
          <div className="rounded-[12px] border border-amber-200 bg-amber-50 p-3.5">
            <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-amber-900">
              <AlertTriangle className="h-4 w-4" />
              Manual review flags ({reviewWarnings.length})
            </p>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-[12px] text-amber-800">
              {reviewWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Medicines Review Table */}
        <div>
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#475861]">
            Medicines ({rx.items.length})
          </p>
          <div className="overflow-x-auto rounded-[10px] border border-[#dce3e7]">
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-[#f5f8f9] text-[10.5px] font-bold uppercase tracking-wider text-[#64747d]">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Medicine</th>
                  <th className="px-3 py-2">Strength / Potency</th>
                  <th className="px-3 py-2">Instructions</th>
                  <th className="px-3 py-2 text-right">Duration</th>
                </tr>
              </thead>
              <tbody>
                {rx.items.map((item, idx) => (
                  <tr key={item.id} className="border-t border-[#e5e9ec]">
                    <td className="px-3 py-2 text-[#64747d]">{idx + 1}</td>
                    <td className="px-3 py-2 font-semibold text-[#111e24]">
                      {item.medicineName || <span className="text-red-600">(Empty)</span>}
                      <span className="block text-[11px] font-normal text-[#64747d]">
                        {item.formulation}
                      </span>
                    </td>
                    <td className="px-3 py-2">{item.strengthOrPotency || "—"}</td>
                    <td className="px-3 py-2 text-[#33464f]">
                      {formatItemInstructionsSummary(item)}
                    </td>
                    <td className="px-3 py-2 text-right">{formatItemDuration(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Follow-up Summary */}
        {rx.followUpPlan.mode !== "none" && rx.followUpPlan.date && (
          <div className="rounded-[10px] border border-[#cce5e2] bg-[#f1f9f8] px-3.5 py-2.5 text-[12.5px] text-[#0c4f49]">
            <span className="font-bold">Scheduled Follow-up: </span>
            {formatDate(rx.followUpPlan.date)}
            {rx.followUpPlan.time ? ` at ${rx.followUpPlan.time}` : ""}
            {rx.followUpPlan.bookAppointment && rx.followUpPlan.time
              ? " (Confirmed appointment will be created)"
              : " (Reminder only)"}
          </div>
        )}
      </div>
    </Modal>
  );
}
