"use client";

import { AlertTriangle, XCircle } from "lucide-react";
import { useState } from "react";
import {
  Button,
  FormField,
  Input,
  Modal,
  Textarea,
} from "@/components/admin/ui";
import { CANCELLATION_REASON_CATEGORIES } from "@/lib/admin-appointments";
import { formatDate, formatTime } from "@/lib/admin-format";
import type {
  Appointment,
  CancellationReasonCategory,
} from "@/lib/admin-types";

type CancelRejectModalProps = {
  appointment: Appointment;
  mode: "cancel" | "reject";
  onClose: () => void;
  onConfirm: (payload: {
    category: CancellationReasonCategory;
    reasonText: string;
    patientMessage: string;
    internalRemark: string;
  }) => void;
};

export function CancelRejectModal({
  appointment,
  mode,
  onClose,
  onConfirm,
}: CancelRejectModalProps) {
  const [category, setCategory] = useState<CancellationReasonCategory>(
    mode === "reject" ? "Doctor unavailable" : "Patient request",
  );
  const [customReason, setCustomReason] = useState("");
  const [patientMessage, setPatientMessage] = useState("");
  const [internalRemark, setInternalRemark] = useState("");
  const [error, setError] = useState("");

  const isReject = mode === "reject";

  const handleSubmit = () => {
    const trimmedCustom = customReason.trim();
    if (category === "Other" && !trimmedCustom) {
      setError("Please specify a custom reason when selecting Other.");
      return;
    }
    const reasonText =
      category === "Other"
        ? trimmedCustom
        : trimmedCustom
          ? `${category} — ${trimmedCustom}`
          : category;

    onConfirm({
      category,
      reasonText,
      patientMessage:
        patientMessage.trim() ||
        (isReject
          ? `Request could not be accepted: ${reasonText}.`
          : `Appointment cancelled: ${reasonText}.`),
      internalRemark: internalRemark.trim(),
    });
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={
        isReject
          ? `Reject Request ${appointment.id}`
          : `Cancel Appointment ${appointment.id}`
      }
      description={`${appointment.patientName} · ${formatDate(appointment.date)} at ${formatTime(appointment.time)}. The time slot will be released immediately while preserving reference ${appointment.id}.`}
      size="md"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            {isReject ? "Keep Pending" : "Keep Appointment"}
          </Button>
          <Button
            variant="danger"
            size="sm"
            icon={XCircle}
            onClick={handleSubmit}
          >
            {isReject ? "Confirm Rejection" : "Confirm Cancellation"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12px] text-[#92400e]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Slot <strong>{formatTime(appointment.time)}</strong> on{" "}
            <strong>{formatDate(appointment.date)}</strong> will reopen for new
            bookings. Any linked active queue token will be marked Skipped.
          </span>
        </div>

        {/* Required Reason Category */}
        <div className="space-y-2">
          <p className="text-[12.5px] font-semibold text-[#162123]">
            {isReject ? "Rejection Reason" : "Cancellation Reason"}{" "}
            <span className="text-[#d92d20]">*</span>
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CANCELLATION_REASON_CATEGORIES.map((item) => {
              const active = category === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCategory(item);
                    if (error) setError("");
                  }}
                  className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left text-[12px] font-medium transition-colors ${
                    active
                      ? "border-[#dc2626] bg-[#fef2f2] text-[#991b1b]"
                      : "border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#f6f8fa]"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom / Extra Reason */}
        <FormField
          label={
            category === "Other"
              ? "Custom Reason"
              : "Additional Detail (Optional)"
          }
          htmlFor="cancel-custom-reason"
          required={category === "Other"}
          error={error}
        >
          <Input
            id="cancel-custom-reason"
            value={customReason}
            onChange={(e) => {
              setCustomReason(e.target.value);
              if (error) setError("");
            }}
            placeholder={
              category === "Other"
                ? "Enter specific reason…"
                : "Optional brief explanation…"
            }
          />
        </FormField>

        {/* Separated Patient-Visible Message & Internal Remark */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            label="Patient-Visible Message"
            htmlFor="cancel-patient-msg"
            hint="Displayed on the patient's public booking status card."
          >
            <Textarea
              id="cancel-patient-msg"
              rows={2}
              value={patientMessage}
              onChange={(e) => setPatientMessage(e.target.value)}
              placeholder="Optional polite message for the patient…"
            />
          </FormField>

          <FormField
            label="Internal Remarks (Staff Only)"
            htmlFor="cancel-internal-remark"
            hint="Strictly internal — never visible on public website."
          >
            <Textarea
              id="cancel-internal-remark"
              rows={2}
              value={internalRemark}
              onChange={(e) => setInternalRemark(e.target.value)}
              placeholder="Private staff note…"
            />
          </FormField>
        </div>
      </div>
    </Modal>
  );
}
