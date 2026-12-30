"use client";

import { ArrowLeft, CheckCircle2, Printer, RotateCcw, Wallet, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { PrintableReceiptSheet } from "@/components/admin/billing/FinancialPrintSheets";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Skeleton,
  StatusBadge,
} from "@/components/admin/ui";
import {
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatBillingTime12h,
  formatPaiseINR,
  getRemainingRefundablePaise,
} from "@/lib/admin-billing";
import type { PrintPaperSize } from "@/lib/admin-billing-types";
import { clinicActions } from "@/lib/admin-store";

export function PaymentDetailsClient({ paymentId }: { paymentId: string }) {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const [paperSize, setPaperSize] = useState<PrintPaperSize>("80mm");
  const [confirmNext, setConfirmNext] = useState<"Successful" | "Failed" | "Cancelled" | null>(null);

  if (!state) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  const payment = (state.billingPayments ?? []).find((p) => p.id === paymentId);
  if (!payment) {
    return (
      <EmptyState
        icon={Wallet}
        title="Payment not found"
        description={`No payment record matches ID ${paymentId}.`}
        action={
          <Link href="/admin/payments">
            <Button variant="primary" size="sm">
              Back to Payments
            </Button>
          </Link>
        }
      />
    );
  }

  const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
  const linkedRefunds = (state.billingRefunds ?? []).filter((r) => r.paymentId === payment.id);
  const refundablePaise = getRemainingRefundablePaise(payment, state.billingRefunds ?? []);

  const handleTransition = () => {
    if (!confirmNext) return;
    const res = clinicActions.confirmPendingPayment(
      payment.id,
      confirmNext,
      confirmNext === "Failed" ? "Failed during demo verification" : undefined,
    );
    if (res.ok) notify(`Payment updated to ${confirmNext}.`, "success");
    else notify(res.error, "error");
    setConfirmNext(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Wallet}
        title={payment.receiptNumber || `Payment ${payment.id}`}
        description={`Payment ID ${payment.id} · ${payment.patientName} (${payment.patientId})`}
        actions={
          <>
            <Link href="/admin/payments">
              <Button variant="outline" size="sm">
                <ArrowLeft className="size-4" />
                Back
              </Button>
            </Link>
            {payment.status === "Successful" && refundablePaise > 0 && (
              <Link href={`/admin/refunds?paymentId=${payment.id}`}>
                <Button variant="outline" size="sm">
                  <RotateCcw className="size-4 text-[#b42318]" />
                  Issue Refund
                </Button>
              </Link>
            )}
            {payment.status === "Successful" && (
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="size-4" />
                Print Receipt
              </Button>
            )}
          </>
        }
      />

      {/* Pending Action Banner */}
      {payment.status === "Pending" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="text-[13px] text-amber-900">
            <p className="font-semibold">Pending Demo Verification</p>
            <p className="text-[12px]">
              This simulated payment is awaiting confirmation. It does not count toward collections until confirmed.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" onClick={() => setConfirmNext("Successful")}>
              <CheckCircle2 className="size-4" />
              Confirm Received
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirmNext("Failed")}>
              <XCircle className="size-4 text-[#b42318]" />
              Mark Failed
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmNext("Cancelled")}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Details */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-[#dfe5e3] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#eef1f3] pb-3">
              <h2 className="text-[14.5px] font-semibold text-[#162123]">Transaction Summary</h2>
              <StatusBadge status={payment.status} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-[13px]">
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-[#64748b]">Amount Applied</dt>
                <dd className="mt-0.5 text-[22px] font-bold text-[#046c4b] tabular-nums">
                  {formatPaiseINR(payment.amountPaise, true)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-[#64748b]">Payment Date</dt>
                <dd className="mt-0.5 font-medium text-[#162123]">
                  {formatBillingDate(payment.date)} · {formatBillingTime12h(payment.time)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-[#64748b]">Patient</dt>
                <dd className="mt-0.5 font-medium text-[#162123]">
                  <Link href={`/admin/patients/${payment.patientId}`} className="text-[#046c4b] hover:underline">
                    {payment.patientName}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-[#64748b]">Collected By</dt>
                <dd className="mt-0.5 font-medium text-[#162123]">{payment.collectedBy}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-[#64748b]">Refundable Balance</dt>
                <dd className="mt-0.5 font-semibold text-[#162123] tabular-nums">
                  {formatPaiseINR(refundablePaise)}
                </dd>
              </div>
              {payment.tenderedCashPaise ? (
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-[#64748b]">Cash Tendered / Change</dt>
                  <dd className="mt-0.5 font-medium text-[#162123] tabular-nums">
                    {formatPaiseINR(payment.tenderedCashPaise)} /{" "}
                    {formatPaiseINR(payment.changeReturnedPaise ?? 0)}
                  </dd>
                </div>
              ) : null}
            </dl>
            {payment.failureReason && (
              <p className="mt-3 rounded-lg bg-[#fef3f2] px-3 py-2 text-[12.5px] text-[#b42318]">
                Reason: {payment.failureReason}
              </p>
            )}
            {payment.notes && (
              <p className="mt-3 rounded-lg bg-[#f8fafc] px-3 py-2 text-[12.5px] text-[#475569]">
                Note: {payment.notes}
              </p>
            )}
          </div>

          {/* Method Components */}
          <div className="rounded-2xl border border-[#dfe5e3] bg-white p-5">
            <h2 className="border-b border-[#eef1f3] pb-3 text-[14.5px] font-semibold text-[#162123]">
              Payment Method Breakdown
            </h2>
            <div className="mt-3 divide-y divide-[#eef1f3] text-[13px] tabular-nums">
              {payment.components.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[#162123]">{c.method}</p>
                    <p className="font-mono text-[11px] text-[#64748b]">{c.reference}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-[#162123]">{formatPaiseINR(c.amountPaise)}</p>
                    <StatusBadge status={c.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Invoice Allocations */}
          <div className="rounded-2xl border border-[#dfe5e3] bg-white p-5">
            <h2 className="border-b border-[#eef1f3] pb-3 text-[14.5px] font-semibold text-[#162123]">
              Allocated Invoices
            </h2>
            <div className="mt-3 divide-y divide-[#eef1f3] text-[13px] tabular-nums">
              {payment.allocations.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <Link
                      href={`/admin/billing/${a.invoiceId}`}
                      className="font-mono font-semibold text-[#046c4b] hover:underline"
                    >
                      {a.invoiceNumber}
                    </Link>
                    {a.isPreviousOutstanding && (
                      <span className="ml-2 text-[11px] text-[#64748b]">Previous due</span>
                    )}
                  </div>
                  <span className="font-semibold text-[#162123]">{formatPaiseINR(a.amountPaise)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Linked Refunds */}
          {linkedRefunds.length > 0 && (
            <div className="rounded-2xl border border-[#fecaca] bg-[#fff5f5] p-5">
              <h2 className="border-b border-[#fecaca] pb-2.5 text-[14px] font-semibold text-[#991b1b]">
                Linked Refunds ({linkedRefunds.length})
              </h2>
              <div className="mt-2 divide-y divide-[#fecaca]/60 text-[13px] tabular-nums">
                {linkedRefunds.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-mono font-semibold text-[#991b1b]">{r.id}</p>
                      <p className="text-[11.5px] text-[#7f1d1d]">
                        {formatBillingDate(r.date)} · {r.refundMethod} · {r.reason}
                      </p>
                    </div>
                    <span className="font-bold text-[#b42318]">
                      -{formatPaiseINR(r.refundAmountPaise)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Receipt Preview */}
        <div className="lg:col-span-5">
          {payment.status === "Successful" ? (
            <div className="rounded-2xl border border-[#dfe5e3] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[13.5px] font-semibold text-[#162123]">Receipt Preview</h2>
                <div className="flex items-center gap-1">
                  {(["80mm", "A5", "A4"] as PrintPaperSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setPaperSize(sz)}
                      className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] font-medium ${
                        paperSize === sz
                          ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                          : "border-[#dfe5e3] text-[#64748b]"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
              <div className="payment-receipt-sheet admin-receipt-print-area overflow-x-auto rounded-lg border border-[#e5eae8] bg-[#f1f5f4] p-3">
                <PrintableReceiptSheet
                  payment={payment}
                  paperSize={paperSize}
                  opts={{ prefs, doctorName: state.doctor.name }}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-6 text-center text-[13px] text-[#64748b]">
              Receipts are only issued for Successful payments.
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmNext)}
        onCancel={() => setConfirmNext(null)}
        onConfirm={handleTransition}
        title={`Mark payment as ${confirmNext}?`}
        description="This updates the payment record and automatically recalculates linked invoice balances."
        confirmLabel={`Mark ${confirmNext}`}
        tone={confirmNext === "Successful" ? "primary" : "danger"}
      />
    </div>
  );
}
