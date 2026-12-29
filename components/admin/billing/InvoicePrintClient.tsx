"use client";

import { ArrowLeft, Printer, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { Button, Select } from "@/components/admin/ui";
import { DEFAULT_BILLING_PREFERENCES } from "@/lib/admin-billing";
import type { InvoicePrintTemplate, PrintPaperSize } from "@/lib/admin-billing-types";
import { PrintableInvoiceSheet, PrintableReceiptSheet } from "./FinancialPrintSheets";

export function InvoicePrintClient({ invoiceId }: { invoiceId: string }) {
  const { ready, state } = useClinicStore();
  const prefs = state?.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;

  const [docKind, setDocKind] = useState<"invoice" | "receipt">("invoice");
  const [template, setTemplate] = useState<InvoicePrintTemplate>(prefs.defaultInvoiceTemplate);
  const [receiptSize, setReceiptSize] = useState<PrintPaperSize>(prefs.defaultReceiptTemplate);
  const [monochrome, setMonochrome] = useState(false);
  const [showLetterhead, setShowLetterhead] = useState(prefs.showLetterhead);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    document.body.classList.add("admin-printing-center");
    return () => {
      document.body.classList.remove("admin-printing-center");
    };
  }, []);

  const invoice = useMemo(
    () => (state?.billingInvoices ?? []).find((i) => i.id === invoiceId),
    [state, invoiceId],
  );

  const successfulPayments = useMemo(
    () =>
      (state?.billingPayments ?? []).filter(
        (p) => p.status === "Successful" && p.allocations.some((a) => a.invoiceId === invoiceId),
      ),
    [state, invoiceId],
  );

  const adjustments = useMemo(
    () => (state?.billingAdjustments ?? []).filter((a) => a.invoiceId === invoiceId),
    [state, invoiceId],
  );

  if (!ready || !state) {
    return <div className="p-8 text-[13px] text-[#647175]">Preparing print preview…</div>;
  }

  if (!invoice) {
    return (
      <div className="space-y-4 p-8">
        <p className="text-[14px] font-semibold">Invoice not found</p>
        <Link href="/admin/billing">
          <Button size="sm" icon={ArrowLeft}>
            Back to Billing
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="admin-print-center-overlay space-y-4">
      <div className="print-controls-hidden flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/admin/billing/${invoice.id}`}>
            <Button variant="outline" size="sm" icon={ArrowLeft}>
              Back
            </Button>
          </Link>
          <div className="flex rounded-lg border border-[#dce3e1] p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => setDocKind("invoice")}
              className={`cursor-pointer rounded-md px-3 py-1 font-medium ${
                docKind === "invoice" ? "bg-[#046c4b] text-white" : "text-[#475458]"
              }`}
            >
              Invoice
            </button>
            <button
              type="button"
              disabled={successfulPayments.length === 0}
              onClick={() => setDocKind("receipt")}
              className={`cursor-pointer rounded-md px-3 py-1 font-medium disabled:opacity-40 ${
                docKind === "receipt" ? "bg-[#046c4b] text-white" : "text-[#475458]"
              }`}
            >
              Receipt ({successfulPayments.length})
            </button>
          </div>
          {docKind === "invoice" ? (
            <Select
              value={template}
              onChange={(e) => setTemplate(e.target.value as InvoicePrintTemplate)}
              className="w-[210px]"
              options={[
                { value: "a4_detailed", label: "A4 Detailed Invoice" },
                { value: "a5_compact", label: "A5 Compact Invoice" },
                { value: "thermal_80mm", label: "80mm Thermal Invoice" },
                { value: "combined_bill", label: "Combined Consult + Med Bill" },
                { value: "consultation_only", label: "Consultation-only Invoice" },
                { value: "preprinted_letterhead", label: "Pre-printed Letterhead" },
              ]}
            />
          ) : (
            <Select
              value={receiptSize}
              onChange={(e) => setReceiptSize(e.target.value as PrintPaperSize)}
              className="w-[160px]"
              options={[
                { value: "80mm", label: "80mm Thermal" },
                { value: "A5", label: "A5 Receipt" },
                { value: "A4", label: "A4 Receipt" },
              ]}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-[#475458]">
            <input type="checkbox" checked={showLetterhead} onChange={(e) => setShowLetterhead(e.target.checked)} className="accent-[#046c4b]" />
            <span>Letterhead</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-[#475458]">
            <input type="checkbox" checked={monochrome} onChange={(e) => setMonochrome(e.target.checked)} className="accent-[#046c4b]" />
            <span>B&amp;W</span>
          </label>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))} className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#dce3e1]">
              <ZoomOut className="size-3.5" aria-hidden="true" />
            </button>
            <span className="w-11 text-center text-[11.5px] font-medium tabular-nums">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))} className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#dce3e1]">
              <ZoomIn className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <Button size="sm" icon={Printer} onClick={() => window.print()}>
            Print / Save PDF
          </Button>
        </div>
      </div>

      <div className="admin-print-workspace overflow-auto rounded-[14px] border border-[#e5e9ec] bg-[#eef2f1] p-6">
        <div className="flex justify-center">
          <div
            className="admin-print-sheet shadow-lg"
            style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
          >
            {docKind === "invoice" ? (
              <PrintableInvoiceSheet
                invoice={invoice}
                payments={successfulPayments}
                adjustments={adjustments}
                template={template}
                opts={{
                  prefs,
                  monochrome,
                  showLetterhead,
                  doctorName: state.doctor.name,
                  doctorDegree: state.doctor.degree,
                }}
              />
            ) : successfulPayments[0] ? (
              <PrintableReceiptSheet
                payment={successfulPayments[0]}
                paperSize={receiptSize}
                opts={{
                  prefs,
                  monochrome,
                  showLetterhead,
                  doctorName: state.doctor.name,
                  doctorDegree: state.doctor.degree,
                }}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
