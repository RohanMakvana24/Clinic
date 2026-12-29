"use client";

import {
  CheckCircle2,
  CreditCard,
  Eye,
  Printer,
  ReceiptText,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PatientLedgerView } from "@/components/admin/billing/PatientLedgerView";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  EmptyState,
  FormField,
  Input,
  Modal,
  Select,
  SideDrawer,
  StatusBadge,
} from "@/components/admin/ui";
import {
  computeInvoiceFinancialState,
  DEFAULT_BILLING_PREFERENCES,
  formatPaiseINR,
} from "@/lib/admin-billing";
import { formatDate, formatINR, toISODate } from "@/lib/admin-format";
import type { Invoice, Patient, Payment, PaymentMethod } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";

type BillingTabProps = {
  patient: Patient;
  invoices: Invoice[];
  payments: Payment[];
  isArchived: boolean;
  onGenerateBill: () => void;
  onRecordPayment: (input: Omit<Payment, "id">) => void;
};

export function BillingTab({
  patient,
  invoices,
  payments,
  isArchived,
  onGenerateBill,
  onRecordPayment,
}: BillingTabProps) {
  const { state } = useClinicStore();
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [viewLedger, setViewLedger] = useState(false);

  useEffect(() => {
    if (!previewInvoice) return;
    document.body.classList.add("admin-printing-receipt");
    return () => {
      document.body.classList.remove("admin-printing-receipt");
    };
  }, [previewInvoice]);

  const p8Invoices = useMemo(
    () => (state?.billingInvoices ?? []).filter((i) => i.patientId === patient.id),
    [state?.billingInvoices, patient.id],
  );
  const p8Payments = useMemo(
    () => (state?.billingPayments ?? []).filter((p) => p.patientId === patient.id),
    [state?.billingPayments, patient.id],
  );
  const p8Refunds = useMemo(
    () => (state?.billingRefunds ?? []).filter((r) => r.patientId === patient.id),
    [state?.billingRefunds, patient.id],
  );
  const p8Adjustments = useMemo(
    () => (state?.billingAdjustments ?? []),
    [state?.billingAdjustments],
  );

  const sortedInvoices = useMemo(
    () => [...invoices].sort((a, b) => b.date.localeCompare(a.date)),
    [invoices],
  );
  const sortedPayments = useMemo(
    () => [...payments].sort((a, b) => b.date.localeCompare(a.date)),
    [payments],
  );

  const totals = useMemo(() => {
    if (p8Invoices.length > 0) {
      let billed = 0;
      let paid = 0;
      let outstanding = 0;
      let adj = 0;
      let ref = 0;
      for (const inv of p8Invoices) {
        if (inv.lifecycleStatus === "Draft" || inv.lifecycleStatus === "Cancelled") continue;
        const fin = computeInvoiceFinancialState(inv, p8Payments, p8Refunds, p8Adjustments);
        billed += inv.invoiceTotalPaise;
        paid += fin.grossPaidPaise;
        outstanding += fin.balanceDuePaise;
        adj += fin.creditAdjustmentsPaise;
        ref += fin.refundedPaise;
      }
      return {
        totalBilled: billed / 100,
        totalPaid: paid / 100,
        outstanding: outstanding / 100,
        adjustmentsPaise: adj,
        refundsPaise: ref,
        usingP8: true,
      };
    }
    const totalBilled = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const totalPaid = payments
      .filter((p) => p.status === "Success")
      .reduce((sum, p) => sum + p.amount, 0);
    const outstanding = invoices.reduce((sum, inv) => sum + inv.balanceDue, 0);
    return {
      totalBilled,
      totalPaid,
      outstanding,
      adjustmentsPaise: 0,
      refundsPaise: 0,
      usingP8: false,
    };
  }, [invoices, payments, p8Invoices, p8Payments, p8Refunds, p8Adjustments]);

  return (
    <div className="space-y-5">
      {state?.pharmacy?.supplies.some(s => s.patient === patient.id) && (
        <Link className="text-sm font-semibold text-emerald-800" href={`/admin/pharmacy/dispensing/history/${encodeURIComponent(patient.id)}`}>View dispensing history →</Link>
      )}
      {/* Header + Totals */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-5 py-3.5">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[#162123]">
            Billing &amp; Payments
          </h3>
          <p className="text-[12.5px] text-[#647175]">
            Invoices and payments strictly linked to {patient.name} ({patient.id}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewLedger((v) => !v)}
          >
            {viewLedger ? "View Summary Tables" : "Open Full Ledger"}
          </Button>
          {!isArchived && (
            <Link
              href={`/admin/billing/new?patientId=${encodeURIComponent(patient.id)}`}
              className="inline-flex h-8 items-center rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#046c4b] hover:bg-[#edf6f2]"
            >
              Full Invoice Builder
            </Link>
          )}
          <Button
            size="sm"
            icon={ReceiptText}
            disabled={isArchived}
            onClick={onGenerateBill}
          >
            Generate Bill
          </Button>
        </div>
      </div>

      {totals.usingP8 && (totals.adjustmentsPaise > 0 || totals.refundsPaise > 0) && (
        <div className="flex flex-wrap gap-4 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] px-4 py-2 text-[12px] text-[#475569] tabular-nums">
          <span>
            Credit Adjustments: <strong className="text-[#1d4ed8]">{formatPaiseINR(totals.adjustmentsPaise)}</strong>
          </span>
          <span>
            Refunds Completed: <strong className="text-[#b42318]">{formatPaiseINR(totals.refundsPaise)}</strong>
          </span>
        </div>
      )}

      {viewLedger && state ? (
        <PatientLedgerView
          patientId={patient.id}
          patientName={patient.name}
          invoices={p8Invoices}
          payments={p8Payments}
          refunds={p8Refunds}
          adjustments={p8Adjustments}
          prefs={state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES}
          doctorName={state.doctor.name}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <p className="text-[12px] font-medium text-[#647175]">Total Billed</p>
          <p className="mt-1.5 text-[24px] font-semibold leading-none text-[#162123] tabular-nums">
            {formatINR(totals.totalBilled)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#7a878a]">
            {invoices.length} invoice{invoices.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#cde3d9] bg-[#edf6f2]/60 p-4">
          <p className="text-[12px] font-medium text-[#1b4a3a]">Total Paid</p>
          <p className="mt-1.5 text-[24px] font-semibold leading-none text-[#046c4b] tabular-nums">
            {formatINR(totals.totalPaid)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#2d6a54]">
            {payments.filter((p) => p.status === "Success").length} successful receipt
            {payments.filter((p) => p.status === "Success").length === 1 ? "" : "s"}
          </p>
        </div>
        <div
          className={`rounded-[14px] border p-4 ${
            totals.outstanding > 0
              ? "border-[#f5c2c0] bg-[#fef7f6]"
              : "border-[#e5e9ec] bg-white"
          }`}
        >
          <p className="text-[12px] font-medium text-[#647175]">
            Outstanding Balance
          </p>
          <p
            className={`mt-1.5 text-[24px] font-semibold leading-none tabular-nums ${
              totals.outstanding > 0 ? "text-[#b42318]" : "text-[#046c4b]"
            }`}
          >
            {formatINR(totals.outstanding)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#7a878a]">
            {invoices.filter((i) => i.balanceDue > 0).length} open invoice
            {invoices.filter((i) => i.balanceDue > 0).length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Invoice History */}
      {sortedInvoices.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No invoices generated yet"
          description={`Create an invoice when billing consultation fees or medicines for ${patient.name}.`}
          action={
            !isArchived ? (
              <Button size="sm" icon={ReceiptText} onClick={onGenerateBill}>
                Generate Bill
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
          <div className="border-b border-[#eef1f3] px-5 py-3">
            <h4 className="text-[13.5px] font-semibold text-[#162123]">
              Invoice History ({sortedInvoices.length})
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-[13px]">
              <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
                <tr>
                  <th className="px-5 py-2.5">Invoice ID</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="px-3 py-2.5 text-right">Paid</th>
                  <th className="px-3 py-2.5 text-right">Balance</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f3f4]">
                {sortedInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#f7faf9]">
                    <td className="px-5 py-3 font-mono text-[12px] font-semibold text-[#046c4b]">
                      {inv.id}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-[#475458]">
                      {formatDate(inv.date)}
                    </td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums text-[#162123]">
                      {formatINR(inv.totalAmount)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[#046c4b]">
                      {formatINR(inv.paidAmount)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-semibold tabular-nums ${
                        inv.balanceDue > 0 ? "text-[#b42318]" : "text-[#475458]"
                      }`}
                    >
                      {formatINR(inv.balanceDue)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {inv.balanceDue > 0 && !isArchived && (
                          <Button
                            size="sm"
                            icon={CreditCard}
                            onClick={() => setPayingInvoice(inv)}
                          >
                            Record Payment
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Eye}
                          onClick={() => setPreviewInvoice(inv)}
                        >
                          View
                        </Button>
                        <button
                          type="button"
                          aria-label={`Print receipt for ${inv.id}`}
                          onClick={() => setPreviewInvoice(inv)}
                          className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#dce3e1] bg-white text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                        >
                          <Printer className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Payment History */}
      <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        <div className="border-b border-[#eef1f3] px-5 py-3">
          <h4 className="text-[13.5px] font-semibold text-[#162123]">
            Payment History ({sortedPayments.length})
          </h4>
        </div>
        {sortedPayments.length === 0 ? (
          <p className="px-5 py-6 text-[13px] text-[#6d7a7d]">
            No payments recorded for this patient yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-left text-[13px]">
              <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
                <tr>
                  <th className="px-5 py-2.5">Payment ID</th>
                  <th className="px-3 py-2.5">Invoice</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-5 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f3f4]">
                {sortedPayments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-[#f7faf9]">
                    <td className="px-5 py-3 font-mono text-[12px] font-medium text-[#162123]">
                      {pay.id}
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] text-[#046c4b]">
                      {pay.invoiceId}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-[#475458]">
                      {formatDate(pay.date)}
                    </td>
                    <td className="px-3 py-3 text-[#2c383b]">{pay.method}</td>
                    <td className="px-3 py-3 font-mono text-[11.5px] text-[#647175]">
                      {pay.reference}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#046c4b]">
                      {formatINR(pay.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={pay.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Record Payment Drawer */}
      {payingInvoice && (
        <RecordPaymentDrawer
          invoice={payingInvoice}
          onClose={() => setPayingInvoice(null)}
          onSubmit={(input) => {
            onRecordPayment(input);
            setPayingInvoice(null);
          }}
        />
      )}

      {/* Invoice / Receipt Print Modal */}
      {previewInvoice && (
        <Modal
          open={true}
          onClose={() => setPreviewInvoice(null)}
          title={`Invoice & Receipt — ${previewInvoice.id}`}
          size="md"
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setPreviewInvoice(null)}>
                Close
              </Button>
              <Button size="sm" icon={Printer} onClick={() => window.print()}>
                Print Receipt
              </Button>
            </>
          }
        >
          <div className="admin-receipt-print-area space-y-4 rounded-xl border border-[#dfe5e3] bg-white p-5 text-[13px]">
            <div className="flex items-start justify-between border-b-2 border-[#046c4b] pb-3">
              <div>
                <p className="text-[16px] font-semibold text-[#046c4b]">
                  Aastha Homoeopathic Clinic
                </p>
                <p className="text-[12px] text-[#526063]">
                  {clinic.doctor}, {clinic.degree}
                </p>
                <p className="mt-0.5 max-w-[260px] text-[11px] text-[#6d7a7d]">
                  {clinic.address}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#edf6f2] px-2 py-0.5 text-[11px] font-semibold text-[#046c4b]">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  {previewInvoice.status}
                </span>
                <p className="mt-1 font-mono text-[13px] font-bold text-[#162123]">
                  {previewInvoice.id}
                </p>
                <p className="text-[11px] text-[#6d7a7d] tabular-nums">
                  {formatDate(previewInvoice.date)}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] text-[#6d7a7d]">Billed To</p>
              <p className="font-semibold text-[#162123]">
                {patient.name}{" "}
                <span className="font-mono text-[11.5px] font-normal text-[#647175]">
                  ({patient.id})
                </span>
              </p>
            </div>

            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead>
                <tr className="border-y border-[#eef1f3] text-[#647175]">
                  <th className="py-2">Description</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3f5f4]">
                {previewInvoice.lineItems.map((line, i) => (
                  <tr key={i}>
                    <td className="py-2 text-[#2c383b]">{line.description}</td>
                    <td className="py-2 text-right font-medium tabular-nums text-[#162123]">
                      {formatINR(line.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 border-t border-[#eef1f3] pt-3 tabular-nums">
              <div className="flex justify-between text-[#526063]">
                <span>Subtotal</span>
                <span>{formatINR(previewInvoice.subtotal)}</span>
              </div>
              {previewInvoice.discount > 0 && (
                <div className="flex justify-between text-[#046c4b]">
                  <span>Discount</span>
                  <span>-{formatINR(previewInvoice.discount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#eef1f3] pt-2 text-[14.5px] font-semibold text-[#162123]">
                <span>Total</span>
                <span>{formatINR(previewInvoice.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-[#046c4b]">
                <span>Paid</span>
                <span className="font-semibold">
                  {formatINR(previewInvoice.paidAmount)}
                </span>
              </div>
              {previewInvoice.balanceDue > 0 && (
                <div className="flex justify-between text-[#b42318]">
                  <span>Balance Due</span>
                  <span className="font-semibold">
                    {formatINR(previewInvoice.balanceDue)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function RecordPaymentDrawer({
  invoice,
  onClose,
  onSubmit,
}: {
  invoice: Invoice;
  onClose: () => void;
  onSubmit: (input: Omit<Payment, "id">) => void;
}) {
  const [amount, setAmount] = useState(String(invoice.balanceDue));
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [date, setDate] = useState(toISODate(new Date()));
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");

  const handleSave = () => {
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) {
      setError("Enter a payment amount greater than ₹0.");
      return;
    }
    if (val > invoice.balanceDue) {
      setError(`Amount cannot exceed balance due (${formatINR(invoice.balanceDue)}).`);
      return;
    }
    onSubmit({
      invoiceId: invoice.id,
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      date,
      amount: Math.round(val),
      method,
      reference: reference.trim() || `${method.toUpperCase()}-${String(Date.now()).slice(-6)}`,
      status: "Success",
    });
  };

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title={`Record Payment — ${invoice.id}`}
      description={`Outstanding balance: ${formatINR(invoice.balanceDue)}`}
      widthClass="max-w-[440px]"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" icon={CreditCard} onClick={handleSave}>
            Save Payment
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2 text-[12.5px] font-medium text-[#b42318]"
          >
            {error}
          </p>
        )}

        <FormField label="Amount Received (₹)" htmlFor="rp-amount" required>
          <Input
            id="rp-amount"
            type="number"
            min={1}
            max={invoice.balanceDue}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError("");
            }}
          />
        </FormField>

        <FormField label="Payment Method" htmlFor="rp-method" required>
          <Select
            id="rp-method"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            options={[
              { value: "UPI", label: "UPI" },
              { value: "Cash", label: "Cash" },
              { value: "Card", label: "Card" },
              { value: "Online", label: "Online" },
              { value: "Bank Transfer", label: "Bank Transfer" },
            ]}
          />
        </FormField>

        <FormField label="Payment Date" htmlFor="rp-date" required>
          <Input
            id="rp-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </FormField>

        <FormField
          label="Reference / Transaction ID"
          htmlFor="rp-ref"
          hint="Optional — auto-generated if left blank."
        >
          <Input
            id="rp-ref"
            placeholder="e.g. UPI-843920"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </FormField>
      </div>
    </SideDrawer>
  );
}
