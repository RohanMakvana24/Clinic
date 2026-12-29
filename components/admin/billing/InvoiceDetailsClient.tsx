"use client";

import {
  ArrowLeft,
  Ban,
  Copy,
  CreditCard,
  FileMinus2,
  Printer,
  Receipt,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import {
  computeInvoiceFinancialState,
  formatBillingDate,
  formatBillingTime12h,
  formatPaiseINR,
  rupeesToPaise,
} from "@/lib/admin-billing";
import type { InvoiceAdjustment } from "@/lib/admin-billing-types";
import { PaymentCollectionDrawer } from "./PaymentCollectionDrawer";

export function InvoiceDetailsClient({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const { ready, state, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [showPayDrawer, setShowPayDrawer] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const [adjType, setAdjType] = useState<InvoiceAdjustment["type"]>("charge_reduction");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  const invoice = useMemo(
    () => (state?.billingInvoices ?? []).find((i) => i.id === invoiceId),
    [state, invoiceId],
  );

  const linked = useMemo(() => {
    if (!invoice || !state) return null;
    const payments = (state.billingPayments ?? []).filter((p) =>
      p.allocations.some((a) => a.invoiceId === invoice.id),
    );
    const refunds = (state.billingRefunds ?? []).filter((r) => r.invoiceId === invoice.id);
    const adjustments = (state.billingAdjustments ?? []).filter((a) => a.invoiceId === invoice.id);
    const fin = computeInvoiceFinancialState(
      invoice,
      state.billingPayments ?? [],
      state.billingRefunds ?? [],
      state.billingAdjustments ?? [],
    );
    return { payments, refunds, adjustments, fin };
  }, [invoice, state]);

  if (!ready || !state) {
    return <div className="p-8 text-[13px] text-[#647175]">Loading invoice…</div>;
  }

  if (!invoice || !linked) {
    return (
      <div className="space-y-4 rounded-[14px] border border-[#e5e9ec] bg-white p-6">
        <p className="text-[15px] font-semibold text-[#162123]">Invoice not found</p>
        <Link href="/admin/billing">
          <Button size="sm" icon={ArrowLeft}>
            Back to Billing
          </Button>
        </Link>
      </div>
    );
  }

  const handleAdjust = () => {
    const paise = rupeesToPaise(adjAmount);
    if (paise <= 0 || !adjReason.trim()) {
      notify("Enter a valid adjustment amount and reason.", "error");
      return;
    }
    const res = actions.createInvoiceAdjustment({
      invoiceId: invoice.id,
      type: adjType,
      adjustmentAmountPaise: paise,
      reason: adjReason,
    });
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Credit adjustment ${res.adjustment.id} recorded.`, "success");
    setShowAdjustModal(false);
    setAdjAmount("");
    setAdjReason("");
  };

  const handleCancel = () => {
    const res = actions.cancelBillingInvoice(invoice.id, cancelReason);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Invoice ${invoice.invoiceNumber} cancelled.`, "info");
    setShowCancelModal(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Receipt}
        title={invoice.invoiceNumber}
        description={`${invoice.patientName} (${invoice.patientId}) · ${formatBillingDate(invoice.date)} · ${formatBillingTime12h(invoice.time)}`}
        actions={
          <>
            <Link href="/admin/billing">
              <Button variant="outline" size="sm" icon={ArrowLeft}>
                Back
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              icon={Copy}
              onClick={() => {
                const copy = actions.duplicateInvoiceAsDraft(invoice.id);
                if (copy) {
                  notify("Duplicated as draft.", "success");
                  router.push(`/admin/billing/${copy.id}/edit`);
                }
              }}
            >
              Duplicate
            </Button>
            {invoice.lifecycleStatus !== "Draft" && invoice.lifecycleStatus !== "Cancelled" && (
              <>
                <Button variant="outline" size="sm" icon={FileMinus2} onClick={() => setShowAdjustModal(true)}>
                  Adjust
                </Button>
                <Button variant="outline" size="sm" icon={Ban} onClick={() => setShowCancelModal(true)}>
                  Cancel
                </Button>
              </>
            )}
            <Link href={`/admin/billing/${invoice.id}/print`}>
              <Button variant="outline" size="sm" icon={Printer}>
                Print
              </Button>
            </Link>
            {invoice.lifecycleStatus !== "Draft" &&
              invoice.lifecycleStatus !== "Cancelled" &&
              linked.fin.balanceDuePaise > 0 && (
                <Button size="sm" icon={CreditCard} onClick={() => setShowPayDrawer(true)}>
                  Record Payment
                </Button>
              )}
          </>
        }
      />

      {/* Top KPI strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <p className="text-[11.5px] text-[#647175]">Lifecycle / Payment</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusBadge status={invoice.lifecycleStatus} />
            <StatusBadge status={linked.fin.paymentStatus} />
          </div>
        </div>
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4 tabular-nums">
          <p className="text-[11.5px] text-[#647175]">Invoice Total</p>
          <p className="mt-1 text-[20px] font-bold text-[#162123]">
            {formatPaiseINR(invoice.invoiceTotalPaise)}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4 tabular-nums">
          <p className="text-[11.5px] text-[#647175]">Adjustments</p>
          <p className="mt-1 text-[20px] font-bold text-[#1d4ed8]">
            {formatPaiseINR(linked.fin.creditAdjustmentsPaise)}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#cde3d9] bg-[#edf6f2]/60 p-4 tabular-nums">
          <p className="text-[11.5px] text-[#1b4a3a]">Net Paid</p>
          <p className="mt-1 text-[20px] font-bold text-[#046c4b]">
            {formatPaiseINR(linked.fin.netPaidPaise)}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#f5c2c0] bg-[#fef7f6] p-4 tabular-nums">
          <p className="text-[11.5px] text-[#7a2e25]">Balance Due</p>
          <p className="mt-1 text-[20px] font-bold text-[#b42318]">
            {formatPaiseINR(linked.fin.balanceDuePaise)}
          </p>
        </div>
      </div>

      {/* Refundable Credit Alert if adjusted below net paid */}
      {linked.fin.creditBalancePaise > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-900">
          <span>
            This invoice carries a refundable credit balance of{" "}
            <strong>{formatPaiseINR(linked.fin.creditBalancePaise)}</strong> after adjustment.
          </span>
          <Link href={`/admin/refunds?invoiceId=${invoice.id}`}>
            <Button size="sm" icon={RotateCcw}>
              Process Eligible Refund
            </Button>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_1fr]">
        {/* Left: Items & Linked Payments */}
        <div className="space-y-5">
          <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
            <div className="flex items-center justify-between border-b border-[#eef1f3] px-5 py-3">
              <h3 className="text-[13.5px] font-semibold text-[#162123]">Service Item Snapshot</h3>
              <Link
                href={`/admin/patients/${invoice.patientId}?tab=billing`}
                className="text-[12px] font-semibold text-[#046c4b] hover:underline"
              >
                Patient Profile
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11px] font-semibold text-[#647175]">
                  <tr>
                    <th className="px-4 py-2.5">Item</th>
                    <th className="px-3 py-2.5 text-center">Qty</th>
                    <th className="px-3 py-2.5 text-right">Rate</th>
                    <th className="px-3 py-2.5 text-right">Disc.</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f3f4] tabular-nums">
                  {(invoice.issuedItemSnapshot ?? invoice.items).map((it) => (
                    <tr key={it.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-[#162123]">{it.name}</p>
                        <p className="text-[11px] text-[#647175]">{it.category}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center">{it.quantity}</td>
                      <td className="px-3 py-2.5 text-right">{formatPaiseINR(it.unitPricePaise)}</td>
                      <td className="px-3 py-2.5 text-right text-[#046c4b]">
                        {it.discountPaise > 0 ? `-${formatPaiseINR(it.discountPaise)}` : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">{formatPaiseINR(it.netAmountPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-1 border-t border-[#eef1f3] bg-[#fafbfb] px-5 py-3 text-[12.5px] tabular-nums">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatPaiseINR(invoice.subtotalPaise, true)}</span></div>
              {invoice.totalDiscountPaise > 0 && (
                <div className="flex justify-between text-[#046c4b]"><span>Total Discount</span><span>-{formatPaiseINR(invoice.totalDiscountPaise, true)}</span></div>
              )}
              {invoice.roundOffPaise !== 0 && (
                <div className="flex justify-between"><span>Round-off</span><span>{invoice.roundOffPaise > 0 ? "+" : ""}{formatPaiseINR(invoice.roundOffPaise, true)}</span></div>
              )}
              <div className="flex justify-between border-t border-[#e5e9ec] pt-1.5 font-bold">
                <span>Invoice Total</span>
                <span>{formatPaiseINR(invoice.invoiceTotalPaise, true)}</span>
              </div>
            </div>
          </section>

          {/* Linked Payments */}
          <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
            <div className="border-b border-[#eef1f3] px-5 py-3">
              <h3 className="text-[13.5px] font-semibold text-[#162123]">
                Linked Payments ({linked.payments.length})
              </h3>
            </div>
            {linked.payments.length === 0 ? (
              <p className="p-5 text-[13px] text-[#647175]">No payments recorded against this invoice.</p>
            ) : (
              <div className="divide-y divide-[#f0f3f4]">
                {linked.payments.map((p) => {
                  const alloc = p.allocations.find((a) => a.invoiceId === invoice.id);
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[12.5px]">
                      <div>
                        <Link href={`/admin/payments/${p.id}`} className="font-mono font-semibold text-[#046c4b] hover:underline">
                          {p.receiptNumber || p.id}
                        </Link>
                        <p className="text-[11.5px] text-[#647175]">
                          {formatBillingDate(p.date)} · {p.components.map((c) => c.method).join(" + ")} · {p.reference}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold tabular-nums">{formatPaiseINR(alloc?.amountPaise ?? p.amountPaise)}</span>
                        <StatusBadge status={p.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Adjustments, Refunds & Activity */}
        <div className="space-y-5">
          <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5 space-y-3">
            <h3 className="text-[13.5px] font-semibold text-[#162123]">
              Adjustments ({linked.adjustments.length}) &amp; Refunds ({linked.refunds.length})
            </h3>
            {linked.adjustments.length === 0 && linked.refunds.length === 0 ? (
              <p className="text-[12.5px] text-[#647175]">No corrections or refunds recorded.</p>
            ) : (
              <div className="space-y-2 text-[12px]">
                {linked.adjustments.map((a) => (
                  <div key={a.id} className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
                    <div className="flex justify-between font-semibold text-blue-900">
                      <span className="font-mono">{a.id}</span>
                      <span className="tabular-nums">-{formatPaiseINR(a.adjustmentAmountPaise)}</span>
                    </div>
                    <p className="mt-0.5 text-blue-800">{a.reason}</p>
                  </div>
                ))}
                {linked.refunds.map((r) => (
                  <div key={r.id} className="rounded-lg border border-red-200 bg-red-50/60 p-3">
                    <div className="flex justify-between font-semibold text-red-900">
                      <span className="font-mono">{r.id}</span>
                      <span className="tabular-nums">-{formatPaiseINR(r.refundAmountPaise)}</span>
                    </div>
                    <p className="mt-0.5 text-red-800">
                      {r.refundMethod} · {r.reason} (Ref: {r.receiptNumber})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5 space-y-3">
            <h3 className="text-[13.5px] font-semibold text-[#162123]">Activity History</h3>
            <div className="space-y-2.5 text-[12px]">
              {invoice.activity.map((act) => (
                <div key={act.id} className="border-l-2 border-[#046c4b]/30 pl-3">
                  <p className="font-semibold text-[#162123]">{act.action}</p>
                  <p className="text-[#526063]">{act.details}</p>
                  <p className="text-[11px] text-[#7a878a]">
                    {act.by} · {formatBillingDate(act.at)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Create Credit Adjustment Modal */}
      <Modal
        open={showAdjustModal}
        onClose={() => setShowAdjustModal(false)}
        title={`Create Adjustment — ${invoice.invoiceNumber}`}
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setShowAdjustModal(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleAdjust}>
              Save Adjustment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[12.5px] text-[#526063]">
            Adjustments reduce the net invoice value without overwriting original items or silently triggering a refund.
          </p>
          <FormField label="Adjustment Type" htmlFor="adj-type">
            <Select
              id="adj-type"
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as InvoiceAdjustment["type"])}
              options={[
                { value: "charge_reduction", label: "Service Charge Reduction" },
                { value: "service_removed", label: "Incorrect Service Removed" },
                { value: "post_issue_concession", label: "Post-Issue Concession" },
                { value: "medicine_return", label: "Medicine Return Adjustment" },
                { value: "credit_adjustment", label: "General Credit Adjustment" },
              ]}
            />
          </FormField>
          <FormField label="Adjustment Amount (₹)" htmlFor="adj-amt" required>
            <Input
              id="adj-amt"
              type="number"
              min={0.01}
              step="0.01"
              value={adjAmount}
              onChange={(e) => setAdjAmount(e.target.value)}
            />
          </FormField>
          <FormField label="Correction Reason" htmlFor="adj-reason" required>
            <Textarea
              id="adj-reason"
              rows={2}
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Explain why this adjustment is being issued."
            />
          </FormField>
        </div>
      </Modal>

      {/* Cancel Invoice Modal */}
      <Modal
        open={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        title={`Cancel Invoice — ${invoice.invoiceNumber}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setShowCancelModal(false)}>
              Keep Invoice
            </Button>
            <Button variant="outline" size="sm" onClick={handleCancel}>
              Confirm Cancel
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {linked.fin.netPaidPaise > 0 ? (
            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-[12.5px] text-red-800">
              Active payments totaling <strong>{formatPaiseINR(linked.fin.netPaidPaise)}</strong> exist on this invoice. Refund them before cancelling so received funds are never hidden.
            </p>
          ) : (
            <FormField label="Cancellation Reason" htmlFor="cncl-reason" required>
              <Textarea
                id="cncl-reason"
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason for cancelling this unpaid invoice."
              />
            </FormField>
          )}
        </div>
      </Modal>

      {showPayDrawer && (
        <PaymentCollectionDrawer
          open={true}
          onClose={() => setShowPayDrawer(false)}
          patientId={invoice.patientId}
          patientName={invoice.patientName}
          primaryInvoice={invoice}
          onSuccess={(pay, rec) => {
            notify(
              rec ? `Receipt ${rec.id} generated.` : `Payment status: ${pay.status}.`,
              pay.status === "Successful" ? "success" : "info",
            );
          }}
        />
      )}
    </div>
  );
}
