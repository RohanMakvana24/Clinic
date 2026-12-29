"use client";

import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { PrintableRefundSheet } from "@/components/admin/billing/FinancialPrintSheets";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  SideDrawer,
  Skeleton,
  StatCard,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import {
  BILLING_PAYMENT_METHODS,
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatBillingTime12h,
  formatPaiseINR,
  getRemainingRefundablePaise,
  paiseToRupees,
  rupeesToPaise,
  validateRefundPaise,
} from "@/lib/admin-billing";
import type {
  BillingPaymentMethod,
  BillingRefund,
  RefundKind,
  RefundReason,
} from "@/lib/admin-billing-types";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

const REFUND_REASONS: RefundReason[] = [
  "Duplicate payment",
  "Incorrect collection",
  "Service cancelled",
  "Billing correction",
  "Medicine return",
  "Other",
];

const REFUND_KINDS: Array<{ value: RefundKind; label: string }> = [
  { value: "excess_payment_return", label: "Excess payment return" },
  { value: "incorrect_collection_reversal", label: "Incorrect collection reversal" },
  { value: "cancelled_or_reduced_service", label: "Cancelled / reduced service" },
];

export function RefundsClient() {
  const searchParams = useSearchParams();
  const initialPaymentId = searchParams.get("paymentId") ?? "";
  const { state } = useClinicStore();
  const { notify } = useAdminActions();

  const [todayISO, setTodayISO] = useState("");
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState(initialPaymentId);
  const [amountRupees, setAmountRupees] = useState("");
  const [refundMethod, setRefundMethod] = useState<BillingPaymentMethod>("Cash");
  const [kind, setKind] = useState<RefundKind>("incorrect_collection_reversal");
  const [reason, setReason] = useState<RefundReason>("Billing correction");
  const [customReason, setCustomReason] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [printTarget, setPrintTarget] = useState<BillingRefund | null>(null);
  const idempRef = useRef("");
  const seqRef = useRef(0);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTodayISO(getKolkataDateISO(Date.now()));
      if (initialPaymentId) {
        setSelectedPaymentId(initialPaymentId);
        idempRef.current = `ref-${Date.now()}`;
        setDrawerOpen(true);
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [initialPaymentId]);

  const payments = state?.billingPayments ?? [];
  const refunds = state?.billingRefunds ?? [];
  const prefs = state?.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;

  const refundablePayments = useMemo(
    () =>
      payments
        .filter((p) => p.status === "Successful")
        .map((p) => ({ payment: p, remaining: getRemainingRefundablePaise(p, refunds) }))
        .filter((item) => item.remaining > 0),
    [payments, refunds],
  );

  const selectedPayment = payments.find((p) => p.id === selectedPaymentId);
  const requestedPaise = rupeesToPaise(amountRupees);
  const remainingOnSelected = selectedPayment
    ? getRemainingRefundablePaise(selectedPayment, refunds)
    : 0;
  const validation = selectedPayment
    ? validateRefundPaise(selectedPayment, requestedPaise, refunds)
    : null;

  const stats = useMemo(() => {
    const completed = refunds.filter((r) => r.status === "Completed");
    const totalRefunded = completed.reduce((s, r) => s + r.refundAmountPaise, 0);
    const todayRefunded = completed
      .filter((r) => r.date === todayISO)
      .reduce((s, r) => s + r.refundAmountPaise, 0);
    const cashRefunds = completed
      .filter((r) => r.refundMethod === "Cash")
      .reduce((s, r) => s + r.refundAmountPaise, 0);
    const nonCashRefunds = totalRefunded - cashRefunds;
    return {
      count: completed.length,
      totalRefunded,
      todayRefunded,
      cashRefunds,
      nonCashRefunds,
    };
  }, [refunds, todayISO]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...refunds]
      .filter((r) => {
        if (!q) return true;
        return `${r.id} ${r.paymentId} ${r.receiptNumber} ${r.invoiceNumber} ${r.patientName} ${r.reason}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [refunds, search]);

  if (!state) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  const openNewRefund = () => {
    seqRef.current += 1;
    idempRef.current = `ref-${selectedPaymentId || "new"}-${seqRef.current}`;
    const first = refundablePayments[0]?.payment;
    if (!selectedPaymentId && first) {
      setSelectedPaymentId(first.id);
      setRefundMethod(first.primaryMethod);
      setAmountRupees(String(paiseToRupees(getRemainingRefundablePaise(first, refunds))));
    } else if (selectedPayment) {
      setRefundMethod(selectedPayment.primaryMethod);
      setAmountRupees(String(paiseToRupees(getRemainingRefundablePaise(selectedPayment, refunds))));
    }
    setDrawerOpen(true);
  };

  const handleSubmit = () => {
    if (!selectedPayment) {
      notify("Select a successful payment to refund.", "error");
      return;
    }
    if (!validation || !validation.ok) {
      notify(validation?.error ?? "Enter a valid refund amount.", "error");
      return;
    }
    if (reason === "Other" && !customReason.trim()) {
      notify("Please describe the custom refund reason.", "error");
      return;
    }
    seqRef.current += 1;
    const res = clinicActions.processBillingRefund({
      idempotencyKey: idempRef.current || `ref-${selectedPayment.id}-${seqRef.current}`,
      paymentId: selectedPayment.id,
      invoiceId: selectedPayment.allocations[0]?.invoiceId,
      refundAmountPaise: requestedPaise,
      refundMethod,
      kind,
      reason,
      customReason: reason === "Other" ? customReason.trim() : undefined,
      internalNotes: internalNotes.trim() || undefined,
    });
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Refund ${res.refund.id} completed (${formatPaiseINR(res.refund.refundAmountPaise)}).`, "success");
    setDrawerOpen(false);
    setAmountRupees("");
    setCustomReason("");
    setInternalNotes("");
    setPrintTarget(res.refund);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={RotateCcw}
        title="Refunds & Reversals"
        description="Issue full or partial refunds against existing successful payments with strict excess-refund guards and printable refund receipts."
        actions={
          <Button variant="primary" size="sm" onClick={openNewRefund}>
            <Plus className="size-4" />
            New Refund
          </Button>
        }
      />

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total Refunded" value={formatPaiseINR(stats.totalRefunded)} icon={RotateCcw} />
        <StatCard label="Refunded Today" value={formatPaiseINR(stats.todayRefunded)} icon={Wallet} />
        <StatCard label="Completed Count" value={String(stats.count)} icon={CheckCircle2} />
        <StatCard label="Cash Refunds" value={formatPaiseINR(stats.cashRefunds)} icon={RotateCcw} />
        <StatCard label="Non-Cash Refunds" value={formatPaiseINR(stats.nonCashRefunds)} icon={RotateCcw} />
      </div>

      {/* Search */}
      <div className="relative max-w-[360px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94a3b8]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search refund ID, receipt, invoice, patient..."
          className="pl-9"
        />
      </div>

      {/* Refund Directory */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={RotateCcw}
          title="No refunds recorded"
          description="All refund records stay linked to their original payment, receipt, and invoice."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#dfe5e3] bg-white">
          <table className="w-full min-w-[880px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e5eae8] bg-[#f8faf9] text-[11px] font-semibold uppercase tracking-wide text-[#5c696d]">
                <th className="px-4 py-3">Refund ID</th>
                <th className="px-3 py-3">Patient</th>
                <th className="px-3 py-3">Original Payment / Invoice</th>
                <th className="px-3 py-3">Date &amp; Method</th>
                <th className="px-3 py-3">Reason</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f3]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#f8faf9]">
                  <td className="px-4 py-3 font-mono text-[12.5px] font-semibold text-[#b42318]">
                    {r.id}
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-medium text-[#162123]">{r.patientName}</p>
                    <p className="font-mono text-[11px] text-[#64748b]">{r.patientId}</p>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11.5px]">
                    <Link href={`/admin/payments/${r.paymentId}`} className="text-[#046c4b] hover:underline">
                      {r.receiptNumber || r.paymentId}
                    </Link>
                    <p className="text-[#64748b]">
                      <Link href={`/admin/billing/${r.invoiceId}`} className="hover:underline">
                        {r.invoiceNumber}
                      </Link>
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="text-[#162123]">{formatBillingDate(r.date)}</p>
                    <p className="text-[11px] text-[#64748b]">
                      {formatBillingTime12h(r.time)} · {r.refundMethod}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-[#334155]">
                    {r.customReason || r.reason}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-[#b42318] tabular-nums">
                    -{formatPaiseINR(r.refundAmountPaise)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setPrintTarget(r)}>
                      <Printer className="size-3.5" />
                      Print
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Refund Drawer */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Process Refund / Reversal"
        description="Refunds strictly reference existing successful payments and cannot exceed the remaining refundable amount."
        widthClass="max-w-[500px]"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleSubmit}
              disabled={!selectedPayment || !validation?.ok}
            >
              Confirm Demo Refund
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Select Successful Payment" required>
            <Select
              value={selectedPaymentId}
              onChange={(e) => {
                const pid = e.target.value;
                setSelectedPaymentId(pid);
                const found = payments.find((p) => p.id === pid);
                if (found) {
                  setRefundMethod(found.primaryMethod);
                  setAmountRupees(String(paiseToRupees(getRemainingRefundablePaise(found, refunds))));
                }
              }}
              options={[
                { value: "", label: "— Choose payment —" },
                ...refundablePayments.map(({ payment, remaining }) => ({
                  value: payment.id,
                  label: `${payment.receiptNumber} · ${payment.patientName} (${formatPaiseINR(remaining)} refundable)`,
                })),
              ]}
            />
          </FormField>

          {selectedPayment && (
            <div className="rounded-xl border border-[#e5eae8] bg-[#f8faf9] p-3.5 text-[12.5px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#5c696d]">Original Payment</span>
                <span className="font-semibold">{formatPaiseINR(selectedPayment.amountPaise)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-[#5c696d]">Remaining Refundable</span>
                <span className="font-bold text-[#046c4b]">
                  {formatPaiseINR(remainingOnSelected)}
                </span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-[#5c696d]">Linked Invoice(s)</span>
                <span className="font-mono text-[11.5px]">
                  {selectedPayment.allocations.map((a) => a.invoiceNumber).join(", ")}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Refund Amount (₹)" required>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="0.00"
              />
            </FormField>
            <FormField label="Refund Method" required>
              <Select
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value as BillingPaymentMethod)}
                options={BILLING_PAYMENT_METHODS.map((m) => ({ value: m, label: m }))}
              />
            </FormField>
          </div>

          {selectedPayment && requestedPaise > 0 && validation && !validation.ok && (
            <div className="flex items-start gap-2 rounded-lg border border-[#fecaca] bg-[#fef3f2] p-3 text-[12px] text-[#b42318]">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <p>{validation.error}</p>
            </div>
          )}

          <FormField label="Refund Type">
            <Select
              value={kind}
              onChange={(e) => setKind(e.target.value as RefundKind)}
              options={REFUND_KINDS}
            />
          </FormField>

          <FormField label="Reason" required>
            <Select
              value={reason}
              onChange={(e) => setReason(e.target.value as RefundReason)}
              options={REFUND_REASONS.map((r) => ({ value: r, label: r }))}
            />
          </FormField>

          {reason === "Other" && (
            <FormField label="Custom Reason" required>
              <Input
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Describe reason..."
              />
            </FormField>
          )}

          <FormField label="Internal Notes (never printed)">
            <Textarea
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
            />
          </FormField>

          {validation?.ok && selectedPayment && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900 tabular-nums">
              <p className="font-semibold">Financial Impact Preview</p>
              <p className="mt-1">
                Refunds <strong>{formatPaiseINR(requestedPaise)}</strong> via{" "}
                <strong>{refundMethod}</strong>. Remaining refundable on this receipt will be{" "}
                <strong>{formatPaiseINR(validation.remainingAfterPaise)}</strong>.{" "}
                {refundMethod === "Cash"
                  ? "Reduces today's expected cash drawer."
                  : "Recorded against non-cash refunds."}
              </p>
            </div>
          )}
        </div>
      </SideDrawer>

      {/* Printable Refund Receipt */}
      <Modal
        open={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
        title={printTarget ? `Refund Receipt — ${printTarget.id}` : "Refund Receipt"}
        size="xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setPrintTarget(null)}>
              Close
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" />
              Print / Save PDF
            </Button>
          </>
        }
      >
        {printTarget && (
          <div className="admin-receipt-print-area overflow-x-auto rounded-lg border border-[#e5eae8] bg-[#f1f5f4] p-4">
            <PrintableRefundSheet
              refund={printTarget}
              opts={{ prefs, doctorName: state.doctor.name }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
