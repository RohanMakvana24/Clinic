"use client";

import { formatDate, formatINR, formatTime } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import type { Appointment, Invoice, Patient, QueueToken } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";
import { Barcode128 } from "../BarcodeSvg";
import { ClinicLogoMark } from "../PrintPrimitives";

export function RegistrationSlipTemplate({
  patient,
  appointment,
  queueToken,
  latestInvoice,
  config,
}: {
  patient: Patient;
  appointment?: Appointment | null;
  queueToken?: QueueToken | null;
  latestInvoice?: Invoice | null;
  config: PrintTemplateConfig;
}) {
  const isThermal = config.paperSize === "THERMAL_80";
  const mono = isThermal || config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";

  const fee = latestInvoice?.totalAmount ?? appointment?.fee ?? patient.initialFee;
  const paymentStatus = latestInvoice?.status ?? null;

  return (
    <div
      className="mx-auto w-full text-[#111111]"
      style={{
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
        fontSize: isThermal ? "10.5px" : "12px",
      }}
    >
      {/* Header */}
      {config.prePrintedLetterhead ? (
        <div style={{ height: `${Math.max(0, config.prePrintedHeaderMm)}mm` }} />
      ) : (
        config.showLetterhead && (
          <div
            className={`border-b-2 pb-2.5 text-center`}
            style={{ borderColor: accent }}
          >
            {config.showLogo && (
              <div className="mb-1 flex justify-center">
                <ClinicLogoMark size={isThermal ? 26 : 34} monochrome={mono} />
              </div>
            )}
            <h2
              className="font-bold leading-tight tracking-[-0.02em]"
              style={{ color: accent, fontSize: isThermal ? "14px" : "18px" }}
            >
              Aastha Clinic
            </h2>
            <p className="text-[10px] font-medium text-[#333333]">
              {clinic.doctor}, {clinic.degree}
            </p>
            <p className="mt-0.5 text-[9px] leading-snug text-[#444444]">
              {clinic.address}
            </p>
            {clinic.phone && (
              <p className="text-[9px] font-medium">Tel: {clinic.phone}</p>
            )}
          </div>
        )
      )}

      {/* Title & Token Banner */}
      <div className="my-2.5 flex items-center justify-between gap-2 border-b border-dashed border-[#666666] pb-2">
        <div>
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#333333]">
            Patient Registration Slip
          </p>
          <p className="mt-0.5 text-[9.5px] text-[#555555] tabular-nums">
            {formatDate(patient.createdAt)}
            {patient.registrationTime ? ` · ${formatTime(patient.registrationTime)}` : ""}
          </p>
        </div>
        {queueToken && (
          <div
            className="rounded border-2 px-2 py-0.5 text-center"
            style={{ borderColor: accent }}
          >
            <span className="block text-[7.5px] font-semibold uppercase tracking-wider">
              Token
            </span>
            <span className="font-mono text-[15px] font-bold leading-none tabular-nums">
              #{String(queueToken.tokenNumber).padStart(2, "0")}
            </span>
          </div>
        )}
      </div>

      {/* Patient Details */}
      <dl className="space-y-1.5 text-[11px]">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Patient ID</dt>
          <dd className="font-mono text-[12px] font-bold tabular-nums">
            {patient.id}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Patient Name</dt>
          <dd className="text-right font-bold">
            {[patient.title, patient.name].filter(Boolean).join(" ")}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Age / Gender</dt>
          <dd className="text-right">
            {formatPatientAge(patient.age, patient.ageUnit, patient.ageIsApprox)} ·{" "}
            {patient.gender}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Mobile</dt>
          <dd className="font-mono tabular-nums">{patient.phone}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-[#555555]">Assigned Doctor</dt>
          <dd className="text-right font-medium">
            {patient.assignedDoctor || clinic.doctor}
          </dd>
        </div>

        {appointment && (
          <>
            <div className="border-t border-dashed border-[#999999] pt-1.5" />
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#555555]">Appointment</dt>
              <dd className="text-right font-semibold tabular-nums">
                {formatDate(appointment.date)} · {formatTime(appointment.time)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-[#555555]">Visit Type</dt>
              <dd className="text-right">
                {appointment.type} ({appointment.mode})
              </dd>
            </div>
          </>
        )}

        {(typeof fee === "number" && fee > 0) || paymentStatus ? (
          <>
            <div className="border-t border-dashed border-[#999999] pt-1.5" />
            {typeof fee === "number" && fee > 0 && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#555555]">Registration / Visit Fee</dt>
                <dd className="font-mono font-bold tabular-nums">
                  {formatINR(fee)}
                </dd>
              </div>
            )}
            {paymentStatus && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[#555555]">Payment Status</dt>
                <dd className="font-semibold uppercase tracking-wide text-[10px]">
                  {paymentStatus}
                </dd>
              </div>
            )}
          </>
        ) : null}
      </dl>

      {/* Real Code 128 Barcode */}
      <div className="mt-3 flex flex-col items-center border-t border-dashed border-[#666666] pt-2.5">
        <Barcode128
          value={patient.id}
          height={isThermal ? 30 : 38}
          width={isThermal ? 1.5 : 1.7}
          fontSize={10}
        />
      </div>

      {/* Footer */}
      {config.prePrintedLetterhead ? (
        <div style={{ height: `${Math.max(0, config.prePrintedFooterMm)}mm` }} />
      ) : (
        <p className="mt-2.5 text-center text-[9px] text-[#555555]">
          {config.footerText}
        </p>
      )}
    </div>
  );
}
