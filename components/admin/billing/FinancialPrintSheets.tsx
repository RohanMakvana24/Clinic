"use client";

import {
  amountInWordsINR,
  formatBillingDate,
  formatBillingTime12h,
  formatPaiseINR,
  formatPaisePlain,
} from "@/lib/admin-billing";
import type {
  BillingInvoice,
  BillingPayment,
  BillingPreferences,
  BillingRefund,
  DailyClosingSnapshot,
  InvoiceAdjustment,
  InvoicePrintTemplate,
  PatientLedgerEntry,
  PrintPaperSize,
} from "@/lib/admin-billing-types";
import { clinic } from "@/lib/clinic-data";

type SharedPrintOptions = {
  prefs: BillingPreferences;
  monochrome?: boolean;
  showLetterhead?: boolean;
  showLogo?: boolean;
  showAmountInWords?: boolean;
  showSignatureSpace?: boolean;
  doctorName?: string;
  doctorDegree?: string;
};

import { ClinicLogoMark } from "../print/PrintPrimitives";

function ClinicLetterheadHeader({
  opts,
  title,
  compact = false,
}: {
  opts: SharedPrintOptions;
  title: string;
  compact?: boolean;
}) {
  const showLh = opts.showLetterhead ?? opts.prefs.showLetterhead;
  const showLogo = opts.showLogo ?? opts.prefs.showLogo;
  if (!showLh) {
    return (
      <div
        className="border-b border-dashed border-[#cbd5e1] pb-3"
        style={{ paddingTop: `${opts.prefs.headerSpacingPx}px` }}
      >
        <p className="text-right text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
          {title} · DEMO
        </p>
      </div>
    );
  }
  const accent = opts.monochrome ? "text-[#111827] border-[#111827]" : "text-[#046c4b] border-[#046c4b]";
  return (
    <div data-mono={!!opts.monochrome} className={`clinic-document clinic-print-header flex items-start justify-between gap-4 border-b-2 pb-3 ${accent}`}>
      <div className="flex items-start gap-3">
        {showLogo && (
          <ClinicLogoMark size={compact ? 34 : 43} monochrome={opts.monochrome} />
        )}
        <div>
          <p className={`${compact ? "text-[15px]" : "text-[18px]"} font-bold leading-tight ${opts.monochrome ? "text-[#111827]" : "text-[#046c4b]"}`}>
            Aastha Homoeopathic Clinic
          </p>
          <p className="mt-0.5 text-[11.5px] font-medium text-[#334155]">
            {opts.doctorName ?? clinic.doctor}, {opts.doctorDegree ?? clinic.degree}
          </p>
          <p className="mt-0.5 max-w-[320px] text-[10.5px] leading-snug text-[#64748b]">
            {clinic.address} · {clinic.phone}
          </p>
          {opts.prefs.tax.enabled && opts.prefs.tax.optionalRegistrationText && (
            <p className="mt-0.5 text-[10px] text-[#64748b]">
              {opts.prefs.tax.optionalRegistrationText}
            </p>
          )}
        </div>
      </div>
      <div className="text-right">
        <span
          className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
            opts.monochrome
              ? "border-[#111827] text-[#111827]"
              : "border-[#b7dfd1] bg-[#edf6f2] text-[#046c4b]"
          }`}
        >
          {title}
        </span>
        <p className="mt-1 text-[9.5px] font-semibold uppercase tracking-wider text-[#94a3b8]">
          Demo Document
        </p>
      </div>
    </div>
  );
}

/** 80mm Thermal Invoice / Receipt Sheet — strictly compact, monochrome-ready, no clinical notes */
export function ThermalInvoiceSheet({
  invoice,
  payment,
  mode,
  doctorName,
}: {
  invoice?: BillingInvoice;
  payment?: BillingPayment;
  mode: "invoice" | "receipt";
  doctorName?: string;
}) {
  return (
    <div className="mx-auto w-[302px] bg-white p-3 font-mono text-[11px] leading-[1.45] text-[#111827]">
      <div className="text-center">
        <p className="text-[13px] font-bold tracking-wide">AASTHA CLINIC</p>
        <p>{doctorName ?? clinic.doctor}</p>
        <p className="text-[10px]">{clinic.degree}</p>
        <p className="text-[9.5px]">{clinic.phone}</p>
      </div>
      <div className="my-2 border-t border-dashed border-[#111827]" />
      {mode === "invoice" && invoice && (
        <>
          <div className="space-y-0.5 text-[10.5px]">
            <div className="flex justify-between">
              <span>Invoice:</span>
              <span className="font-bold">{invoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{formatBillingDate(invoice.date)}</span>
            </div>
            <div className="flex justify-between">
              <span>Time:</span>
              <span>{formatBillingTime12h(invoice.time)}</span>
            </div>
            <div className="flex justify-between">
              <span>Patient:</span>
              <span className="max-w-[175px] truncate font-semibold">{invoice.patientName}</span>
            </div>
            <div className="flex justify-between">
              <span>Patient ID:</span>
              <span>{invoice.patientId}</span>
            </div>
          </div>
          {invoice.lifecycleStatus === "Draft" && (
            <p className="my-1.5 border border-[#111827] py-0.5 text-center font-bold">
              *** DRAFT INVOICE ***
            </p>
          )}
          <div className="my-2 border-t border-dashed border-[#111827]" />
          <div className="space-y-1 text-[10.5px]">
            {invoice.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-2">
                <span className="min-w-0 flex-1 break-words">
                  {item.name}
                  {item.quantity > 1 ? ` ×${item.quantity}` : ""}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatPaisePlain(item.grossAmountPaise)}
                </span>
              </div>
            ))}
          </div>
          <div className="my-2 border-t border-dashed border-[#111827]" />
          <div className="space-y-0.5 text-[10.5px] tabular-nums">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatPaisePlain(invoice.subtotalPaise)}</span>
            </div>
            {invoice.totalDiscountPaise > 0 && (
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-{formatPaisePlain(invoice.totalDiscountPaise)}</span>
              </div>
            )}
            {invoice.taxPaise > 0 && (
              <div className="flex justify-between">
                <span>{invoice.taxLabelSnapshot || "Tax"}</span>
                <span>{formatPaisePlain(invoice.taxPaise)}</span>
              </div>
            )}
            {invoice.roundOffPaise !== 0 && (
              <div className="flex justify-between">
                <span>Round-off</span>
                <span>
                  {invoice.roundOffPaise > 0 ? "+" : ""}
                  {formatPaisePlain(invoice.roundOffPaise)}
                </span>
              </div>
            )}
            {invoice.creditAdjustmentsPaise > 0 && (
              <div className="flex justify-between">
                <span>Credit Adj.</span>
                <span>-{formatPaisePlain(invoice.creditAdjustmentsPaise)}</span>
              </div>
            )}
            <div className="mt-1 flex justify-between border-t border-dashed border-[#111827] pt-1 font-bold">
              <span>TOTAL</span>
              <span>{formatPaisePlain(invoice.netInvoiceValuePaise || invoice.invoiceTotalPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span>PAID</span>
              <span>{formatPaisePlain(invoice.netPaidPaise)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>BALANCE</span>
              <span>{formatPaisePlain(invoice.balanceDuePaise)}</span>
            </div>
          </div>
          <div className="my-2 border-t border-dashed border-[#111827]" />
          <p className="text-center text-[10px] font-bold">
            STATUS: {invoice.paymentStatus.toUpperCase()}
          </p>
        </>
      )}

      {mode === "receipt" && payment && (
        <>
          <div className="space-y-0.5 text-[10.5px]">
            <div className="flex justify-between">
              <span>Receipt:</span>
              <span className="font-bold">{payment.receiptNumber || "DEMO"}</span>
            </div>
            <div className="flex justify-between">
              <span>Payment ID:</span>
              <span>{payment.id}</span>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{formatBillingDate(payment.date)}</span>
            </div>
            <div className="flex justify-between">
              <span>Time:</span>
              <span>{formatBillingTime12h(payment.time)}</span>
            </div>
            <div className="flex justify-between">
              <span>Patient:</span>
              <span className="max-w-[175px] truncate font-semibold">{payment.patientName}</span>
            </div>
            <div className="flex justify-between">
              <span>Patient ID:</span>
              <span>{payment.patientId}</span>
            </div>
          </div>
          <div className="my-2 border-t border-dashed border-[#111827]" />
          <p className="mb-1 text-[10px] font-bold uppercase">Allocations</p>
          <div className="space-y-0.5 text-[10.5px]">
            {payment.allocations.map((a) => (
              <div key={a.id} className="flex justify-between">
                <span>{a.invoiceNumber}</span>
                <span className="tabular-nums">{formatPaisePlain(a.amountPaise)}</span>
              </div>
            ))}
          </div>
          <div className="my-2 border-t border-dashed border-[#111827]" />
          <p className="mb-1 text-[10px] font-bold uppercase">Payment Mode</p>
          <div className="space-y-0.5 text-[10.5px]">
            {payment.components.map((c) => (
              <div key={c.id} className="flex justify-between">
                <span>{c.method}</span>
                <span className="tabular-nums">{formatPaisePlain(c.amountPaise)}</span>
              </div>
            ))}
          </div>
          <div className="my-2 border-t border-dashed border-[#111827]" />
          <div className="flex justify-between text-[12px] font-bold tabular-nums">
            <span>RECEIVED</span>
            <span>₹{formatPaisePlain(payment.amountPaise)}</span>
          </div>
          {payment.tenderedCashPaise && payment.changeReturnedPaise ? (
            <div className="mt-1 space-y-0.5 text-[10px] tabular-nums">
              <div className="flex justify-between">
                <span>Cash Tendered</span>
                <span>{formatPaisePlain(payment.tenderedCashPaise)}</span>
              </div>
              <div className="flex justify-between">
                <span>Change Returned</span>
                <span>{formatPaisePlain(payment.changeReturnedPaise)}</span>
              </div>
            </div>
          ) : null}
          <p className="mt-2 text-center text-[10px]">By: {payment.collectedBy}</p>
        </>
      )}
      <div className="my-2 border-t border-dashed border-[#111827]" />
      <p className="text-center text-[10px] font-bold">DEMO RECEIPT · NO REAL PAYMENT</p>
      <p className="mt-0.5 text-center text-[9.5px]">Wishing you good health</p>
    </div>
  );
}

/** A4 / A5 Printable Invoice Sheet — supports all 6 Phase 08 templates */
export function PrintableInvoiceSheet({
  invoice,
  payments,
  adjustments,
  template,
  opts,
}: {
  invoice: BillingInvoice;
  payments: BillingPayment[];
  adjustments: InvoiceAdjustment[];
  template: InvoicePrintTemplate;
  opts: SharedPrintOptions;
}) {
  if (template === "thermal_80mm") {
    return (
      <ThermalInvoiceSheet
        invoice={invoice}
        mode="invoice"
        doctorName={opts.doctorName}
      />
    );
  }

  const isCompact = template === "a5_compact";
  const showLh = template === "preprinted_letterhead" ? false : (opts.showLetterhead ?? opts.prefs.showLetterhead);
  const displayItems =
    template === "consultation_only"
      ? invoice.items.filter(
          (i) =>
            i.category === "New Consultation" ||
            i.category === "Follow-up Consultation" ||
            i.category === "General Consultation" ||
            i.category === "Homeopathy Case Taking",
        )
      : invoice.items;
  const itemsToRender = displayItems.length > 0 ? displayItems : invoice.items;
  const linkedPayments = payments.filter(
    (p) => p.status === "Successful" && p.allocations.some((a) => a.invoiceId === invoice.id),
  );
  const linkedAdj = adjustments.filter((a) => a.invoiceId === invoice.id);
  const showWords = opts.showAmountInWords ?? opts.prefs.showAmountInWords;
  const showSig = opts.showSignatureSpace ?? opts.prefs.showSignatureSpace;
  const docTitle =
    template === "combined_bill"
      ? "Combined Bill"
      : template === "consultation_only"
        ? "Consultation Invoice"
        : invoice.lifecycleStatus === "Draft"
          ? "Draft Invoice"
          : "Tax / Clinic Invoice";

  return (
    <div
      className={`mx-auto bg-white text-[#0f172a] ${
        isCompact ? "w-[559px] p-6 text-[11.5px]" : "w-[794px] p-9 text-[12.5px]"
      } ${opts.monochrome ? "grayscale" : ""}`}
    >
      <ClinicLetterheadHeader
        opts={{ ...opts, showLetterhead: showLh }}
        title={docTitle}
        compact={isCompact}
      />

      {invoice.lifecycleStatus === "Draft" && (
        <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-amber-800">
          Draft — Not Yet Finalized · Do Not Issue as Receipt
        </div>
      )}
      {invoice.lifecycleStatus === "Cancelled" && (
        <div className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-red-800">
          Cancelled Invoice {invoice.cancelReason ? `— ${invoice.cancelReason}` : ""}
        </div>
      )}

      {/* Meta Grid */}
      <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
        <div className="space-y-0.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">Billed To</p>
          <p className="text-[13.5px] font-semibold text-[#0f172a]">{invoice.patientName}</p>
          <p className="font-mono text-[11px] text-[#475569]">Patient ID: {invoice.patientId}</p>
          {invoice.patientPhone && (
            <p className="text-[11px] text-[#64748b]">{invoice.patientPhone}</p>
          )}
        </div>
        <div className="space-y-0.5 text-right tabular-nums">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">Invoice Details</p>
          <p className="font-mono text-[13px] font-bold text-[#046c4b]">{invoice.invoiceNumber}</p>
          <p className="text-[11.5px] text-[#334155]">
            {formatBillingDate(invoice.date)} · {formatBillingTime12h(invoice.time)}
          </p>
          {invoice.dueDate && (
            <p className="text-[11px] text-[#64748b]">Due: {formatBillingDate(invoice.dueDate)}</p>
          )}
          {invoice.caseNumber && (
            <p className="font-mono text-[10.5px] text-[#64748b]">Ref: {invoice.caseNumber}</p>
          )}
        </div>
      </div>

      {/* Item Table — strictly NO clinical diagnosis or private doctor notes */}
      <table data-mono={!!opts.monochrome} className="clinic-document clinic-print-table mt-5 w-full border-collapse text-left">
        <thead>
          <tr
            className={`border-y text-[10.5px] font-semibold uppercase tracking-wide ${
              opts.monochrome
                ? "border-[#111827] bg-[#f1f5f9] text-[#111827]"
                : "border-[#cbd5e1] bg-[#f0f7f4] text-[#1b4a3a]"
            }`}
          >
            <th className="px-2.5 py-2">#</th>
            <th className="px-2.5 py-2">Service / Item</th>
            <th className="px-2 py-2 text-center">Qty</th>
            <th className="px-2 py-2 text-right">Rate</th>
            <th className="px-2 py-2 text-right">Discount</th>
            {invoice.taxEnabledSnapshot && <th className="px-2 py-2 text-right">{invoice.taxLabelSnapshot || "Tax"}</th>}
            <th className="px-2.5 py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e2e8f0]">
          {itemsToRender.map((item, idx) => (
            <tr key={item.id}>
              <td className="px-2.5 py-2.5 text-[#64748b] tabular-nums">{idx + 1}</td>
              <td className="px-2.5 py-2.5">
                <p className="font-medium text-[#0f172a]">{item.name}</p>
                {item.complimentary && (
                  <p className="text-[10px] italic text-[#046c4b]">Complimentary service</p>
                )}
              </td>
              <td className="px-2 py-2.5 text-center tabular-nums">{item.quantity}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">
                {formatPaiseINR(item.unitPricePaise)}
              </td>
              <td className="px-2 py-2.5 text-right tabular-nums text-[#64748b]">
                {item.discountPaise > 0 ? `-${formatPaiseINR(item.discountPaise)}` : "—"}
              </td>
              {invoice.taxEnabledSnapshot && (
                <td className="px-2 py-2.5 text-right tabular-nums text-[#64748b]">
                  {formatPaiseINR(item.taxPaise)}
                </td>
              )}
              <td className="px-2.5 py-2.5 text-right font-semibold tabular-nums text-[#0f172a]">
                {formatPaiseINR(item.netAmountPaise)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="mt-5 flex items-start justify-between gap-6">
        <div className="max-w-[360px] space-y-2 text-[11px] text-[#475569]">
          {showWords && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
                Amount in Words
              </p>
              <p className="mt-0.5 font-medium text-[#0f172a]">
                {amountInWordsINR(invoice.netInvoiceValuePaise || invoice.invoiceTotalPaise)}
              </p>
            </div>
          )}
          <p className="text-[11px]">
            Payment Status:{" "}
            <strong className="text-[#0f172a]">{invoice.paymentStatus}</strong>
          </p>
          {invoice.remarks && (
            <p className="rounded-md bg-[#f8fafc] p-2 text-[10.5px] text-[#475569]">
              Note: {invoice.remarks}
            </p>
          )}
          {linkedPayments.length > 0 && (
            <div className="pt-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
                Payments Applied
              </p>
              {linkedPayments.map((p) => {
                const alloc = p.allocations.find((a) => a.invoiceId === invoice.id);
                return (
                  <p key={p.id} className="font-mono text-[10.5px] text-[#334155]">
                    {p.receiptNumber} · {formatBillingDate(p.date)} · {p.primaryMethod} ·{" "}
                    {formatPaiseINR(alloc?.amountPaise ?? p.amountPaise)}
                  </p>
                );
              })}
            </div>
          )}
        </div>

        <div className="w-[240px] space-y-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-[12px] tabular-nums">
          <div className="flex justify-between text-[#475569]">
            <span>Subtotal</span>
            <span>{formatPaiseINR(invoice.subtotalPaise)}</span>
          </div>
          {invoice.totalDiscountPaise > 0 && (
            <div className="flex justify-between text-[#046c4b]">
              <span>Total Discount</span>
              <span>-{formatPaiseINR(invoice.totalDiscountPaise)}</span>
            </div>
          )}
          {invoice.taxPaise > 0 && (
            <div className="flex justify-between text-[#475569]">
              <span>{invoice.taxLabelSnapshot || "Tax"}</span>
              <span>{formatPaiseINR(invoice.taxPaise)}</span>
            </div>
          )}
          {invoice.roundOffPaise !== 0 && (
            <div className="flex justify-between text-[#475569]">
              <span>Round-off</span>
              <span>
                {invoice.roundOffPaise > 0 ? "+" : ""}
                {formatPaiseINR(invoice.roundOffPaise, true)}
              </span>
            </div>
          )}
          {linkedAdj.length > 0 && (
            <div className="flex justify-between text-[#1d4ed8]">
              <span>Credit Adjustments</span>
              <span>-{formatPaiseINR(invoice.creditAdjustmentsPaise)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-[#cbd5e1] pt-2 text-[14px] font-bold text-[#0f172a]">
            <span>Net Total</span>
            <span>{formatPaiseINR(invoice.netInvoiceValuePaise || invoice.invoiceTotalPaise)}</span>
          </div>
          <div className="flex justify-between text-[#046c4b]">
            <span>Net Paid</span>
            <span className="font-semibold">{formatPaiseINR(invoice.netPaidPaise)}</span>
          </div>
          {invoice.refundedPaise > 0 && (
            <div className="flex justify-between text-[#b42318]">
              <span>Refunded</span>
              <span>{formatPaiseINR(invoice.refundedPaise)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-[#cbd5e1] pt-1.5 font-bold">
            <span>Balance Due</span>
            <span className={invoice.balanceDuePaise > 0 ? "text-[#b42318]" : "text-[#046c4b]"}>
              {formatPaiseINR(invoice.balanceDuePaise)}
            </span>
          </div>
        </div>
      </div>

      {/* Footer & Signature */}
      <div className="mt-8 flex items-end justify-between border-t border-[#e2e8f0] pt-4 text-[10.5px] text-[#64748b]">
        <p className="max-w-[420px] leading-relaxed">{opts.prefs.footerText}</p>
        {showSig && (
          <div className="w-[170px] text-center">
            <div className="h-9 border-b border-[#94a3b8]" />
            <p className="mt-1 font-medium text-[#334155]">Authorized Signatory</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Separate Payment Receipt (A4 / A5 / 80mm thermal) — only for Successful payments */
export function PrintableReceiptSheet({
  payment,
  paperSize,
  opts,
}: {
  payment: BillingPayment;
  paperSize: PrintPaperSize;
  opts: SharedPrintOptions;
}) {
  if (paperSize === "80mm") {
    return (
      <ThermalInvoiceSheet
        payment={payment}
        mode="receipt"
        doctorName={opts.doctorName}
      />
    );
  }
  const isCompact = paperSize === "A5";
  return (
    <div
      className={`mx-auto bg-white text-[#0f172a] ${
        isCompact ? "w-[559px] p-6 text-[12px]" : "w-[794px] p-9 text-[12.5px]"
      } ${opts.monochrome ? "grayscale" : ""}`}
    >
      <ClinicLetterheadHeader opts={opts} title="Payment Receipt" compact={isCompact} />
      <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">Received From</p>
          <p className="text-[14px] font-semibold">{payment.patientName}</p>
          <p className="font-mono text-[11px] text-[#475569]">Patient ID: {payment.patientId}</p>
        </div>
        <div className="text-right tabular-nums">
          <p className="font-mono text-[13px] font-bold text-[#046c4b]">
            {payment.receiptNumber || "DEMO-PENDING"}
          </p>
          <p className="font-mono text-[11px] text-[#64748b]">Payment ID: {payment.id}</p>
          <p className="text-[11px] text-[#334155]">
            {formatBillingDate(payment.date)} · {formatBillingTime12h(payment.time)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border-2 border-[#046c4b]/20 bg-[#edf6f2]/60 p-4 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1b4a3a]">
          Amount Received
        </p>
        <p className="mt-1 text-[28px] font-bold text-[#046c4b] tabular-nums">
          {formatPaiseINR(payment.amountPaise, true)}
        </p>
        <p className="mt-1 text-[11.5px] font-medium text-[#334155]">
          {amountInWordsINR(payment.amountPaise)}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-[#e2e8f0] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
            Payment Method Breakdown
          </p>
          <div className="mt-2 space-y-1 text-[12px] tabular-nums">
            {payment.components.map((c) => (
              <div key={c.id} className="flex justify-between">
                <span>
                  {c.method}{" "}
                  <span className="font-mono text-[10px] text-[#64748b]">({c.reference})</span>
                </span>
                <span className="font-semibold">{formatPaiseINR(c.amountPaise)}</span>
              </div>
            ))}
          </div>
          {payment.tenderedCashPaise && payment.changeReturnedPaise ? (
            <div className="mt-2 border-t border-dashed border-[#cbd5e1] pt-1.5 text-[11px] text-[#475569] tabular-nums">
              Cash tendered: {formatPaiseINR(payment.tenderedCashPaise)} · Change returned:{" "}
              {formatPaiseINR(payment.changeReturnedPaise)}
            </div>
          ) : null}
        </div>
        <div className="rounded-lg border border-[#e2e8f0] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
            Invoice Allocations
          </p>
          <div className="mt-2 space-y-1 text-[12px] tabular-nums">
            {payment.allocations.map((a) => (
              <div key={a.id} className="flex justify-between">
                <span className="font-mono">
                  {a.invoiceNumber}
                  {a.isPreviousOutstanding ? " (Prev. Due)" : ""}
                </span>
                <span className="font-semibold">{formatPaiseINR(a.amountPaise)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 flex items-end justify-between border-t border-[#e2e8f0] pt-4 text-[10.5px] text-[#64748b]">
        <div>
          <p>Collected by: <strong className="text-[#334155]">{payment.collectedBy}</strong></p>
          <p className="mt-1">Simulated demo receipt — no real payment was processed.</p>
        </div>
        <div className="w-[170px] text-center">
          <div className="h-9 border-b border-[#94a3b8]" />
          <p className="mt-1 font-medium text-[#334155]">Authorized Signatory</p>
        </div>
      </div>
    </div>
  );
}

/** Refund Receipt Sheet */
export function PrintableRefundSheet({
  refund,
  opts,
}: {
  refund: BillingRefund;
  opts: SharedPrintOptions;
}) {
  return (
    <div className="mx-auto w-[680px] bg-white p-8 text-[12.5px] text-[#0f172a]">
      <ClinicLetterheadHeader opts={opts} title="Refund Receipt" compact />
      <div className="mt-4 grid grid-cols-2 gap-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
        <div>
          <p className="text-[10px] font-semibold uppercase text-[#64748b]">Patient</p>
          <p className="font-semibold">{refund.patientName}</p>
          <p className="font-mono text-[11px] text-[#475569]">{refund.patientId}</p>
        </div>
        <div className="text-right tabular-nums">
          <p className="font-mono font-bold text-[#b42318]">{refund.id}</p>
          <p className="text-[11px] text-[#475569]">
            {formatBillingDate(refund.date)} · {formatBillingTime12h(refund.time)}
          </p>
        </div>
      </div>
      <div className="mt-4 space-y-2 rounded-xl border border-[#e2e8f0] p-4 tabular-nums">
        <div className="flex justify-between">
          <span className="text-[#475569]">Original Payment / Receipt</span>
          <span className="font-mono font-medium">
            {refund.paymentId} ({refund.receiptNumber})
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#475569]">Original Invoice</span>
          <span className="font-mono font-medium">{refund.invoiceNumber}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#475569]">Original Payment Amount</span>
          <span>{formatPaiseINR(refund.originalPaymentAmountPaise)}</span>
        </div>
        <div className="flex justify-between border-t border-[#e2e8f0] pt-2 text-[15px] font-bold text-[#b42318]">
          <span>Refund Amount ({refund.refundMethod})</span>
          <span>{formatPaiseINR(refund.refundAmountPaise, true)}</span>
        </div>
        <div className="flex justify-between text-[12px]">
          <span className="text-[#475569]">Reason</span>
          <span>{refund.customReason || refund.reason}</span>
        </div>
      </div>
      <div className="mt-8 flex items-end justify-between border-t border-[#e2e8f0] pt-4 text-[11px] text-[#64748b]">
        <p>Approved by: {refund.approvedBy} · DEMO REFUND</p>
        <div className="w-[160px] text-center">
          <div className="h-8 border-b border-[#94a3b8]" />
          <p className="mt-1">Authorized Signatory</p>
        </div>
      </div>
    </div>
  );
}

/** Patient Ledger Statement Print Sheet */
export function PrintableLedgerSheet({
  patientName,
  patientId,
  entries,
  closingBalancePaise,
  opts,
}: {
  patientName: string;
  patientId: string;
  entries: PatientLedgerEntry[];
  closingBalancePaise: number;
  opts: SharedPrintOptions;
}) {
  return (
    <div className="mx-auto w-[794px] bg-white p-8 text-[12px] text-[#0f172a]">
      <ClinicLetterheadHeader opts={opts} title="Patient Statement" compact />
      <div className="mt-4 flex justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5">
        <div>
          <p className="font-semibold text-[#0f172a]">{patientName}</p>
          <p className="font-mono text-[11px] text-[#475569]">Patient ID: {patientId}</p>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-[10px] uppercase text-[#64748b]">Closing Balance</p>
          <p className={`text-[15px] font-bold ${closingBalancePaise > 0 ? "text-[#b42318]" : "text-[#046c4b]"}`}>
            {formatPaiseINR(closingBalancePaise)}
          </p>
        </div>
      </div>
      <table data-mono={!!opts.monochrome} className="clinic-document clinic-print-table mt-4 w-full border-collapse text-left text-[11.5px]">
        <thead>
          <tr className="border-y border-[#cbd5e1] bg-[#f8fafc] text-[10.5px] font-semibold uppercase text-[#475569]">
            <th className="px-2 py-2">Date</th>
            <th className="px-2 py-2">Reference</th>
            <th className="px-2 py-2">Description</th>
            <th className="px-2 py-2 text-right">Debit</th>
            <th className="px-2 py-2 text-right">Credit</th>
            <th className="px-2 py-2 text-right">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e2e8f0] tabular-nums">
          {entries.map((e) => (
            <tr key={e.id}>
              <td className="px-2 py-2 whitespace-nowrap">{formatBillingDate(e.date)}</td>
              <td className="px-2 py-2 font-mono text-[10.5px]">{e.reference}</td>
              <td className="px-2 py-2">{e.description}</td>
              <td className="px-2 py-2 text-right">{e.debitPaise > 0 ? formatPaiseINR(e.debitPaise) : "—"}</td>
              <td className="px-2 py-2 text-right text-[#046c4b]">{e.creditPaise > 0 ? formatPaiseINR(e.creditPaise) : "—"}</td>
              <td className="px-2 py-2 text-right font-semibold">{formatPaiseINR(e.runningBalancePaise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-6 text-center text-[10px] text-[#64748b]">
        DEMO STATEMENT — Excludes clinical notes and diagnoses.
      </p>
    </div>
  );
}

/** A4 Daily Closing Report Print Sheet */
export function PrintableDailyClosingSheet({
  dateISO,
  snapshot,
  closingRemarks,
  preparedBy,
  detailed = true,
  opts,
}: {
  dateISO: string;
  snapshot: DailyClosingSnapshot;
  closingRemarks?: string;
  preparedBy?: string;
  detailed?: boolean;
  opts: SharedPrintOptions;
}) {
  return (
    <div className="mx-auto w-[794px] bg-white p-8 text-[12px] text-[#0f172a]">
      <ClinicLetterheadHeader opts={opts} title="Daily Closing Report" compact />
      <div className="mt-4 flex justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2.5">
        <div>
          <p className="text-[10px] font-semibold uppercase text-[#64748b]">Clinic Date</p>
          <p className="text-[14px] font-bold">{formatBillingDate(dateISO)}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase text-[#64748b]">Cash Status</p>
          <p className="text-[13px] font-bold">{snapshot.cashStatus}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 tabular-nums">
        <div className="rounded-lg border border-[#e2e8f0] p-3 space-y-1">
          <p className="text-[10.5px] font-bold uppercase text-[#1b4a3a]">Billing &amp; Collections</p>
          <div className="flex justify-between"><span>Invoices Issued ({snapshot.todaysInvoiceCount})</span><span>{formatPaiseINR(snapshot.todaysBilledPaise)}</span></div>
          <div className="flex justify-between"><span>Discounts Allowed</span><span>{formatPaiseINR(snapshot.todaysDiscountsPaise)}</span></div>
          <div className="flex justify-between"><span>Gross Collection</span><span className="font-semibold">{formatPaiseINR(snapshot.todaysGrossCollectionPaise)}</span></div>
          <div className="flex justify-between text-[11px] text-[#64748b]"><span>↳ From Today&apos;s Invoices</span><span>{formatPaiseINR(snapshot.collectionsFromTodayInvoicesPaise)}</span></div>
          <div className="flex justify-between text-[11px] text-[#64748b]"><span>↳ Older Dues Collected</span><span>{formatPaiseINR(snapshot.collectionsFromOlderInvoicesPaise)}</span></div>
          <div className="flex justify-between text-[#b42318]"><span>Refunds Issued</span><span>-{formatPaiseINR(snapshot.todaysRefundsPaise)}</span></div>
          <div className="flex justify-between border-t border-[#e2e8f0] pt-1 font-bold"><span>Net Collection</span><span className="text-[#046c4b]">{formatPaiseINR(snapshot.netCollectionPaise)}</span></div>
          <div className="flex justify-between text-[11px] text-[#475569]"><span>Closing Outstanding</span><span>{formatPaiseINR(snapshot.closingOutstandingPaise)}</span></div>
        </div>
        <div className="rounded-lg border border-[#e2e8f0] p-3 space-y-1">
          <p className="text-[10.5px] font-bold uppercase text-[#1b4a3a]">Cash Drawer Reconciliation</p>
          <div className="flex justify-between"><span>Opening Cash</span><span>{formatPaiseINR(snapshot.openingCashPaise)}</span></div>
          <div className="flex justify-between"><span>+ Cash Payments</span><span>{formatPaiseINR(snapshot.cashCollectedPaise)}</span></div>
          <div className="flex justify-between"><span>+ Other Cash In</span><span>{formatPaiseINR(snapshot.otherCashInPaise)}</span></div>
          <div className="flex justify-between text-[#b42318]"><span>− Cash Refunds</span><span>-{formatPaiseINR(snapshot.cashRefundsPaise)}</span></div>
          <div className="flex justify-between text-[#b42318]"><span>− Cash Expenses</span><span>-{formatPaiseINR(snapshot.cashExpensesPaise)}</span></div>
          <div className="flex justify-between text-[#b42318]"><span>− Withdrawals / Deposits</span><span>-{formatPaiseINR(snapshot.cashWithdrawalsPaise)}</span></div>
          <div className="flex justify-between border-t border-[#e2e8f0] pt-1 font-semibold"><span>Expected Cash</span><span>{formatPaiseINR(snapshot.expectedCashPaise)}</span></div>
          <div className="flex justify-between font-semibold"><span>Actual Cash Counted</span><span>{formatPaiseINR(snapshot.actualCashPaise)}</span></div>
          <div className="flex justify-between font-bold">
            <span>Difference</span>
            <span className={snapshot.differencePaise < 0 ? "text-[#b42318]" : snapshot.differencePaise > 0 ? "text-[#b45309]" : "text-[#046c4b]"}>
              {snapshot.differencePaise > 0 ? "+" : ""}
              {formatPaiseINR(snapshot.differencePaise)}
            </span>
          </div>
        </div>
      </div>

      {detailed && (
        <table data-mono={!!opts.monochrome} className="clinic-document clinic-print-table mt-4 w-full border-collapse text-left text-[11.5px]">
          <thead>
            <tr className="border-y border-[#cbd5e1] bg-[#f8fafc] text-[10px] font-semibold uppercase text-[#475569]">
              <th className="px-2.5 py-2">Payment Method</th>
              <th className="px-2.5 py-2 text-center">Txns</th>
              <th className="px-2.5 py-2 text-right">Gross</th>
              <th className="px-2.5 py-2 text-right">Refunds</th>
              <th className="px-2.5 py-2 text-right">Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e2e8f0] tabular-nums">
            {snapshot.methodTotals.map((m) => (
              <tr key={m.method}>
                <td className="px-2.5 py-1.5 font-medium">{m.method}</td>
                <td className="px-2.5 py-1.5 text-center">{m.count}</td>
                <td className="px-2.5 py-1.5 text-right">{formatPaiseINR(m.grossPaise)}</td>
                <td className="px-2.5 py-1.5 text-right text-[#b42318]">{m.refundPaise > 0 ? `-${formatPaiseINR(m.refundPaise)}` : "—"}</td>
                <td className="px-2.5 py-1.5 text-right font-semibold">{formatPaiseINR(m.netPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {closingRemarks && (
        <p className="mt-4 rounded-lg bg-[#f8fafc] p-2.5 text-[11px] text-[#334155]">
          <strong>Closing Remarks:</strong> {closingRemarks}
        </p>
      )}

      <div className="mt-10 grid grid-cols-2 gap-10 border-t border-[#e2e8f0] pt-4 text-[11px] text-[#475569]">
        <div>
          <p>Prepared by: <strong>{preparedBy ?? "Clinic Staff"}</strong></p>
          <p className="mt-1 text-[10px] text-[#94a3b8]">DEMO REPORT — Frontend Demonstration Only</p>
        </div>
        <div className="text-right">
          <div className="ml-auto h-8 w-[180px] border-b border-[#94a3b8]" />
          <p className="mt-1 font-medium">Verified By (Dr. {clinic.doctor})</p>
        </div>
      </div>
    </div>
  );
}
