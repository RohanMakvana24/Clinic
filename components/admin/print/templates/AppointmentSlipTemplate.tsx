"use client";

import { formatDate, formatTime } from "@/lib/admin-format";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import type { Appointment } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";
import { QrCodeImage } from "../BarcodeSvg";
import { ClinicLogoMark } from "../PrintPrimitives";

/**
 * Reusable Appointment Slip Template supporting:
 * - Appointment Request Slip
 * - Confirmed Appointment Slip
 * - A5 Appointment Slip (via config.paperSize = "A5")
 * - 80mm Thermal Appointment Slip (via config.paperSize = "THERMAL_80")
 *
 * Strictly privacy-safe: never renders private medical notes or internal remarks.
 * QR code encodes ONLY the appointment reference ID.
 */
export function AppointmentSlipTemplate({
  appointment,
  tokenNumber,
  variant = "confirmed",
  config,
}: {
  appointment: Appointment;
  tokenNumber?: number | null;
  variant?: "request" | "confirmed";
  config: PrintTemplateConfig;
}) {
  const isThermal = config.paperSize === "THERMAL_80";
  const mono = isThermal || config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";
  const isRequest =
    variant === "request" ||
    appointment.status === "Requested" ||
    appointment.status === "Scheduled";

  const hasLinkedPatientId =
    Boolean(appointment.patientId) && appointment.patientId !== "PENDING";
  const wasRescheduled = Boolean(
    appointment.originalDate &&
      appointment.originalTime &&
      (appointment.originalDate !== appointment.date ||
        appointment.originalTime.slice(0, 5) !== appointment.time.slice(0, 5)),
  );
  const visitTypeLabel =
    appointment.type === "New Consultation" ? "New Visit" : appointment.type;

  const statusHeading = isRequest
    ? "Appointment Request Slip"
    : "Confirmed Appointment Slip";

  return (
    <div
      className="mx-auto w-full text-[#111111]"
      style={{
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
        fontSize: isThermal ? "10.5px" : "12px",
      }}
    >
      {/* Verified Clinic Header */}
      {config.prePrintedLetterhead ? (
        <div style={{ height: `${Math.max(0, config.prePrintedHeaderMm)}mm` }} />
      ) : (
        config.showLetterhead && (
          <div
            className="border-b-2 pb-2.5 text-center"
            style={{ borderColor: accent }}
          >
            {config.showLogo && (
              <div className="mb-1 flex justify-center">
                <ClinicLogoMark size={isThermal ? 28 : 38} monochrome={mono} />
              </div>
            )}
            <h2
              className="font-bold leading-tight tracking-[-0.02em]"
              style={{ color: accent, fontSize: isThermal ? "14.5px" : "19px" }}
            >
              Aastha Clinic
              <span
                className="ml-1.5 font-semibold opacity-85"
                style={{
                  fontFamily: "var(--font-anek-gujarati-brand), sans-serif",
                  fontSize: isThermal ? "11.5px" : "14px",
                }}
              >
                આસ્થા ક્લીનીક
              </span>
            </h2>
            <p className="mt-0.5 text-[10.5px] font-semibold text-[#222222]">
              {clinic.doctor}, {clinic.degree}
            </p>
            <p className="mt-0.5 text-[9.5px] leading-snug text-[#444444]">
              {clinic.address}
            </p>
            <p className="mt-0.5 text-[9px] text-[#555555]">
              {clinic.weekdays} | {clinic.sunday}
            </p>
            {clinic.phone && (
              <p className="mt-0.5 text-[9.5px] font-semibold text-[#222222]">
                Tel: {clinic.phone}
              </p>
            )}
          </div>
        )
      )}

      {/* Title, Status & Token Banner */}
      <div className="my-2.5 flex items-center justify-between gap-2 border-b border-dashed border-[#666666] pb-2.5">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#222222]">
            {statusHeading}
          </p>
          <p className="mt-1 inline-block rounded border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide"
             style={{
               borderColor: accent,
               color: mono ? "#111111" : isRequest ? "#92400e" : "#046c4b",
               backgroundColor: mono
                 ? "#ffffff"
                 : isRequest
                   ? "#fffbeb"
                   : "#edf6f2",
             }}>
            Status: {appointment.status}
          </p>
        </div>

        {tokenNumber !== null && tokenNumber !== undefined && (
          <div
            className="shrink-0 rounded border-2 px-2.5 py-1 text-center"
            style={{ borderColor: accent }}
          >
            <span className="block text-[7.5px] font-bold uppercase tracking-wider">
              Token
            </span>
            <span className="font-mono text-[16px] font-bold leading-none tabular-nums">
              #{String(tokenNumber).padStart(2, "0")}
            </span>
          </div>
        )}
      </div>

      {/* Key Appointment Fields (No Private Medical Notes) */}
      <dl className="space-y-1.5 text-[11px]">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Appointment Ref</dt>
          <dd
            className="font-mono text-[12.5px] font-bold tabular-nums"
            style={{ color: accent }}
          >
            {appointment.id}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Patient Name</dt>
          <dd className="text-right font-bold">{appointment.patientName}</dd>
        </div>
        {hasLinkedPatientId && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-[#555555]">Patient ID</dt>
            <dd className="font-mono font-semibold tabular-nums">
              {appointment.patientId}
            </dd>
          </div>
        )}
        <div className="border-t border-dashed border-[#bbbbbb] pt-1.5" />
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Date</dt>
          <dd className="text-right font-bold tabular-nums">
            {formatDate(appointment.date)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Time</dt>
          <dd className="text-right font-bold tabular-nums">
            {formatTime(appointment.time)}
          </dd>
        </div>
        {wasRescheduled && appointment.originalDate && appointment.originalTime && (
          <div className="flex items-baseline justify-between gap-2 text-[9.5px] text-[#555555]">
            <dt>Previously Requested</dt>
            <dd className="text-right line-through tabular-nums">
              {formatDate(appointment.originalDate)} ·{" "}
              {formatTime(appointment.originalTime)}
            </dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Visit Type</dt>
          <dd className="text-right font-medium">{visitTypeLabel}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Doctor</dt>
          <dd className="text-right font-medium">
            {appointment.doctorName || clinic.doctor}
          </dd>
        </div>
      </dl>

      {/* QR Code — Strictly ONLY the Appointment Reference ID */}
      <div className="mt-3 flex flex-col items-center gap-1 border-t border-dashed border-[#666666] pt-3">
        <QrCodeImage
          value={appointment.id}
          sizePx={isThermal ? 86 : 102}
        />
        <p className="font-mono text-[10px] font-bold tracking-wider text-[#222222]">
          {appointment.id}
        </p>
        <p className="text-[8.5px] text-[#555555]">
          Show this reference at the clinic reception desk
        </p>
      </div>

      {/* Patient-Visible Message (if present and safe) */}
      {appointment.patientMessage && (
        <div
          className="mt-2.5 rounded border border-dashed px-2.5 py-1.5 text-[9.5px] leading-snug text-[#222222]"
          style={{ borderColor: accent }}
        >
          <strong>Note:</strong> {appointment.patientMessage}
        </div>
      )}

      {/* Arrival Instructions */}
      <div className="mt-2.5 rounded border border-[#d5dcdf] bg-[#f8faf9] px-2.5 py-2 text-[9.5px] leading-snug text-[#333333]">
        <p className="font-bold uppercase tracking-wide text-[#222222]">
          Arrival Instructions
        </p>
        <ul className="mt-1 list-disc space-y-0.5 pl-3.5">
          <li>
            {isRequest
              ? "This is a pending request. Please wait for clinic confirmation before visiting."
              : "Please arrive 10 minutes before your scheduled appointment time."}
          </li>
          <li>Carry previous prescriptions or medical reports, if any.</li>
          <li>Please inform reception if you need to reschedule or cancel.</li>
        </ul>
      </div>

      {/* Footer */}
      {config.prePrintedLetterhead ? (
        <div style={{ height: `${Math.max(0, config.prePrintedFooterMm)}mm` }} />
      ) : (
        <p className="mt-2.5 text-center text-[8.5px] text-[#666666]">
          {config.footerText}
        </p>
      )}
    </div>
  );
}
