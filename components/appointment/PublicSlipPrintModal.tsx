"use client";

import { Download, Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import { AppointmentSlipTemplate } from "@/components/admin/print/templates/AppointmentSlipTemplate";
import {
  getDefaultConfigForType,
  type PaperSize,
  type PrintTemplateConfig,
} from "@/lib/admin-print";
import type { Appointment } from "@/lib/admin-types";

/**
 * Privacy-safe public print preview modal reusing Phase 3E's AppointmentSlipTemplate.
 * Displays ONLY the sanitized appointment record belonging to the visitor's browser history.
 */
export function PublicSlipPrintModal({
  appointment,
  tokenNumber,
  onClose,
}: {
  appointment: Appointment;
  tokenNumber: number | null;
  onClose: () => void;
}) {
  const isRequest =
    appointment.status === "Requested" || appointment.status === "Scheduled";
  const [paperSize, setPaperSize] = useState<PaperSize>("A5");

  const config: PrintTemplateConfig = {
    ...getDefaultConfigForType(
      isRequest ? "appointment-request-slip" : "appointment-slip",
    ),
    paperSize,
    colorMode: paperSize === "THERMAL_80" ? "monochrome" : "color",
    margins:
      paperSize === "THERMAL_80"
        ? { top: 4, right: 4, bottom: 4, left: 4 }
        : { top: 8, right: 8, bottom: 8, left: 8 },
  };

  useEffect(() => {
    document.body.classList.add("admin-printing-center");
    const styleEl = document.createElement("style");
    styleEl.setAttribute("data-public-slip-print", "true");
    styleEl.textContent = `
      @media print {
        @page {
          size: ${paperSize === "THERMAL_80" ? "80mm auto" : "A5 portrait"};
          margin: ${config.margins.top}mm ${config.margins.right}mm ${config.margins.bottom}mm ${config.margins.left}mm;
        }
      }
    `;
    document.head.appendChild(styleEl);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("admin-printing-center");
      styleEl.remove();
      window.removeEventListener("keydown", onKey);
    };
  }, [paperSize, config.margins.top, config.margins.right, config.margins.bottom, config.margins.left, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Appointment Slip Print Preview"
      className="admin-print-center-overlay fixed inset-0 z-[80] flex flex-col bg-[#e8ecef] text-[#162123]"
    >
      <header className="print-controls-hidden flex flex-wrap items-center justify-between gap-2 border-b border-[#d4dbde] bg-white px-4 py-2.5">
        <div>
          <h2 className="text-[14.5px] font-semibold text-[#162123]">
            {isRequest ? "Appointment Request Slip" : "Confirmed Appointment Slip"}{" "}
            — {appointment.id}
          </h2>
          <p className="text-[11.5px] text-[#647175]">
            Choose A5 or 80mm thermal roll, then Print or Save as PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#d5dcdf] bg-[#f7faf9] p-0.5 text-[12px]">
            {(["A5", "THERMAL_80"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setPaperSize(sz)}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors ${
                  paperSize === sz
                    ? "bg-white text-[#046c4b] shadow-xs"
                    : "text-[#526063]"
                }`}
              >
                {sz === "A5" ? "A5 Slip" : "80mm Thermal"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Save as PDF</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#046c4b] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#03543b]"
          >
            <Printer className="size-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close print preview"
            className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#fef2f2] hover:text-[#b42318]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="admin-print-workspace flex-1 overflow-auto p-6 sm:p-10">
        <div className="flex min-h-full items-start justify-center">
          <div
            className="admin-print-sheet bg-white shadow-[0_14px_40px_-14px_rgba(15,23,42,0.28)] ring-1 ring-black/5"
            style={{
              width: paperSize === "THERMAL_80" ? "80mm" : "148mm",
              minHeight: paperSize === "THERMAL_80" ? "130mm" : "210mm",
              padding: `${config.margins.top}mm ${config.margins.right}mm ${config.margins.bottom}mm ${config.margins.left}mm`,
              boxSizing: "border-box",
            }}
          >
            <AppointmentSlipTemplate
              appointment={appointment}
              tokenNumber={tokenNumber}
              variant={isRequest ? "request" : "confirmed"}
              config={config}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
