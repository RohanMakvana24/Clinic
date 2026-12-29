"use client";

import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  RotateCcw,
  Search,
  Smartphone,
  Wallet,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { PrintableReceiptSheet } from "@/components/admin/billing/FinancialPrintSheets";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
  StatusBadge,
} from "@/components/admin/ui";
import {
  BILLING_PAYMENT_METHODS,
  buildPaymentsCsv,
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatBillingTime12h,
  formatPaiseINR,
  getRemainingRefundablePaise,
  triggerCsvDownload,
} from "@/lib/admin-billing";
import type { BillingPayment, BillingPaymentMethod, PaymentComponentStatus, PrintPaperSize } from "@/lib/admin-billing-types";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

export function PaymentsDirectoryClient() {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const [todayISO, setTodayISO] = useState("");
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<"All" | BillingPaymentMethod>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | PaymentComponentStatus>("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [receiptTarget, setReceiptTarget] = useState<BillingPayment | null>(null);
  const [receiptPaper, setReceiptPaper] = useState<PrintPaperSize>("80mm");
  const [pendingAction, setPendingAction] = useState<{
    payment: BillingPayment;
    next: "Successful" | "Failed";
  } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTodayISO(getKolkataDateISO(Date.now()));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const payments = state?.billingPayments ?? [];
  const refunds = state?.billingRefunds ?? [];
  const prefs = state?.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;

  const stats = useMemo(() => {
    const activeToday = todayISO || "";
    const todaySuccess = payments.filter((p) => p.status === "Successful" && p.date === activeToday);
    let cash = 0;
    let upi = 0;
    let card = 0;
    let other = 0;
    let total = 0;
    for (const p of todaySuccess) {
      total += p.amountPaise;
      if (p.components.length > 0) {
        for (const c of p.components) {
          if (c.status !== "Successful") continue;
          if (c.method === "Cash") cash += c.amountPaise;
          else if (c.method === "UPI") upi += c.amountPaise;
          else if (c.method === "Debit Card" || c.method === "Credit Card") card += c.amountPaise;
          else other += c.amountPaise;
        }
      } else {
        if (p.primaryMethod === "Cash") cash += p.amountPaise;
        else if (p.primaryMethod === "UPI") upi += p.amountPaise;
        else if (p.primaryMethod === "Debit Card" || p.primaryMethod === "Credit Card") card += p.amountPaise;
        else other += p.amountPaise;
      }
    }
    const refundedTotal = refunds
      .filter((r) => r.status === "Completed")
      .reduce((s, r) => s + r.refundAmountPaise, 0);
    return { total, cash, upi, card, other, refundedTotal, todayCount: todaySuccess.length };
  }, [payments, refunds, todayISO]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...payments]
      .filter((p) => {
        if (methodFilter !== "All") {
          const hasMethod =
            p.primaryMethod === methodFilter ||
            p.components.some((c) => c.method === methodFilter);
          if (!hasMethod) return false;
        }
        if (statusFilter !== "All" && p.status !== statusFilter) return false;
        if (dateFrom && p.date < dateFrom) return false;
        if (dateTo && p.date > dateTo) return false;
        if (q) {
          const hay = [
            p.id,
            p.receiptNumber,
            p.patientName,
            p.patientId,
            p.reference,
            ...p.allocations.map((a) => a.invoiceNumber),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [payments, methodFilter, statusFilter, dateFrom, dateTo, search]);

  if (!state) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const handleConfirmPending = () => {
    if (!pendingAction) return;
    const res = clinicActions.confirmPendingPayment(
      pendingAction.payment.id,
      pendingAction.next,
      pendingAction.next === "Failed" ? "Marked failed during demo verification" : undefined,
    );
    if (res.ok) {
      notify(
        pendingAction.next === "Successful"
          ? `Payment ${pendingAction.payment.id} confirmed.`
          : `Payment ${pendingAction.payment.id} marked failed.`,
        pendingAction.next === "Successful" ? "success" : "info",
      );
    } else {
      notify(res.error, "error");
    }
    setPendingAction(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Wallet}
        title="Payments & Receipts"
        description="View collections by payment date, verify pending demo UPI transfers, print receipts, and initiate refunds."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => triggerCsvDownload("aastha-payments.csv", buildPaymentsCsv(filtered))}
              disabled={filtered.length === 0}
            >
              <Download className="size-4" />
              Export CSV
            </Button>
            <Link href="/admin/outstanding">
              <Button variant="primary" size="sm">
                Collect Dues
              </Button>
            </Link>
          </>
        }
      />

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Today's Collection"
          value={formatPaiseINR(stats.total)}
          meta={`${stats.todayCount} receipt${stats.todayCount === 1 ? "" : "s"}`}
          icon={Wallet}
        />
        <StatCard label="Cash Today" value={formatPaiseINR(stats.cash)} icon={Banknote} />
        <StatCard label="UPI Today" value={formatPaiseINR(stats.upi)} icon={Smartphone} />
        <StatCard label="Card Today" value={formatPaiseINR(stats.card)} icon={CreditCard} />
        <StatCard label="Bank / Other" value={formatPaiseINR(stats.other)} icon={CheckCircle2} />
        <StatCard
          label="Total Refunded"
          value={formatPaiseINR(stats.refundedTotal)}
          icon={RotateCcw}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#dfe5e3] bg-white p-4">
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-[11px] font-medium text-[#5c696d]">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94a3b8]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Receipt #, payment ID, patient, invoice, ref..."
              className="pl-9"
            />
          </div>
        </div>
        <div className="w-[155px]">
          <label className="mb-1 block text-[11px] font-medium text-[#5c696d]">Method</label>
          <Select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as "All" | BillingPaymentMethod)}
            options={[
              { value: "All", label: "All Methods" },
              ...BILLING_PAYMENT_METHODS.map((m) => ({ value: m, label: m })),
            ]}
          />
        </div>
        <div className="w-[150px]">
          <label className="mb-1 block text-[11px] font-medium text-[#5c696d]">Status</label>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "All" | PaymentComponentStatus)}
            options={[
              { value: "All", label: "All Statuses" },
              { value: "Successful", label: "Successful" },
              { value: "Pending", label: "Pending" },
              { value: "Failed", label: "Failed" },
              { value: "Cancelled", label: "Cancelled" },
            ]}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#5c696d]">From</label>
          <DatePicker value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-[#5c696d]">To</label>
          <DatePicker value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        {(search || methodFilter !== "All" || statusFilter !== "All" || dateFrom || dateTo) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setMethodFilter("All");
              setStatusFilter("All");
              setDateFrom("");
              setDateTo("");
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No payments match your filters"
          description="Try clearing search or date filters, or collect a payment against an issued invoice."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#dfe5e3] bg-white">
          <table className="w-full min-w-[960px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e5eae8] bg-[#f8faf9] text-[11px] font-semibold uppercase tracking-wide text-[#5c696d]">
                <th className="px-4 py-3">Receipt / Payment ID</th>
                <th className="px-3 py-3">Patient</th>
                <th className="px-3 py-3">Invoice(s)</th>
                <th className="px-3 py-3">Date &amp; Time</th>
                <th className="px-3 py-3">Method &amp; Ref</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f3]">
              {filtered.map((p) => {
                const refundable = getRemainingRefundablePaise(p, refunds);
                const methodsLabel =
                  p.components.length > 1
                    ? p.components.map((c) => c.method).join(" + ")
                    : p.primaryMethod;
                return (
                  <tr key={p.id} className="hover:bg-[#f8faf9]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/payments/${p.id}`}
                        className="font-mono text-[12.5px] font-semibold text-[#046c4b] hover:underline"
                      >
                        {p.receiptNumber || "— Pending —"}
                      </Link>
                      <p className="font-mono text-[11px] text-[#64748b]">{p.id}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-[#162123]">{p.patientName}</p>
                      <p className="font-mono text-[11px] text-[#64748b]">{p.patientId}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.allocations.map((a) => (
                          <Link
                            key={a.id}
                            href={`/admin/billing/${a.invoiceId}`}
                            className="rounded bg-[#f1f5f4] px-1.5 py-0.5 font-mono text-[11px] text-[#1b4a3a] hover:bg-[#dfece7]"
                          >
                            {a.invoiceNumber}
                          </Link>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <p className="text-[#162123]">{formatBillingDate(p.date)}</p>
                      <p className="text-[11px] text-[#64748b]">{formatBillingTime12h(p.time)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-[#162123]">{methodsLabel}</p>
                      <p className="max-w-[160px] truncate font-mono text-[10.5px] text-[#64748b]">
                        {p.reference}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      <p className="font-semibold text-[#162123]">{formatPaiseINR(p.amountPaise)}</p>
                      {p.changeReturnedPaise ? (
                        <p className="text-[10.5px] text-[#64748b]">
                          Chg: {formatPaiseINR(p.changeReturnedPaise)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link href={`/admin/payments/${p.id}`}>
                          <Button variant="ghost" size="sm" title="View details">
                            <Eye className="size-3.5" />
                          </Button>
                        </Link>
                        {p.status === "Successful" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Print receipt"
                            onClick={() => {
                              setReceiptPaper(prefs.defaultReceiptTemplate);
                              setReceiptTarget(p);
                            }}
                          >
                            Receipt
                          </Button>
                        )}
                        {p.status === "Pending" && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setPendingAction({ payment: p, next: "Successful" })}
                            >
                              <CheckCircle2 className="size-3.5 text-[#046c4b]" />
                              Confirm
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setPendingAction({ payment: p, next: "Failed" })}
                            >
                              <XCircle className="size-3.5 text-[#b42318]" />
                            </Button>
                          </>
                        )}
                        {p.status === "Successful" && refundable > 0 && (
                          <Link href={`/admin/refunds?paymentId=${p.id}`}>
                            <Button variant="ghost" size="sm" title="Initiate refund">
                              <RotateCcw className="size-3.5 text-[#b42318]" />
                            </Button>
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Receipt Print Modal */}
      <Modal
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        title={receiptTarget ? `Payment Receipt — ${receiptTarget.receiptNumber}` : "Receipt"}
        size="xl"
        footer={
          <>
            <div className="mr-auto flex items-center gap-1.5">
              {(["80mm", "A5", "A4"] as PrintPaperSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setReceiptPaper(sz)}
                  className={`cursor-pointer rounded border px-2.5 py-1 text-[12px] font-medium ${
                    receiptPaper === sz
                      ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                      : "border-[#dfe5e3] text-[#64748b]"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => setReceiptTarget(null)}>
              Close
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              Print Receipt
            </Button>
          </>
        }
      >
        {receiptTarget && (
          <div className="admin-receipt-print-area overflow-x-auto rounded-lg border border-[#e5eae8] bg-[#f1f5f4] p-4">
            <PrintableReceiptSheet
              payment={receiptTarget}
              paperSize={receiptPaper}
              opts={{ prefs, doctorName: state.doctor.name }}
            />
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleConfirmPending}
        title={
          pendingAction?.next === "Successful"
            ? "Confirm pending payment received?"
            : "Mark pending payment as Failed?"
        }
        description={
          pendingAction?.next === "Successful"
            ? `This simulates confirming ${formatPaiseINR(pendingAction.payment.amountPaise)} for ${pendingAction.payment.patientName} and issues a receipt.`
            : "Failed payments record ₹0 collected and leave the invoice balance unchanged."
        }
        confirmLabel={pendingAction?.next === "Successful" ? "Confirm Received" : "Mark Failed"}
        tone={pendingAction?.next === "Successful" ? "primary" : "danger"}
      />
    </div>
  );
}
