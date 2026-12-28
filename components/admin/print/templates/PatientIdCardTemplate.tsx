"use client";

import { formatDate } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import {
  buildOpaquePatientRef,
  type PrintTemplateConfig,
} from "@/lib/admin-print";
import type { Patient } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";
import { Barcode128, QrCodeImage } from "../BarcodeSvg";
import { ClinicLogoMark } from "../PrintPrimitives";

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function CardFront({
  patient,
  config,
}: {
  patient: Patient;
  config: PrintTemplateConfig;
}) {
  const isVert = config.cardOrientation === "vertical";
  const mono = config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";
  const accentDeep = mono ? "#222222" : "#023b29";
  const softBg = mono ? "#f3f3f3" : "#edf6f2";
  const border = mono ? "#333333" : "#c7ddd4";

  const wMm = isVert ? 53.98 : 85.6;
  const hMm = isVert ? 85.6 : 53.98;

  const fullName = [patient.title, patient.name].filter(Boolean).join(" ");
  const ageText = formatPatientAge(
    patient.age,
    patient.ageUnit,
    patient.ageIsApprox,
  );
  const dobOrAge = patient.dob ? `${formatDate(patient.dob)} (${ageText})` : ageText;

  return (
    <div
      className="print-card-face relative flex flex-col overflow-hidden bg-white text-[#162123]"
      style={{
        width: `${wMm}mm`,
        height: `${hMm}mm`,
        border: `0.35mm solid ${border}`,
        borderRadius: "2.4mm",
        boxSizing: "border-box",
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
      }}
    >
      {/* Header Band */}
      <div
        className="flex shrink-0 items-center justify-between gap-1.5 px-2.5 text-white"
        style={{
          background: `linear-gradient(120deg, ${accentDeep} 0%, ${accent} 100%)`,
          height: isVert ? "12mm" : "10.5mm",
        }}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {config.showLogo && (
            <div className="grid size-[6.8mm] shrink-0 place-items-center rounded-[1.2mm] bg-white p-[0.5mm]">
              <ClinicLogoMark size={20} monochrome={mono} />
            </div>
          )}
          <div className="min-w-0 leading-none">
            <p className="truncate text-[9.5px] font-bold tracking-[-0.01em] text-white">
              Aastha Clinic
            </p>
            <p className="mt-[0.5mm] truncate text-[6.5px] font-medium text-white/85">
              PATIENT ID CARD
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-[1mm] bg-white/15 px-1.5 py-[0.6mm] font-mono text-[7px] font-bold tracking-wide text-white">
          {patient.id}
        </span>
      </div>

      {/* Body */}
      <div
        className={`flex flex-1 gap-2 px-2.5 py-2 ${
          isVert ? "flex-col items-center text-center" : "flex-row items-center"
        }`}
      >
        {/* Photo or Initials */}
        <div
          className="shrink-0 overflow-hidden rounded-[1.8mm] border"
          style={{
            width: isVert ? "19mm" : "16.5mm",
            height: isVert ? "22mm" : "20mm",
            borderColor: border,
            backgroundColor: softBg,
          }}
        >
          {patient.photoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={patient.photoDataUrl}
              alt={patient.name}
              className="h-full w-full object-cover"
              style={{
                filter: mono ? "grayscale(1) contrast(1.1)" : undefined,
              }}
            />
          ) : (
            <div
              className="grid h-full w-full place-items-center text-[14px] font-bold"
              style={{ color: accent }}
            >
              {initialsOf(patient.name)}
            </div>
          )}
        </div>

        {/* Demographics */}
        <div
          className={`min-w-0 flex-1 ${
            isVert ? "w-full space-y-1 text-[7.5px]" : "space-y-0.5 text-[7.5px]"
          }`}
        >
          <p className="line-clamp-2 text-[9.5px] font-bold leading-[1.15] text-[#111819]">
            {fullName}
          </p>
          <p
            className="font-mono text-[8.5px] font-bold tabular-nums"
            style={{ color: accent }}
          >
            ID: {patient.id}
          </p>
          <div
            className={`mt-1 grid gap-x-2 gap-y-0.5 leading-[1.2] text-[#374548] ${
              isVert ? "grid-cols-1 border-t border-[#e5e9ec] pt-1" : "grid-cols-2"
            }`}
          >
            <div className={isVert ? "" : "col-span-2"}>
              <span className="text-[6.2px] uppercase tracking-wider text-[#6d7a7d]">
                DOB / Age:{" "}
              </span>
              <span className="font-semibold text-[#162123]">{dobOrAge}</span>
            </div>
            <div>
              <span className="text-[6.2px] uppercase tracking-wider text-[#6d7a7d]">
                Gender:{" "}
              </span>
              <span className="font-semibold text-[#162123]">{patient.gender}</span>
            </div>
            {patient.bloodGroup && patient.bloodGroup !== "Unknown" && (
              <div>
                <span className="text-[6.2px] uppercase tracking-wider text-[#6d7a7d]">
                  Blood:{" "}
                </span>
                <span
                  className="font-bold"
                  style={{ color: mono ? "#111111" : "#b42318" }}
                >
                  {patient.bloodGroup}
                </span>
              </div>
            )}
            <div className={isVert ? "" : "col-span-2"}>
              <span className="text-[6.2px] uppercase tracking-wider text-[#6d7a7d]">
                Registered:{" "}
              </span>
              <span className="font-medium tabular-nums text-[#162123]">
                {formatDate(patient.createdAt)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Barcode Strip — encodes ONLY Patient ID */}
      <div
        className="flex shrink-0 flex-col items-center justify-center border-t bg-white px-2"
        style={{
          borderColor: "#e5e9ec",
          height: isVert ? "13mm" : "11.5mm",
        }}
      >
        <Barcode128
          value={patient.id}
          height={isVert ? 20 : 18}
          width={isVert ? 1.05 : 1.35}
          fontSize={8}
          showValue={true}
        />
      </div>
    </div>
  );
}

function CardBack({
  patient,
  config,
}: {
  patient: Patient;
  config: PrintTemplateConfig;
}) {
  const isVert = config.cardOrientation === "vertical";
  const mono = config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";
  const softBg = mono ? "#f4f4f4" : "#f4f8f6";
  const border = mono ? "#333333" : "#c7ddd4";
  const wMm = isVert ? 53.98 : 85.6;
  const hMm = isVert ? 85.6 : 53.98;
  const opaqueRef = buildOpaquePatientRef(patient.id);

  return (
    <div
      className="print-card-face relative flex flex-col justify-between overflow-hidden bg-white text-[#162123]"
      style={{
        width: `${wMm}mm`,
        height: `${hMm}mm`,
        border: `0.35mm solid ${border}`,
        borderRadius: "2.4mm",
        boxSizing: "border-box",
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
      }}
    >
      {/* Top thin accent bar */}
      <div className="h-[1.6mm] w-full shrink-0" style={{ backgroundColor: accent }} />

      <div
        className={`flex flex-1 gap-2 px-3 py-2 ${
          isVert
            ? "flex-col items-center justify-between text-center"
            : "flex-row items-center justify-between"
        }`}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div>
            <p
              className="text-[9.5px] font-bold leading-tight"
              style={{ color: accent }}
            >
              {clinic.doctor}, {clinic.degree}
            </p>
            <p className="text-[7px] font-medium text-[#526063]">
              Aastha Clinic · Rajkot, Gujarat
            </p>
          </div>

          <div className="space-y-0.5 text-[6.7px] leading-[1.3] text-[#334145]">
            <p className="font-semibold uppercase tracking-wider text-[#647175]">
              Address
            </p>
            <p>{clinic.address}</p>
          </div>

          <div className="space-y-0.5 text-[6.6px] leading-[1.3] text-[#334145]">
            <p className="font-semibold uppercase tracking-wider text-[#647175]">
              Clinic Timings
            </p>
            <p>{clinic.weekdays}</p>
            <p>{clinic.sunday}</p>
            {clinic.phone && (
              <p className="font-medium text-[#162123]">Tel: {clinic.phone}</p>
            )}
          </div>
        </div>

        {/* Opaque QR Code ONLY — zero personal health details */}
        <div
          className="flex shrink-0 flex-col items-center rounded-[1.6mm] border p-1.5"
          style={{ borderColor: border, backgroundColor: softBg }}
        >
          <QrCodeImage value={opaqueRef} sizePx={isVert ? 68 : 62} />
          <span className="mt-0.5 font-mono text-[5.8px] font-semibold text-[#526063]">
            {patient.id}
          </span>
        </div>
      </div>

      {/* Footer instruction */}
      <div
        className="shrink-0 border-t px-2.5 py-[1.4mm] text-center"
        style={{ borderColor: "#e5e9ec", backgroundColor: softBg }}
      >
        <p
          className="text-[6.8px] font-semibold tracking-wide"
          style={{ color: accent }}
        >
          {config.footerText || "Please carry this card on every visit."}
        </p>
      </div>
    </div>
  );
}

export function PatientIdCardTemplate({
  patients,
  config,
}: {
  patients: Patient[];
  config: PrintTemplateConfig;
}) {
  const showFront = config.cardSide === "both" || config.cardSide === "front";
  const showBack = config.cardSide === "both" || config.cardSide === "back";
  const isSheet = config.paperSize === "A4" || patients.length > 1;

  if (!isSheet && patients[0]) {
    const p = patients[0];
    return (
      <div className="flex flex-col items-center justify-center gap-3">
        {showFront && <CardFront patient={p} config={config} />}
        {showBack && <CardBack patient={p} config={config} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {!config.prePrintedLetterhead && config.showLetterhead && (
        <div className="mb-2 flex items-center justify-between border-b border-[#d5dcdf] pb-1.5 text-[10px] text-[#526063]">
          <span className="font-semibold text-[#162123]">
            Aastha Clinic · Printable Patient ID Cards ({patients.length})
          </span>
          <span>CR80 Standard · 85.6 × 53.98 mm · Cut along dashed guides</span>
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-[5mm]">
        {patients.map((p) => (
          <div
            key={p.id}
            className="print-avoid-break flex flex-wrap items-center justify-center gap-[3mm] rounded-[2mm] border border-dashed border-[#cbd5d2] p-[2.2mm]"
          >
            {showFront && <CardFront patient={p} config={config} />}
            {showBack && <CardBack patient={p} config={config} />}
          </div>
        ))}
      </div>
    </div>
  );
}
