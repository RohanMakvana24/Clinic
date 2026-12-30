"use client";

import type { PrintTemplateConfig } from "@/lib/admin-print";
import { clinic } from "@/lib/clinic-data";
import "./clinical-print.css";

export function ClinicLogoMark({
  size = 34,
  monochrome = false,
  className = "",
}: {
  size?: number;
  monochrome?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/aastha-clinic-icon.png"
      alt="Aastha Clinic"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        filter: monochrome ? "grayscale(1) contrast(1.25)" : undefined,
      }}
      className={`shrink-0 object-contain select-none ${className}`}
    />
  );
}

export function PrintDocumentHeader({
  title, clinicName = "Aastha Clinic", detail, monochrome = false,
}: {
  title: string; clinicName?: string; detail?: string; monochrome?: boolean;
}) {
  return <div className="clinic-print-header">
    <div className="clinic-print-brand"><ClinicLogoMark size={35} monochrome={monochrome}/>
    <div><b>{clinicName}</b>{detail&&<small>{detail}</small>}</div></div>
    <span className="clinic-print-label">{title}</span>
  </div>;
}

/**
 * Reusable Clinic Letterhead for Patient Forms, Case Papers, Summaries,
 * and upcoming Prescription / Invoice / Medical Certificate print modules.
 */
export function ClinicLetterhead({
  config,
  docLabel,
  rightSlot,
  compact = false,
}: {
  config: PrintTemplateConfig;
  docLabel?: string;
  rightSlot?: React.ReactNode;
  compact?: boolean;
}) {
  const mono = config.colorMode === "monochrome";

  if (config.prePrintedLetterhead) {
    return (
      <div
        aria-label="Pre-printed letterhead spacing"
        style={{ height: `${Math.max(0, config.prePrintedHeaderMm)}mm` }}
        className="w-full"
      />
    );
  }

  if (!config.showLetterhead) {
    return rightSlot ? (
      <div className="mb-3 flex items-start justify-end border-b border-[#cbd5d2] pb-2">
        {rightSlot}
      </div>
    ) : null;
  }

  const alignClass =
    config.headerAlign === "center"
      ? "flex-col items-center text-center"
      : config.headerAlign === "right"
        ? "flex-row-reverse text-right"
        : "flex-row text-left";

  const accent = mono ? "#111111" : "#046c4b";

  return (
    <div
      className={`clinic-print-header flex items-start justify-between gap-3 border-b-2 pb-3 ${
        config.headerAlign === "center" ? "flex-col items-center text-center" : ""
      }`}
      style={{ borderColor: accent }}
    >
      <div className={`flex items-center gap-2.5 ${alignClass}`}>
        {config.showLogo && (
          <ClinicLogoMark size={compact ? 28 : 38} monochrome={mono} />
        )}
        <div>
          <p
            className="font-bold leading-[1.15] tracking-[-0.02em]"
            style={{
              color: accent,
              fontSize: compact ? "14px" : "18px",
            }}
          >
            Aastha Clinic
            <span
              className="ml-2 font-semibold opacity-85"
              style={{
                fontFamily: "var(--font-anek-gujarati-brand), sans-serif",
                fontSize: compact ? "11.5px" : "14px",
              }}
            >
              આસ્થા ક્લીનીક
            </span>
          </p>
          <p
            className="mt-0.5 font-medium text-[#2c383b]"
            style={{ fontSize: compact ? "10px" : "11.5px" }}
          >
            {clinic.doctor}, {clinic.degree}
            {docLabel ? ` · ${docLabel}` : ""}
          </p>
          {!compact && (
            <>
              <p className="mt-0.5 text-[10px] leading-snug text-[#526063]">
                {clinic.address}
              </p>
              <p className="text-[9.5px] text-[#647175]">
                {clinic.weekdays} | {clinic.sunday}
                {clinic.phone ? ` | Tel: ${clinic.phone}` : ""}
              </p>
            </>
          )}
        </div>
      </div>

      {rightSlot && (
        <div
          className={
            config.headerAlign === "center"
              ? "mt-1 text-center"
              : config.headerAlign === "right"
                ? "shrink-0 text-left"
                : "shrink-0 text-right"
          }
        >
          {rightSlot}
        </div>
      )}
    </div>
  );
}

/**
 * Reusable Signature Block (never invents signatures).
 */
export function SignatureBlock({
  labels,
  heightMm = 16,
  monochrome = false,
}: {
  labels: string[];
  heightMm?: number;
  monochrome?: boolean;
}) {
  const lineColor = monochrome ? "#222222" : "#7c8d87";
  return (
    <div
      className="print-avoid-break grid gap-8"
      style={{
        gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))`,
      }}
    >
      {labels.map((label) => (
        <div key={label} className="text-center">
          <div style={{ height: `${Math.max(8, heightMm)}mm` }} />
          <div
            className="border-t pt-1 text-[10px] font-medium text-[#2c383b]"
            style={{ borderColor: lineColor }}
          >
            {label}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Reusable Print Footer supporting pre-printed letterhead bottom spacing.
 */
export function PrintFooter({
  config,
  rightText,
}: {
  config: PrintTemplateConfig;
  rightText?: string;
}) {
  if (config.prePrintedLetterhead) {
    return (
      <div
        aria-label="Pre-printed footer spacing"
        style={{ height: `${Math.max(0, config.prePrintedFooterMm)}mm` }}
        className="w-full"
      />
    );
  }
  return (
    <div className="print-avoid-break mt-4 flex items-center justify-between gap-4 border-t border-[#d8dfdd] pt-2 text-[9px] text-[#647175]">
      <span className="truncate">{config.footerText}</span>
      {rightText && <span className="shrink-0 font-mono tabular-nums">{rightText}</span>}
    </div>
  );
}

/**
 * Crisp blank ruled writing lines for handwritten clinical notes.
 */
export function BlankWritingLines({
  rows = 3,
  rowHeightMm = 7,
  monochrome = false,
}: {
  rows?: number;
  rowHeightMm?: number;
  monochrome?: boolean;
}) {
  const borderColor = monochrome ? "#999999" : "#d0d9d6";
  return (
    <div className="w-full">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{ height: `${rowHeightMm}mm`, borderColor }}
          className="border-b border-dashed"
        />
      ))}
    </div>
  );
}
