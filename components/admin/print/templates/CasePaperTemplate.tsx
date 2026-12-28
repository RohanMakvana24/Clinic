"use client";

import { formatDate } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import type { CasePaper, Patient } from "@/lib/admin-types";
import {
  BlankWritingLines,
  ClinicLetterhead,
  PrintFooter,
  SignatureBlock,
} from "../PrintPrimitives";

function CaseBlock({
  title,
  rows,
  rowHeightMm = 7,
  mono,
}: {
  title: string;
  rows: number;
  rowHeightMm?: number;
  mono: boolean;
}) {
  return (
    <div className="print-avoid-break">
      <p
        className="mb-1 text-[9.5px] font-bold uppercase tracking-wider"
        style={{ color: mono ? "#111111" : "#046c4b" }}
      >
        {title}
      </p>
      <BlankWritingLines rows={rows} rowHeightMm={rowHeightMm} monochrome={mono} />
    </div>
  );
}

export function CasePaperTemplate({
  patient,
  casePaper,
  config,
}: {
  patient?: Patient | null;
  casePaper?: CasePaper | null;
  config: PrintTemplateConfig;
}) {
  const isA5 = config.paperSize === "A5";
  const isBlank = config.blankForm || !patient;
  const mono = config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";

  return (
    <div
      className="flex h-full flex-col justify-between text-[#162123]"
      style={{
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
      }}
    >
      <div className="space-y-3.5">
        <ClinicLetterhead
          config={config}
          compact={isA5}
          docLabel="Case Registration Paper"
          rightSlot={
            <div className="text-right">
              <p className="text-[8px] font-bold uppercase tracking-wider text-[#647175]">
                Case No.
              </p>
              <p
                className="font-mono text-[12px] font-bold tabular-nums"
                style={{ color: accent }}
              >
                {casePaper?.id ?? "CASE-________"}
              </p>
              <p className="text-[9px] text-[#526063] tabular-nums">
                Date: {casePaper?.date ? formatDate(casePaper.date) : "____ / ____ / ______"}
              </p>
            </div>
          }
        />

        {/* Patient Info Strip */}
        <div
          className="print-avoid-break grid grid-cols-2 gap-x-4 gap-y-1.5 rounded border px-3 py-2 text-[10.5px] sm:grid-cols-4"
          style={{
            borderColor: mono ? "#444444" : "#cfe0d9",
            backgroundColor: mono ? "#f8f8f8" : "#f5faf8",
          }}
        >
          <div className="col-span-2">
            <span className="text-[8.5px] uppercase tracking-wider text-[#647175]">
              Patient:{" "}
            </span>
            <span className="font-bold">
              {isBlank
                ? "____________________________________"
                : [patient.title, patient.name].filter(Boolean).join(" ")}
            </span>
          </div>
          <div>
            <span className="text-[8.5px] uppercase tracking-wider text-[#647175]">
              ID:{" "}
            </span>
            <span className="font-mono font-semibold">
              {isBlank ? "AC-________" : patient.id}
            </span>
          </div>
          <div>
            <span className="text-[8.5px] uppercase tracking-wider text-[#647175]">
              Age/Sex:{" "}
            </span>
            <span className="font-medium">
              {isBlank
                ? "____ / ____"
                : `${formatPatientAge(
                    patient.age,
                    patient.ageUnit,
                    patient.ageIsApprox,
                  )} · ${patient.gender[0]}`}
            </span>
          </div>
        </div>

        {/* Blank Vitals Strip */}
        <div className="print-avoid-break grid grid-cols-5 gap-2 rounded border border-[#d5dcdf] px-2.5 py-1.5 text-[9.5px]">
          {["BP (mmHg)", "Pulse (/min)", "Temp (°F)", "Weight (kg)", "SpO₂ (%)"].map(
            (label) => (
              <div key={label} className="border-r border-[#e5e9ec] pr-2 last:border-r-0">
                <span className="block text-[7.5px] font-semibold uppercase text-[#647175]">
                  {label}
                </span>
                <span className="mt-1 block h-3.5" />
              </div>
            ),
          )}
        </div>

        {/* Blank Clinical Writing Sections — Never invents clinical findings */}
        <div className={isA5 ? "space-y-2.5" : "space-y-3.5"}>
          <CaseBlock
            title="Chief Complaints"
            rows={isA5 ? 2 : 3}
            rowHeightMm={isA5 ? 6.5 : 7.5}
            mono={mono}
          />
          <CaseBlock
            title="Examination Findings"
            rows={isA5 ? 2 : 3}
            rowHeightMm={isA5 ? 6.5 : 7.5}
            mono={mono}
          />
          <CaseBlock
            title="Diagnosis"
            rows={isA5 ? 1 : 2}
            rowHeightMm={isA5 ? 7 : 7.5}
            mono={mono}
          />
          <CaseBlock
            title="Investigations Advised"
            rows={isA5 ? 2 : 2}
            rowHeightMm={isA5 ? 6.5 : 7.5}
            mono={mono}
          />
          <CaseBlock
            title="Treatment Plan / Remedies"
            rows={isA5 ? 3 : 5}
            rowHeightMm={isA5 ? 6.5 : 7.5}
            mono={mono}
          />
        </div>
      </div>

      {/* Follow-up & Doctor Signature */}
      <div className="mt-4 space-y-2">
        <div className="print-avoid-break flex items-end justify-between gap-6">
          <div className="w-[45%] border-b border-[#7c8d87] pb-1 text-[10px]">
            <span className="font-semibold text-[#526063]">Next Follow-up Date: </span>
            <span className="font-mono text-[#162123]">____ / ____ / ______</span>
          </div>
          <div className="w-[45%]">
            <SignatureBlock
              labels={["Doctor Signature & Stamp"]}
              heightMm={Math.min(config.signatureSpaceMm, isA5 ? 12 : 18)}
              monochrome={mono}
            />
          </div>
        </div>

        <PrintFooter
          config={config}
          rightText={isBlank ? "CASE PAD" : patient.id}
        />
      </div>
    </div>
  );
}
