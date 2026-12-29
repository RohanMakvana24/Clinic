"use client";

import { getExtendedPaperMm } from "@/lib/admin-documents";
import type { ExtendedPaperSize, MarginMm } from "@/lib/admin-documents-types";

type AlignmentTestSheetProps = {
  profileLabel: string;
  paperSize?: ExtendedPaperSize;
  orientation?: "portrait" | "landscape";
  margins?: MarginMm;
  headerMm: number;
  footerMm: number;
  offsetTopMm: number;
  offsetBottomMm: number;
  offsetLeftMm: number;
  offsetRightMm: number;
};

/**
 * Calibration test page for verifying physical pre-printed stationery alignment.
 * Prints corner ticks, reserved header/footer zones, and a 50 mm scale bar.
 */
export function AlignmentTestSheet({
  profileLabel,
  paperSize = "A4",
  orientation = "portrait",
  margins = { top: 10, right: 12, bottom: 10, left: 12 },
  headerMm,
  footerMm,
  offsetTopMm,
  offsetBottomMm,
  offsetLeftMm,
  offsetRightMm,
}: AlignmentTestSheetProps) {
  const dims = getExtendedPaperMm(paperSize, orientation);

  return (
    <div
      className="phase9-print-sheet relative mx-auto overflow-hidden border border-slate-400 bg-white text-slate-900"
      style={{
        width: `${dims.widthMm}mm`,
        height: `${dims.heightMm}mm`,
        boxSizing: "border-box",
      }}
    >
      {/* Corner alignment crosshairs */}
      <div className="pointer-events-none absolute top-2 left-2 h-6 w-6 border-t-2 border-l-2 border-slate-900" />
      <div className="pointer-events-none absolute top-2 right-2 h-6 w-6 border-t-2 border-r-2 border-slate-900" />
      <div className="pointer-events-none absolute bottom-2 left-2 h-6 w-6 border-b-2 border-l-2 border-slate-900" />
      <div className="pointer-events-none absolute right-2 bottom-2 h-6 w-6 border-b-2 border-r-2 border-slate-900" />

      {/* Printable content box reflecting offsets */}
      <div
        className="flex h-full w-full flex-col justify-between"
        style={{
          paddingTop: `${Math.max(0, margins.top + offsetTopMm)}mm`,
          paddingRight: `${Math.max(0, margins.right + offsetRightMm)}mm`,
          paddingBottom: `${Math.max(0, margins.bottom + offsetBottomMm)}mm`,
          paddingLeft: `${Math.max(0, margins.left + offsetLeftMm)}mm`,
        }}
      >
        <div
          className="flex w-full items-center justify-center border-2 border-dashed border-emerald-700 bg-emerald-50/40 text-center text-[10pt] font-semibold text-emerald-900"
          style={{ height: `${Math.max(10, headerMm)}mm` }}
        >
          RESERVED HEADER ZONE — {headerMm} mm (Offset Top: {offsetTopMm} mm)
        </div>

        <div className="my-4 flex flex-1 flex-col items-center justify-center rounded border border-slate-300 p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">
            Aastha Clinic · Print Alignment Test Sheet
          </p>
          <h2 className="mt-1 text-xl font-bold text-slate-900">{profileLabel}</h2>
          <p className="mt-2 text-xs text-slate-600">
            Paper: {paperSize} ({dims.widthMm} × {dims.heightMm} mm · {orientation})
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Margins: T {margins.top} / R {margins.right} / B {margins.bottom} / L {margins.left} mm
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Offsets: T {offsetTopMm} / R {offsetRightMm} / B {offsetBottomMm} / L {offsetLeftMm} mm
          </p>

          {/* 50 mm Physical Verification Ruler */}
          <div className="mt-6 flex flex-col items-center">
            <div className="flex h-3 items-end border-b-2 border-x-2 border-slate-900" style={{ width: "50mm" }}>
              {[0, 10, 20, 30, 40].map((tick) => (
                <div
                  key={tick}
                  className="h-2 border-r border-slate-700"
                  style={{ width: "10mm" }}
                />
              ))}
            </div>
            <p className="mt-1 font-mono text-[9pt] font-bold text-slate-800">
              ← Exactly 50 mm (verify scale = 100% / Actual Size) →
            </p>
          </div>
        </div>

        <div
          className="flex w-full items-center justify-center border-2 border-dashed border-emerald-700 bg-emerald-50/40 text-center text-[10pt] font-semibold text-emerald-900"
          style={{ height: `${Math.max(10, footerMm)}mm` }}
        >
          RESERVED FOOTER ZONE — {footerMm} mm (Offset Bottom: {offsetBottomMm} mm)
        </div>
      </div>
    </div>
  );
}
