"use client";

import "../print/clinical-print.css";
import Image from "next/image";
import { Moon, Sun, Sunrise, Sunset } from "lucide-react";
import {
  formatItemDuration,
  formatStructuredTiming,
  hasStructuredTimingValues,
  MULTILINGUAL_LABELS,
  translateRelationLabel,
} from "@/lib/admin-rx";
import type {
  DigitalPrescription,
  InstructionLanguage,
  PrescriptionPrintSettings,
  RxLineItem,
} from "@/lib/admin-rx-types";
import { formatDate } from "@/lib/admin-format";
import type { Doctor, Patient } from "@/lib/admin-types";

type Props = {
  rx: DigitalPrescription;
  patient?: Patient;
  doctor: Doctor;
  settings: PrescriptionPrintSettings;
  showDraftBadge?: boolean;
  showDemoFooter?: boolean;
  mode?: "prescription" | "instruction-sheet";
};

function getFontScaleClass(scale: PrescriptionPrintSettings["fontScale"]): string {
  if (scale === "compact") return "text-[11px]";
  if (scale === "large") return "text-[14px]";
  return "text-[12.5px]";
}

function getRowPaddingClass(spacing: PrescriptionPrintSettings["rowSpacing"]): string {
  if (spacing === "compact") return "py-1.5";
  if (spacing === "relaxed") return "py-3.5";
  return "py-2.5";
}

function renderItemInstructions(item: RxLineItem, printLang: InstructionLanguage) {
  const lang = item.instructionLanguage || printLang;
  const struct = formatStructuredTiming(item.structuredTiming, lang);
  const rel = translateRelationLabel(item.timingRelation, lang);
  return (
    <div className="space-y-0.5">
      {struct && <div className="font-medium text-[#111e24]">{struct}</div>}
      {item.frequency?.trim() && (
        <div className="text-[#33464f]">{item.frequency.trim()}</div>
      )}
      {rel && <div className="text-[#475861]">{rel}</div>}
      {item.customInstructions?.trim() && (
        <div className="text-[#33464f]">{item.customInstructions.trim()}</div>
      )}
      {item.repetitionInstructions?.trim() && (
        <div className="italic text-[#475861]">{item.repetitionInstructions.trim()}</div>
      )}
      {item.remarks?.trim() && (
        <div className="text-[10.5px] text-[#64747d]">{item.remarks.trim()}</div>
      )}
    </div>
  );
}

export function RxPreviewSheet({
  rx,
  patient,
  doctor,
  settings,
  showDraftBadge = true,
  showDemoFooter = true,
  mode = "prescription",
}: Props) {
  const lang =
    settings.templateId === "multilingual"
      ? rx.printLanguage
      : settings.language || rx.printLanguage;
  const labels = MULTILINGUAL_LABELS[lang];
  const isA5 = settings.paperSize === "A5" || settings.templateId === "compact-a5";
  const isHomeopathy = settings.templateId === "homeopathy" || rx.category === "Homeopathy";
  const isBlank = settings.templateId === "blank-rx";
  const isPrePrinted = settings.templateId === "pre-printed" || settings.prePrintedLetterhead;
  const mono = settings.monochrome;
  const accentText = mono ? "text-black" : "text-[#0c4f49]";
  const accentBorder = mono ? "border-black" : "border-[#0f766e]";
  const accentBg = mono ? "bg-neutral-100" : "bg-[#f0f7f6]";
  const fontScale = getFontScaleClass(settings.fontScale);
  const rowPad = getRowPaddingClass(settings.rowSpacing);

  const ageGender = patient
    ? `${patient.age} yrs / ${patient.gender}`
    : "—";

  const alignClass =
    settings.clinicAlign === "center"
      ? "items-center text-center"
      : settings.clinicAlign === "right"
        ? "items-end text-right"
        : "items-start text-left";

  const validItems = rx.items.filter((i) => i.medicineName.trim().length > 0);
  const activeAdviceEntries = [
    rx.advice.general?.trim() ? ["General Advice", rx.advice.general.trim()] : null,
    rx.advice.dietary?.trim() ? ["Dietary Advice", rx.advice.dietary.trim()] : null,
    rx.advice.lifestyle?.trim() ? ["Lifestyle", rx.advice.lifestyle.trim()] : null,
    rx.advice.precautions?.trim() ? ["Precautions", rx.advice.precautions.trim()] : null,
    rx.advice.activity?.trim() ? ["Activity / Rest", rx.advice.activity.trim()] : null,
    rx.advice.additional?.trim() ? ["Additional Instructions", rx.advice.additional.trim()] : null,
    rx.advice.followUpAdvice?.trim() ? ["Follow-up Guidance", rx.advice.followUpAdvice.trim()] : null,
  ].filter((x): x is [string, string] => Boolean(x));

  const printableInvestigations = rx.investigations.filter(
    (inv) => inv.includeInPrint && inv.name.trim().length > 0,
  );

  // Patient Instruction Sheet View
  if (mode === "instruction-sheet" || settings.templateId === "instruction-sheet") {
    const big = settings.instructionLargeText;
    return (
      <div
        data-mono={mono}
      className={`clinic-document clinic-rx-page relative mx-auto flex flex-col justify-between bg-white text-[#111e24] shadow-[0_8px_28px_rgba(15,35,40,0.08)] print:shadow-none ${
          isA5 ? "w-full max-w-[148mm] min-h-[210mm] p-6" : "w-full max-w-[210mm] min-h-[297mm] p-8"
        } ${big ? "text-[14.5px]" : fontScale}`}
      >
        <div>
          {!isPrePrinted ? (
            <header className={`rx-letterhead mb-4 border-b-2 pb-3 ${accentBorder}`}>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {settings.showLogo && (
                    <Image
                      src="/images/aastha-clinic-icon.png"
                      alt={doctor.clinicName}
                      width={42}
                      height={42}
                      referrerPolicy="no-referrer"
                      className={mono ? "grayscale" : ""}
                    />
                  )}
                  <div>
                    <h1 className={`text-[18px] font-bold tracking-tight ${accentText}`}>
                      {doctor.clinicName}
                    </h1>
                    <p className="text-[11px] text-[#475861]">
                      Patient Medicine Instruction Sheet · {rx.printLanguage}
                    </p>
                  </div>
                </div>
                <div className="text-right text-[11px] text-[#475861]">
                  <p className="font-semibold text-[#111e24]">{rx.prescriptionNumber}</p>
                  <p>{formatDate(rx.date)}</p>
                </div>
              </div>
            </header>
          ) : (
            <div style={{ height: `${settings.headerHeightMm}mm` }} />
          )}

          <div className={`mb-4 rounded-[10px] border p-3 ${mono ? "border-neutral-400" : "border-[#d8e6e4]"} ${accentBg}`}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#64747d]">
                  Patient Name
                </span>
                <span className="font-semibold">{rx.patientName}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#64747d]">
                  Patient ID
                </span>
                <span className="font-medium">{rx.patientId}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#64747d]">
                  Doctor
                </span>
                <span className="font-medium">{rx.assignedDoctor}</span>
              </div>
            </div>
          </div>

          <h2 className={`mb-3 text-[13px] font-bold uppercase tracking-wider ${accentText}`}>
            Medicine Schedule & Instructions
          </h2>

          <div className="space-y-2.5">
            {validItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#cbd5da] p-4 text-center text-[#64747d]">
                No medicines added yet.
              </p>
            ) : (
              validItems.map((item, idx) => {
                const itemLang = item.instructionLanguage || lang;
                const il = MULTILINGUAL_LABELS[itemLang];
                const rel = translateRelationLabel(item.timingRelation, itemLang);
                return (
                  <div
                    key={item.id}
                    className={`rounded-[10px] border p-3 ${mono ? "border-neutral-400" : "border-[#dce3e7]"}`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-bold text-[#111e24]">
                        {idx + 1}. {item.medicineName}
                        {item.strengthOrPotency ? ` — ${item.strengthOrPotency}` : ""}
                      </p>
                      <span className="text-[11px] font-medium text-[#475861]">
                        {item.formulation}
                        {item.durationValue ? ` · ${formatItemDuration(item)}` : ""}
                      </span>
                    </div>

                    {hasStructuredTimingValues(item.structuredTiming) && (
                      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {[
                          { label: il.morning, val: item.structuredTiming.morning, Icon: Sunrise },
                          { label: il.afternoon, val: item.structuredTiming.afternoon, Icon: Sun },
                          { label: il.evening, val: item.structuredTiming.evening, Icon: Sunset },
                          { label: il.night, val: item.structuredTiming.night, Icon: Moon },
                        ].map(({ label, val, Icon }) => (
                          <div
                            key={label}
                            className={`rounded-md border px-2 py-1.5 text-center ${
                              val?.trim()
                                ? mono
                                  ? "border-black bg-neutral-100 font-semibold"
                                  : "border-[#99ccc6] bg-[#eef7f6] font-semibold text-[#0c4f49]"
                                : "border-[#e5e9ec] text-[#9aa6ac]"
                            }`}
                          >
                            <Icon className="mx-auto mb-0.5 h-3.5 w-3.5" />
                            <div className="text-[10.5px]">{label}</div>
                            <div className={big ? "text-[14px]" : "text-[12.5px]"}>
                              {val?.trim() || "—"}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#33464f]">
                      {rel && <span className="font-medium">{rel}</span>}
                      {item.customInstructions?.trim() && <span>{item.customInstructions}</span>}
                      {item.repetitionInstructions?.trim() && (
                        <span>{item.repetitionInstructions}</span>
                      )}
                      {item.remarks?.trim() && (
                        <span className="text-[#64747d]">Note: {item.remarks}</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {settings.showAdvice && rx.advice.includeInPrint && activeAdviceEntries.length > 0 && (
            <div className="mt-4 rounded-[10px] border border-[#dce3e7] p-3">
              <h3 className={`mb-1.5 text-[11.5px] font-bold uppercase tracking-wider ${accentText}`}>
                {labels.adviceHeading}
              </h3>
              <div className="space-y-1">
                {activeAdviceEntries.map(([title, content]) => (
                  <p key={title} className="leading-relaxed">
                    <span className="font-semibold">{title}: </span>
                    <span className="whitespace-pre-line">{content}</span>
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="mt-6 border-t border-[#dce3e7] pt-3 text-[10px] text-[#64747d]">
          <div className="flex items-end justify-between gap-4">
            <div>
              {showDemoFooter && (
                <p>Demo sample record · Please verify all instructions with your doctor.</p>
              )}
            </div>
            <div className="text-right">
              <div style={{ height: `${Math.max(10, settings.signatureSpaceMm)}mm` }} />
              <p className="border-t border-[#8a979e] pt-1 font-semibold text-[#111e24]">
                {labels.signature}
              </p>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Main Prescription Layout (A4 / A5 / Homeopathy / Pre-printed / Multilingual / Blank)
  return (
    <div
      data-mono={mono}
      className={`clinic-document clinic-rx-page relative mx-auto flex flex-col justify-between bg-white text-[#111e24] shadow-[0_8px_28px_rgba(15,35,40,0.08)] print:shadow-none ${
        isA5 ? "w-full max-w-[148mm] min-h-[210mm] p-5" : "w-full max-w-[210mm] min-h-[297mm] p-7"
      } ${fontScale}`}
    >
      {/* Subtle draft / cancelled watermark */}
      {showDraftBadge && (rx.status === "Draft" || rx.status === "Cancelled") && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <span
            className={`-rotate-30 select-none text-[54px] font-black uppercase tracking-[0.22em] opacity-[0.06] ${
              rx.status === "Cancelled" ? "text-red-700" : "text-[#0c4f49]"
            }`}
          >
            {rx.status === "Draft" ? "DRAFT" : "CANCELLED"}
          </span>
        </div>
      )}

      <div className="relative z-10">
        {/* Letterhead or Reserved Space */}
        {isPrePrinted ? (
          <div style={{ height: `${settings.headerHeightMm}mm` }} />
        ) : (
          <header className={`clinic-print-header rx-letterhead mb-3.5 border-b-2 pb-3 ${accentBorder}`}>
            <div className={`flex flex-col gap-1 ${alignClass}`}>
              <div className="flex w-full items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {settings.showLogo && (
                    <Image
                      src="/images/aastha-clinic-icon.png"
                      alt={doctor.clinicName}
                      width={isA5 ? 38 : 48}
                      height={isA5 ? 38 : 48}
                      referrerPolicy="no-referrer"
                      className={mono ? "grayscale" : ""}
                    />
                  )}
                  <div>
                    <h1
                      className={`${isA5 ? "text-[17px]" : "text-[22px]"} font-bold tracking-tight ${accentText}`}
                    >
                      {doctor.clinicName}
                    </h1>
                    {settings.showDoctorInfo && (
                      <p className="text-[11px] font-medium text-[#475861]">
                        {doctor.name} · {doctor.degree} · Reg. {doctor.registrationNo}
                      </p>
                    )}
                  </div>
                </div>
                {settings.showDoctorInfo && (
                  <div className="text-right text-[10.5px] leading-snug text-[#475861]">
                    <p>{doctor.specialization}</p>
                    <p>{doctor.city}</p>
                    <p>{doctor.phone}</p>
                  </div>
                )}
              </div>
            </div>
          </header>
        )}

        {/* Patient Metadata Block */}
        <section
          className={`clinic-print-meta clinic-rx-meta mb-4 rounded-[8px] border px-3 py-2.5 ${
            mono ? "border-neutral-400" : "border-[#dce3e7]"
          } ${accentBg}`}
        >
          {settings.patientLayout === "compact" ? (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px]">
              <div>
                <span className="font-bold text-[#111e24]">{rx.patientName}</span>{" "}
                <span className="text-[#475861]">({rx.patientId})</span>
              </div>
              <div className="text-[#475861]">
                {ageGender} · {formatDate(rx.date)}
                {rx.time ? ` ${rx.time}` : ""}
              </div>
              {settings.showReference && (
                <div className="font-semibold text-[#111e24]">
                  {rx.prescriptionNumber}
                  {rx.caseNumber ? ` · ${rx.caseNumber}` : ""}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
              <div>
                <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                  Patient
                </span>
                <span className="font-bold text-[#111e24]">{rx.patientName}</span>
              </div>
              <div>
                <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                  Patient ID
                </span>
                <span className="font-medium text-[#111e24]">{rx.patientId}</span>
              </div>
              <div>
                <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                  Age / Gender
                </span>
                <span>{ageGender}</span>
              </div>
              <div>
                <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                  Date
                </span>
                <span>
                  {formatDate(rx.date)}
                  {rx.time ? ` · ${rx.time}` : ""}
                </span>
              </div>
              {settings.showReference && (
                <>
                  <div>
                    <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                      Rx Number
                    </span>
                    <span className="font-semibold">{rx.prescriptionNumber}</span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                      Case Reference
                    </span>
                    <span>{rx.caseNumber || rx.caseId || "—"}</span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                      Visit / Category
                    </span>
                    <span>
                      {rx.visitNumber ? `Visit #${rx.visitNumber} · ` : ""}
                      {rx.category}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                      Status
                    </span>
                    <span>
                      {rx.status}
                      {rx.revision > 1 ? ` (Rev ${rx.revision})` : ""}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Rx Section Heading */}
        <div className="mb-2 flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span className={`font-serif text-[26px] font-bold leading-none ${accentText}`}>
              Rx
            </span>
            <h2 className="clinic-rx-title text-[13px] font-bold uppercase text-[#183e34]">
              {labels.rxHeading}
            </h2>
          </div>
          {patient?.allergies?.trim() && (
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                mono ? "border border-black" : "bg-red-50 text-red-700"
              }`}
            >
              Allergies: {patient.allergies.trim()}
            </span>
          )}
        </div>

        {/* Medicines Table or Blank Writing Space */}
        {isBlank ? (
          <div
            className={`mb-5 min-h-[120mm] rounded-lg border border-dashed ${
              mono ? "border-neutral-500" : "border-[#b8c7ce]"
            }`}
          />
        ) : validItems.length === 0 ? (
          <div className="mb-4 rounded-lg border border-dashed border-[#cbd5da] py-8 text-center text-[#8a979e]">
            No medicines entered yet. Add entries on the left to preview them here.
          </div>
        ) : (
          <table className="clinic-print-table mb-4 w-full border-collapse text-left">
            <thead>
              <tr
                className={`border-b text-[10px] font-bold uppercase tracking-wider text-[#475861] ${
                  mono ? "border-black" : "border-[#99ccc6]"
                }`}
              >
                <th className="w-6 py-2 pr-2">#</th>
                <th className="py-2 pr-2">
                  {isHomeopathy ? "Remedy / Medicine" : "Medicine"}
                </th>
                {(settings.showStrength || isHomeopathy) && (
                  <th className="py-2 pr-2">{isHomeopathy ? "Potency" : "Strength"}</th>
                )}
                {settings.showDosage && <th className="py-2 pr-2">Dosage</th>}
                {(settings.showTiming || settings.showInstructions) && (
                  <th className="py-2 pr-2">Timing & Instructions</th>
                )}
                {settings.showDuration && <th className="py-2 text-right">Duration</th>}
              </tr>
            </thead>
            <tbody>
              {validItems.map((item, idx) => (
                <tr
                  key={item.id}
                  className={`border-b align-top ${
                    mono ? "border-neutral-300" : "border-[#e5e9ec]"
                  }`}
                >
                  <td className={`${rowPad} pr-2 font-semibold text-[#64747d]`}>
                    {idx + 1}
                  </td>
                  <td className={`${rowPad} pr-2`}>
                    <p className="font-bold text-[#111e24]">{item.medicineName}</p>
                    <p className="text-[10.5px] text-[#64747d]">
                      {item.formulation}
                      {item.preparationType ? ` · ${item.preparationType}` : ""}
                      {item.route && item.route !== "Oral" ? ` · ${item.route}` : ""}
                    </p>
                  </td>
                  {(settings.showStrength || isHomeopathy) && (
                    <td className={`${rowPad} pr-2 font-medium`}>
                      {item.strengthOrPotency || "—"}
                    </td>
                  )}
                  {settings.showDosage && (
                    <td className={`${rowPad} pr-2`}>
                      {item.dosageAmount
                        ? `${item.dosageAmount}${item.dosageUnit ? ` ${item.dosageUnit}` : ""}`
                        : "—"}
                      {item.quantity
                        ? ` (${item.quantity}${item.quantityUnit ? ` ${item.quantityUnit}` : ""})`
                        : ""}
                    </td>
                  )}
                  {(settings.showTiming || settings.showInstructions) && (
                    <td className={`${rowPad} pr-2`}>
                      {renderItemInstructions(item, lang)}
                    </td>
                  )}
                  {settings.showDuration && (
                    <td className={`${rowPad} text-right font-medium`}>
                      {formatItemDuration(item)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Advice Section — strictly excludes rx.internalNotes */}
        {settings.showAdvice && rx.advice.includeInPrint && activeAdviceEntries.length > 0 && (
          <section
            className={`mb-3.5 rounded-[8px] border p-3 ${
              mono ? "border-neutral-400" : "border-[#dce3e7]"
            }`}
          >
            <h3 className={`mb-1.5 text-[10.5px] font-bold uppercase tracking-wider ${accentText}`}>
              {labels.adviceHeading}
            </h3>
            <div className="space-y-1 text-[11.5px] leading-relaxed">
              {activeAdviceEntries.map(([title, content]) => (
                <p key={title}>
                  <span className="font-semibold text-[#111e24]">{title}: </span>
                  <span className="whitespace-pre-line text-[#33464f]">{content}</span>
                </p>
              ))}
            </div>
          </section>
        )}

        {/* Investigations */}
        {settings.showInvestigations && printableInvestigations.length > 0 && (
          <section className="mb-3.5">
            <h3 className={`mb-1 text-[10.5px] font-bold uppercase tracking-wider ${accentText}`}>
              {labels.investigationsHeading}
            </h3>
            <ul className="list-inside list-disc space-y-0.5 text-[11.5px] text-[#33464f]">
              {printableInvestigations.map((inv) => (
                <li key={inv.id}>
                  <span className="font-medium text-[#111e24]">{inv.name}</span>
                  {inv.instructions?.trim() ? ` — ${inv.instructions.trim()}` : ""}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Referral */}
        {settings.showReferral && rx.referral.includeInPrint && (rx.referral.doctorName || rx.referral.facility || rx.referral.notes) && (
          <section className="mb-3.5 rounded-[8px] border border-[#dce3e7] p-2.5 text-[11.5px]">
            <h3 className={`mb-1 text-[10px] font-bold uppercase tracking-wider ${accentText}`}>
              Referral
            </h3>
            <p className="font-semibold text-[#111e24]">
              {[rx.referral.doctorName, rx.referral.facility].filter(Boolean).join(" · ")}
            </p>
            {rx.referral.notes?.trim() && (
              <p className="mt-0.5 text-[#33464f]">{rx.referral.notes.trim()}</p>
            )}
          </section>
        )}

        {/* Follow-up */}
        {settings.showFollowUp && rx.followUpPlan.mode !== "none" && rx.followUpPlan.date && (
          <section
            className={`mb-3 rounded-[8px] border px-3 py-2 ${
              mono ? "border-black" : "border-[#99ccc6]"
            } ${accentBg}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <div>
                <span className={`font-bold uppercase tracking-wider ${accentText}`}>
                  {labels.followUpHeading}:{" "}
                </span>
                <span className="font-bold text-[#111e24]">
                  {formatDate(rx.followUpPlan.date)}
                  {rx.followUpPlan.time ? ` at ${rx.followUpPlan.time}` : ""}
                </span>
              </div>
              {rx.followUpPlan.reason?.trim() && (
                <span className="text-[#475861]">{rx.followUpPlan.reason.trim()}</span>
              )}
            </div>
            {rx.followUpPlan.instructions?.trim() && (
              <p className="mt-0.5 text-[11px] text-[#33464f]">
                {rx.followUpPlan.instructions.trim()}
              </p>
            )}
          </section>
        )}
      </div>

      {/* Footer & Blank Signature Area */}
      {isPrePrinted ? (
        <div style={{ height: `${settings.footerHeightMm}mm` }} />
      ) : (
        <footer className="relative z-10 mt-5 border-t border-[#dce3e7] pt-3">
          <div className="flex items-end justify-between gap-4">
            <div className="max-w-[65%] text-[9.5px] leading-snug text-[#64747d]">
              {showDemoFooter && (
                <p>
                  This prescription is generated using demo clinic records. Doctor&apos;s manual signature is required before clinical use.
                </p>
              )}
            </div>
            <div className="w-44 text-center">
              <div style={{ height: `${Math.max(10, settings.signatureSpaceMm)}mm` }} />
              <div className="border-t border-[#64747d] pt-1">
                <p className="text-[11px] font-bold text-[#111e24]">{doctor.name}</p>
                <p className="text-[9.5px] text-[#64747d]">
                  {labels.signature} · {doctor.degree}
                </p>
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
