"use client";

import { Download, Printer } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PrintableLedgerSheet } from "@/components/admin/billing/FinancialPrintSheets";
import { Button, DatePicker, EmptyState, Modal } from "@/components/admin/ui";
import {
  buildPatientLedger,
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatBillingTime12h,
  formatPaiseINR,
  formatPaisePlain,
  triggerCsvDownload,
} from "@/lib/admin-billing";
import type {
  BillingInvoice,
  BillingPayment,
  BillingPreferences,
  BillingRefund,
  InvoiceAdjustment,
} from "@/lib/admin-billing-types";

export function PatientLedgerView({
  patientId,
  patientName,
  invoices,
  payments,
  refunds,
  adjustments,
  prefs = DEFAULT_BILLING_PREFERENCES,
  doctorName,
}: {
  patientId: string;
  patientName: string;
  invoices: BillingInvoice[];
  payments: BillingPayment[];
  refunds: BillingRefund[];
  adjustments: InvoiceAdjustment[];
  prefs?: BillingPreferences;
  doctorName?: string;
}) {
  const [startISO, setStartISO] = useState("");
  const [endISO, setEndISO] = useState("");
  const [printOpen, setPrintOpen] = useState(false);

  const ledger = useMemo(
    () =>
      buildPatientLedger(patientId, invoices, payments, refunds, adjustments, {
        startISO: startISO || undefined,
        endISO: endISO || undefined,
      }),
    [patientId, invoices, payments, refunds, adjustments, startISO, endISO],
  );

  const exportCsv = () => {
    const headers = ["Date", "Time", "Type", "Reference", "Description", "Debit (INR)", "Credit (INR)", "Running Balance (INR)"];
    const rows = ledger.entries.map((e) => [
      e.date,
      e.time,
      e.kind,
      e.reference,
      `"${e.description.replace(/"/g, '""')}"`,
      formatPaisePlain(e.debitPaise),
      formatPaisePlain(e.creditPaise),
      formatPaisePlain(e.runningBalancePaise),
    ]);
    triggerCsvDownload(
      `ledger-${patientId}.csv`,
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n"),
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-[#e5eae8] bg-[#f8faf9] p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#5c696d]">From Date</label>
            <DatePicker value={startISO} onChange={(e) => setStartISO(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#5c696d]">To Date</label>
            <DatePicker value={endISO} onChange={(e) => setEndISO(e.target.value)} />
          </div>
          {(startISO || endISO) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStartISO("");
                setEndISO("");
              }}
            >
              Clear
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={ledger.entries.length === 0}>
            <Download className="size-3.5" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPrintOpen(true)} disabled={ledger.entries.length === 0}>
            <Printer className="size-3.5" />
            Print Statement
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-[#e5eae8] bg-white p-3">
          <p className="text-[11px] text-[#64748b]">Opening Balance</p>
          <p className="mt-0.5 text-[15px] font-semibold text-[#162123] tabular-nums">
            {formatPaiseINR(ledger.openingBalancePaise)}
          </p>
        </div>
        <div className="rounded-xl border border-[#e5eae8] bg-white p-3">
          <p className="text-[11px] text-[#64748b]">Debits (Invoices)</p>
          <p className="mt-0.5 text-[15px] font-semibold text-[#162123] tabular-nums">
            {formatPaiseINR(ledger.totalInvoicesPaise)}
          </p>
        </div>
        <div className="rounded-xl border border-[#e5eae8] bg-white p-3">
          <p className="text-[11px] text-[#64748b]">Credits (Payments)</p>
          <p className="mt-0.5 text-[15px] font-semibold text-[#046c4b] tabular-nums">
            {formatPaiseINR(ledger.totalPaymentsPaise)}
          </p>
        </div>
        <div className="rounded-xl border border-[#e5eae8] bg-white p-3">
          <p className="text-[11px] text-[#64748b]">Adj. / Refunds</p>
          <p className="mt-0.5 text-[14px] font-semibold text-[#475569] tabular-nums">
            -{formatPaiseINR(ledger.totalAdjustmentsPaise)} / +{formatPaiseINR(ledger.totalRefundsPaise)}
          </p>
        </div>
        <div className="rounded-xl border border-[#cfe3db] bg-[#edf6f2]/60 p-3">
          <p className="text-[11px] font-medium text-[#1b4a3a]">Closing Balance</p>
          <p
            className={`mt-0.5 text-[15px] font-bold tabular-nums ${
              ledger.closingBalancePaise > 0 ? "text-[#b42318]" : "text-[#046c4b]"
            }`}
          >
            {formatPaiseINR(ledger.closingBalancePaise)}
          </p>
        </div>
      </div>

      {/* Table */}
      {ledger.entries.length === 0 ? (
        <EmptyState
          icon={Printer}
          title="No ledger entries in this period"
          description="Issued invoices, successful payments, credit adjustments, and completed refunds appear here chronologically."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#dfe5e3] bg-white">
          <table className="w-full min-w-[700px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e5eae8] bg-[#f8faf9] text-[11px] font-semibold uppercase tracking-wide text-[#5c696d]">
                <th className="px-4 py-2.5">Date &amp; Time</th>
                <th className="px-3 py-2.5">Reference</th>
                <th className="px-3 py-2.5">Description</th>
                <th className="px-3 py-2.5 text-right">Debit</th>
                <th className="px-3 py-2.5 text-right">Credit</th>
                <th className="px-4 py-2.5 text-right">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f3] tabular-nums">
              {ledger.entries.map((e) => {
                const href =
                  e.kind === "invoice" || e.kind === "adjustment"
                    ? e.linkedId
                      ? `/admin/billing/${e.linkedId}`
                      : undefined
                    : e.kind === "payment" || e.kind === "refund"
                      ? e.linkedId
                        ? `/admin/payments/${e.linkedId}`
                        : undefined
                      : undefined;
                return (
                  <tr key={e.id} className="hover:bg-[#f8faf9]">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <p className="font-medium text-[#162123]">{formatBillingDate(e.date)}</p>
                      {e.kind !== "opening" && (
                        <p className="text-[11px] text-[#64748b]">{formatBillingTime12h(e.time)}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">
                      {href ? (
                        <Link href={href} className="text-[#046c4b] hover:underline">
                          {e.reference}
                        </Link>
                      ) : (
                        <span className="text-[#475569]">{e.reference}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[#334155]">{e.description}</td>
                    <td className="px-3 py-2.5 text-right text-[#162123]">
                      {e.debitPaise > 0 ? formatPaiseINR(e.debitPaise) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-[#046c4b]">
                      {e.creditPaise > 0 ? formatPaiseINR(e.creditPaise) : "—"}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-semibold ${
                        e.runningBalancePaise > 0 ? "text-[#b42318]" : "text-[#046c4b]"
                      }`}
                    >
                      {formatPaiseINR(e.runningBalancePaise)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Statement Print Modal */}
      <Modal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title={`Account Statement — ${patientName}`}
        size="xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setPrintOpen(false)}>
              Close
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" />
              Print / Save PDF
            </Button>
          </>
        }
      >
        <div className="admin-receipt-print-area overflow-x-auto rounded-lg border border-[#e5eae8] bg-[#f1f5f4] p-4">
          <PrintableLedgerSheet
            patientName={patientName}
            patientId={patientId}
            entries={ledger.entries}
            closingBalancePaise={ledger.closingBalancePaise}
            opts={{ prefs, doctorName }}
          />
        </div>
      </Modal>
    </div>
  );
}
