"use client";

import { formatDate, formatTime } from "@/lib/admin-format";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import { formatDurationLabel, formatTokenNumber, getKolkataDateISO } from "@/lib/admin-queue";
import type { QueueToken } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";
import { ClinicLogoMark } from "../PrintPrimitives";

/**
 * Reusable Queue Token Slip Template for 80mm thermal roll and A6 paper.
 * Strictly privacy-safe: never renders medical notes, diagnoses, or internal remarks.
 */
export function TokenSlipTemplate({
  token,
  positionAtIssue,
  estimatedWaitMins,
  config,
}: {
  token: QueueToken;
  positionAtIssue?: number | null;
  estimatedWaitMins?: number | null;
  config: PrintTemplateConfig;
}) {
  const isThermal = config.paperSize === "THERMAL_80";
  const mono = isThermal || config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";
  const tokenLabel = formatTokenNumber(token.tokenNumber);
  const displayDate = token.dateISO ?? getKolkataDateISO();
  const displayPos = positionAtIssue ?? token.positionAtIssue ?? null;
  const displayWait = estimatedWaitMins ?? token.estimatedWaitAtIssueMins ?? null;

  return (
    <div
      data-mono={mono} className="clinic-document mx-auto w-full text-[#111111]"
      style={{
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
        fontSize: isThermal ? "10.5px" : "11.5px",
      }}
    >
      {/* Verified Clinic Header */}
      {config.prePrintedLetterhead ? (
        <div style={{ height: `${Math.max(0, config.prePrintedHeaderMm)}mm` }} />
      ) : (
        config.showLetterhead && (
          <div
            className="border-b-2 pb-2 text-center"
            style={{ borderColor: accent }}
          >
            {config.showLogo && (
              <div className="mb-1 flex justify-center">
                <ClinicLogoMark size={isThermal ? 26 : 32} monochrome={mono} />
              </div>
            )}
            <h2
              className="font-bold leading-tight tracking-[-0.02em]"
              style={{ color: accent, fontSize: isThermal ? "14.5px" : "17px" }}
            >
              Aastha Clinic
              <span
                className="ml-1.5 font-semibold opacity-85"
                style={{
                  fontFamily: "var(--font-anek-gujarati-brand), sans-serif",
                  fontSize: isThermal ? "11.5px" : "13px",
                }}
              >
                આસ્થા ક્લીનીક
              </span>
            </h2>
            <p className="mt-0.5 text-[9.5px] font-medium text-[#444444]">
              {clinic.doctor}, {clinic.degree}
            </p>
            {!isThermal && (
              <p className="mt-0.5 text-[8.5px] text-[#555555]">
                {clinic.address}
              </p>
            )}
          </div>
        )
      )}

      {/* Prominent Token Number Block */}
      <div
        className="clinic-print-meta my-3 rounded-lg border-2 px-3 py-3 text-center"
        style={{
          borderColor: accent,
          backgroundColor: mono ? "#ffffff" : "#edf6f2",
        }}
      >
        <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#444444]">
          OPD Queue Token
        </p>
        <p
          className="mt-1 font-mono font-bold leading-none tracking-[0.04em] tabular-nums"
          style={{
            color: accent,
            fontSize: isThermal ? "42px" : "48px",
          }}
        >
          {tokenLabel}
        </p>
        <p className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-wide text-[#222222]">
          {token.session} Session ·{" "}
          {token.priority === "Urgent" || token.priority === "Priority"
            ? "Priority"
            : "Normal"}
        </p>
      </div>

      {/* Non-sensitive Token Metadata */}
      <dl className="space-y-1.5 border-y border-dashed border-[#666666] py-2.5 text-[10.5px]">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Date</dt>
          <dd className="text-right font-semibold tabular-nums">
            {formatDate(displayDate)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Check-in Time</dt>
          <dd className="text-right font-semibold tabular-nums">
            {formatTime(token.checkedInAt)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Doctor</dt>
          <dd className="text-right font-semibold">
            {token.doctorName || clinic.doctor}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Patient ID</dt>
          <dd className="font-mono font-semibold tabular-nums">
            {token.patientId}
          </dd>
        </div>
        {token.appointmentId && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-[#555555]">Appointment Ref</dt>
            <dd className="font-mono font-semibold tabular-nums">
              {token.appointmentId}
            </dd>
          </div>
        )}
        {displayPos !== null && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-[#555555]">Queue Position</dt>
            <dd className="text-right font-bold tabular-nums">#{displayPos}</dd>
          </div>
        )}
        {displayWait !== null && (
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-[#555555]">Estimated Wait</dt>
            <dd className="text-right font-bold tabular-nums">
              ~{formatDurationLabel(displayWait)} (est.)
            </dd>
          </div>
        )}
      </dl>

      {/* Waiting Instruction */}
      <div className="mt-3 rounded border border-[#d5dcdf] bg-[#f8faf9] px-2.5 py-2 text-center">
        <p className="text-[10.5px] font-bold text-[#111111]">
          Please wait for your token to be called
        </p>
        <p className="mt-0.5 text-[8.5px] text-[#555555]">
          Estimated wait time is indicative and may vary by consultation duration.
        </p>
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
