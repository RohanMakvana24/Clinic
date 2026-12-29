"use client";

import {
  Banknote,
  Calculator,
  Calendar,
  CheckCircle2,
  Download,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Unlock,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { PrintableDailyClosingSheet } from "@/components/admin/billing/FinancialPrintSheets";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  DatePicker,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import {
  buildDailyClosingCsv,
  computeDailyCollectionSummary,
  computeDenominationTotalPaise,
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatBillingTime12h,
  formatPaiseINR,
  rupeesToPaise,
  STANDARD_INDIAN_DENOMINATIONS,
  triggerCsvDownload,
} from "@/lib/admin-billing";
import type { CashMovementType, DailyClosing } from "@/lib/admin-billing-types";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

const PIE_COLORS = ["#046c4b", "#0d9488", "#2563eb", "#7c3aed", "#d97706", "#64748b"];

const MOVEMENT_LABELS: Record<CashMovementType, string> = {
  opening_cash: "Opening Cash Float",
  other_cash_in: "Other Cash In",
  cash_expense: "Cash Expense",
  cash_withdrawal: "Owner Withdrawal",
  cash_deposit_out: "Bank Deposit Out",
  adjustment: "Cash Adjustment",
};

export function DailyClosingClient() {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const [selectedDate, setSelectedDate] = useState("");
  const [denoms, setDenoms] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    for (const d of STANDARD_INDIAN_DENOMINATIONS) init[d] = 0;
    return init;
  });
  const [useManualCash, setUseManualCash] = useState(false);
  const [manualCashRupees, setManualCashRupees] = useState("");
  const [discrepancyReason, setDiscrepancyReason] = useState("");
  const [closingRemarks, setClosingRemarks] = useState("");
  const [movementOpen, setMovementOpen] = useState(false);
  const [moveType, setMoveType] = useState<CashMovementType>("cash_expense");
  const [moveAmountRupees, setMoveAmountRupees] = useState("");
  const [moveDesc, setMoveDesc] = useState("");
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [printTarget, setPrintTarget] = useState<{
    dateISO: string;
    closing?: DailyClosing;
    detailed: boolean;
  } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSelectedDate(getKolkataDateISO(Date.now()));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const activeDate = selectedDate || "2026-01-01";
  const invoices = state?.billingInvoices ?? [];
  const payments = state?.billingPayments ?? [];
  const refunds = state?.billingRefunds ?? [];
  const adjustments = state?.billingAdjustments ?? [];
  const cashMovements = state?.cashMovements ?? [];
  const closings = state?.dailyClosings ?? [];
  const prefs = state?.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;

  const existingClosing = useMemo(
    () => closings.find((dc) => dc.date === activeDate),
    [closings, activeDate],
  );

  // Sync saved denomination counts when changing date
  useEffect(() => {
    if (!existingClosing?.denominationCount) return;
    const t = window.setTimeout(() => {
      const next: Record<number, number> = {};
      for (const d of STANDARD_INDIAN_DENOMINATIONS) next[d] = 0;
      for (const e of existingClosing.denominationCount!.entries) {
        next[e.denominationRupees] = e.quantity;
      }
      setDenoms(next);
      setDiscrepancyReason(existingClosing.discrepancyReason ?? "");
      setClosingRemarks(existingClosing.closingRemarks ?? "");
    }, 0);
    return () => window.clearTimeout(t);
  }, [existingClosing?.id, existingClosing?.closedAt]);

  const denomEntries = useMemo(
    () =>
      STANDARD_INDIAN_DENOMINATIONS.map((d) => ({
        denominationRupees: d,
        quantity: denoms[d] ?? 0,
      })),
    [denoms],
  );
  const denomTotals = useMemo(() => computeDenominationTotalPaise(denomEntries), [denomEntries]);

  const hasCountedAnyDenom = denomTotals.totalNotesAndCoins > 0;
  const resolvedActualCashPaise = useManualCash
    ? rupeesToPaise(manualCashRupees)
    : hasCountedAnyDenom
      ? denomTotals.totalCountedPaise
      : existingClosing?.snapshot.actualCashPaise;

  const liveSnapshot = useMemo(
    () =>
      computeDailyCollectionSummary({
        dateISO: activeDate,
        invoices,
        payments,
        refunds,
        adjustments,
        cashMovements,
        openingCashFallbackPaise: prefs.defaultOpeningCashPaise,
        actualCashPaise: resolvedActualCashPaise,
      }),
    [
      activeDate,
      invoices,
      payments,
      refunds,
      adjustments,
      cashMovements,
      prefs.defaultOpeningCashPaise,
      resolvedActualCashPaise,
    ],
  );

  const dayMovements = useMemo(
    () => cashMovements.filter((cm) => cm.date === activeDate),
    [cashMovements, activeDate],
  );

  const pieData = useMemo(
    () =>
      liveSnapshot.methodTotals
        .filter((m) => m.grossPaise > 0)
        .map((m) => ({ name: m.method, value: m.grossPaise })),
    [liveSnapshot.methodTotals],
  );

  if (!state || !selectedDate) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const isClosed = existingClosing?.status === "Closed";

  const handleRecordMovement = () => {
    const amt = rupeesToPaise(moveAmountRupees);
    if (amt <= 0 || !moveDesc.trim()) {
      notify("Enter a valid amount and description.", "error");
      return;
    }
    clinicActions.recordCashMovement({
      date: activeDate,
      type: moveType,
      amountPaise: amt,
      description: moveDesc.trim(),
    });
    notify(`${MOVEMENT_LABELS[moveType]} recorded (${formatPaiseINR(amt)}).`, "success");
    setMovementOpen(false);
    setMoveAmountRupees("");
    setMoveDesc("");
  };

  const handleCloseDay = () => {
    if (liveSnapshot.differencePaise !== 0 && !discrepancyReason.trim()) {
      notify("Please enter a discrepancy reason before closing with cash short/excess.", "error");
      return;
    }
    const res = clinicActions.closeDailyRegister({
      date: activeDate,
      actualCashPaise: liveSnapshot.actualCashPaise,
      denominationCount: hasCountedAnyDenom
        ? {
            date: activeDate,
            entries: denomEntries,
            totalNotesAndCoins: denomTotals.totalNotesAndCoins,
            totalCountedPaise: denomTotals.totalCountedPaise,
            expectedCashPaise: liveSnapshot.expectedCashPaise,
            differencePaise: liveSnapshot.differencePaise,
            status: liveSnapshot.cashStatus,
            discrepancyReason: discrepancyReason.trim() || undefined,
            savedAt: new Date().toISOString(),
            savedBy: state.staff?.[0]?.name ?? state.doctor.name,
          }
        : undefined,
      closingRemarks: closingRemarks.trim() || undefined,
      discrepancyReason: discrepancyReason.trim() || undefined,
    });
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Clinic day ${formatBillingDate(activeDate)} closed.`, "success");
    setCloseModalOpen(false);
  };

  const handleReopen = () => {
    if (!existingClosing) return;
    const res = clinicActions.reopenDailyClosing(existingClosing.id, reopenReason);
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    notify(`Closing ${existingClosing.id} reopened for review.`, "info");
    setReopenOpen(false);
    setReopenReason("");
  };

  const displaySnapshot = isClosed && existingClosing ? existingClosing.snapshot : liveSnapshot;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Calculator}
        title="Daily Closing & Cash Reconciliation"
        description="Separate invoice-date billing from payment-date collections, count physical Indian currency denominations, and lock daily registers."
        actions={
          <>
            <DatePicker value={activeDate} onChange={(e) => e.target.value && setSelectedDate(e.target.value)} />
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                triggerCsvDownload(
                  `daily-closing-${activeDate}.csv`,
                  buildDailyClosingCsv(activeDate, displaySnapshot),
                )
              }
            >
              <Download className="size-4" />
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setPrintTarget({ dateISO: activeDate, closing: existingClosing, detailed: true })
              }
            >
              <Printer className="size-4" />
              Print Report
            </Button>
            {isClosed ? (
              <Button variant="outline" size="sm" onClick={() => setReopenOpen(true)}>
                <Unlock className="size-4" />
                Reopen Day
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setCloseModalOpen(true)}>
                <Lock className="size-4" />
                Close Day
              </Button>
            )}
          </>
        }
      />

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfe5e3] bg-white px-5 py-3.5">
        <div className="flex items-center gap-3">
          <Calendar className="size-4 text-[#046c4b]" />
          <span className="text-[14px] font-semibold text-[#162123]">
            {formatBillingDate(activeDate)}
          </span>
          <StatusBadge status={existingClosing?.status ?? "Open"} />
          <StatusBadge status={displaySnapshot.cashStatus} />
        </div>
        {existingClosing?.closedBy && isClosed && (
          <p className="text-[12px] text-[#64748b]">
            Snapshot locked by <strong>{existingClosing.closedBy}</strong> ({existingClosing.id})
          </p>
        )}
      </div>

      {/* 8 Summary Cards — Invoice Date vs Payment Date strictly separated */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <StatCard
          label="Today's Billed (Inv. Date)"
          value={formatPaiseINR(displaySnapshot.todaysBilledPaise)}
          meta={`${displaySnapshot.todaysInvoiceCount} invoice${displaySnapshot.todaysInvoiceCount === 1 ? "" : "s"}`}
          icon={Calculator}
        />
        <StatCard
          label="Gross Collection (Pay Date)"
          value={formatPaiseINR(displaySnapshot.todaysGrossCollectionPaise)}
          meta={`${displaySnapshot.successfulPaymentCount} receipt${displaySnapshot.successfulPaymentCount === 1 ? "" : "s"}`}
          icon={Wallet}
        />
        <StatCard
          label="From Today's Invoices"
          value={formatPaiseINR(displaySnapshot.collectionsFromTodayInvoicesPaise)}
          icon={CheckCircle2}
        />
        <StatCard
          label="Older Dues Collected"
          value={formatPaiseINR(displaySnapshot.collectionsFromOlderInvoicesPaise)}
          icon={Banknote}
        />
        <StatCard
          label="Discounts Allowed"
          value={formatPaiseINR(displaySnapshot.todaysDiscountsPaise)}
          icon={Calculator}
        />
        <StatCard
          label="Refunds Issued Today"
          value={formatPaiseINR(displaySnapshot.todaysRefundsPaise)}
          icon={RotateCcw}
        />
        <StatCard
          label="Net Collection"
          value={formatPaiseINR(displaySnapshot.netCollectionPaise)}
          icon={Wallet}
        />
        <StatCard
          label="Closing Outstanding"
          value={formatPaiseINR(displaySnapshot.closingOutstandingPaise)}
          meta={`Opening: ${formatPaiseINR(displaySnapshot.openingOutstandingPaise)}`}
          icon={Calendar}
        />
      </div>

      {/* Payment Method Breakdown + Donut Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#dfe5e3] bg-white p-5 lg:col-span-7">
          <h2 className="border-b border-[#eef1f3] pb-3 text-[14.5px] font-semibold text-[#162123]">
            Payment Method Breakdown
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[13px] tabular-nums">
              <thead>
                <tr className="border-b border-[#e5eae8] text-[11px] font-semibold uppercase text-[#5c696d]">
                  <th className="py-2">Method</th>
                  <th className="py-2 text-center">Txns</th>
                  <th className="py-2 text-right">Gross</th>
                  <th className="py-2 text-right">Refunds</th>
                  <th className="py-2 text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f3]">
                {displaySnapshot.methodTotals.map((m) => (
                  <tr key={m.method}>
                    <td className="py-2.5 font-medium text-[#162123]">{m.method}</td>
                    <td className="py-2.5 text-center text-[#5c696d]">{m.count}</td>
                    <td className="py-2.5 text-right">{formatPaiseINR(m.grossPaise)}</td>
                    <td className="py-2.5 text-right text-[#b42318]">
                      {m.refundPaise > 0 ? `-${formatPaiseINR(m.refundPaise)}` : "—"}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-[#046c4b]">
                      {formatPaiseINR(m.netPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-[#dfe5e3] bg-white p-5 lg:col-span-5">
          <h2 className="border-b border-[#eef1f3] pb-3 text-[14.5px] font-semibold text-[#162123]">
            Collection Share by Method
          </h2>
          {pieData.length === 0 ? (
            <div className="grid flex-1 place-items-center py-10 text-[13px] text-[#64748b]">
              No successful payments recorded on this date.
            </div>
          ) : (
            <div className="mt-2 h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {pieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(val) => formatPaiseINR(Number(val ?? 0))}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Cash Drawer Reconciliation & Indian Denomination Counter */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#dfe5e3] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#eef1f3] pb-3">
            <h2 className="text-[14.5px] font-semibold text-[#162123]">
              Cash Register Reconciliation
            </h2>
            {!isClosed && (
              <Button variant="outline" size="sm" onClick={() => setMovementOpen(true)}>
                <Plus className="size-3.5" />
                Cash Entry
              </Button>
            )}
          </div>

          <div className="space-y-2 text-[13px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#5c696d]">Opening Cash Float</span>
              <span className="font-medium">{formatPaiseINR(displaySnapshot.openingCashPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c696d]">+ Cash Payments</span>
              <span className="font-medium text-[#046c4b]">
                {formatPaiseINR(displaySnapshot.cashCollectedPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c696d]">+ Other Cash In</span>
              <span className="font-medium">{formatPaiseINR(displaySnapshot.otherCashInPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c696d]">− Cash Refunds</span>
              <span className="font-medium text-[#b42318]">
                -{formatPaiseINR(displaySnapshot.cashRefundsPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c696d]">− Cash Expenses</span>
              <span className="font-medium text-[#b42318]">
                -{formatPaiseINR(displaySnapshot.cashExpensesPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c696d]">− Withdrawals / Deposits</span>
              <span className="font-medium text-[#b42318]">
                -{formatPaiseINR(displaySnapshot.cashWithdrawalsPaise)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#e5eae8] pt-2 text-[14px] font-bold">
              <span>Expected Cash in Drawer</span>
              <span>{formatPaiseINR(displaySnapshot.expectedCashPaise)}</span>
            </div>
            <div className="flex justify-between text-[14px] font-bold">
              <span>Actual Cash Counted</span>
              <span className="text-[#046c4b]">
                {formatPaiseINR(displaySnapshot.actualCashPaise)}
              </span>
            </div>
            <div className="flex justify-between rounded-xl bg-[#f8faf9] px-3 py-2 text-[14px] font-bold">
              <span>Difference</span>
              <span
                className={
                  displaySnapshot.differencePaise < 0
                    ? "text-[#b42318]"
                    : displaySnapshot.differencePaise > 0
                      ? "text-[#b45309]"
                      : "text-[#046c4b]"
                }
              >
                {displaySnapshot.differencePaise > 0 ? "+" : ""}
                {formatPaiseINR(displaySnapshot.differencePaise)} ({displaySnapshot.cashStatus})
              </span>
            </div>
          </div>

          {dayMovements.length > 0 && (
            <div className="pt-2">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#64748b]">
                Cash Movements ({dayMovements.length})
              </p>
              <div className="divide-y divide-[#eef1f3] rounded-xl border border-[#eef1f3] text-[12px] tabular-nums">
                {dayMovements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between px-3 py-2">
                    <div>
                      <p className="font-medium text-[#162123]">{m.description}</p>
                      <p className="text-[10.5px] text-[#64748b]">
                        {MOVEMENT_LABELS[m.type]} · {formatBillingTime12h(m.time)}
                      </p>
                    </div>
                    <span
                      className={`font-semibold ${
                        m.type === "cash_expense" ||
                        m.type === "cash_withdrawal" ||
                        m.type === "cash_deposit_out"
                          ? "text-[#b42318]"
                          : "text-[#046c4b]"
                      }`}
                    >
                      {m.type === "cash_expense" ||
                      m.type === "cash_withdrawal" ||
                      m.type === "cash_deposit_out"
                        ? "-"
                        : "+"}
                      {formatPaiseINR(m.amountPaise)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Denomination Counter */}
        <div className="rounded-2xl border border-[#dfe5e3] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f3] pb-3">
            <h2 className="text-[14.5px] font-semibold text-[#162123]">
              Indian Cash Denomination Counter
            </h2>
            {!isClosed && (
              <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#475569]">
                <input
                  type="checkbox"
                  checked={useManualCash}
                  onChange={(e) => setUseManualCash(e.target.checked)}
                  className="size-3.5 accent-[#046c4b]"
                />
                Manual total override
              </label>
            )}
          </div>

          {useManualCash && !isClosed ? (
            <div className="mt-4 max-w-[260px]">
              <FormField label="Actual Physical Cash (₹)">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={manualCashRupees}
                  onChange={(e) => setManualCashRupees(e.target.value)}
                  placeholder="e.g., 5150"
                />
              </FormField>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {STANDARD_INDIAN_DENOMINATIONS.map((d) => {
                const qty = denoms[d] ?? 0;
                const subtotalPaise = d * 100 * qty;
                return (
                  <div
                    key={d}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#e5eae8] bg-[#fafbfb] px-3 py-2"
                  >
                    <span className="w-12 text-[13px] font-bold text-[#162123]">₹{d}</span>
                    <input
                      type="number"
                      min={0}
                      disabled={isClosed}
                      value={qty}
                      onChange={(e) =>
                        setDenoms((prev) => ({
                          ...prev,
                          [d]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        }))
                      }
                      aria-label={`Quantity of ₹${d}`}
                      className="w-16 rounded-md border border-[#cbd5e1] bg-white px-2 py-1 text-center text-[13px] tabular-nums disabled:opacity-60"
                    />
                    <span className="w-20 text-right text-[12px] font-semibold text-[#046c4b] tabular-nums">
                      {formatPaiseINR(subtotalPaise)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cfe3db] bg-[#edf6f2]/60 px-4 py-3 text-[13px] tabular-nums">
            <span>
              Total Notes/Coins: <strong>{denomTotals.totalNotesAndCoins}</strong>
            </span>
            <span>
              Counted Total:{" "}
              <strong className="text-[15px] text-[#046c4b]">
                {formatPaiseINR(displaySnapshot.actualCashPaise)}
              </strong>
            </span>
          </div>

          {(displaySnapshot.differencePaise !== 0 || discrepancyReason) && (
            <div className="mt-3">
              <FormField label="Discrepancy Reason (required if Cash Short/Excess)">
                <Input
                  disabled={isClosed}
                  value={discrepancyReason}
                  onChange={(e) => setDiscrepancyReason(e.target.value)}
                  placeholder="Explain cash short or excess..."
                />
              </FormField>
            </div>
          )}

          <div className="mt-3">
            <FormField label="Closing Remarks">
              <Textarea
                rows={2}
                disabled={isClosed}
                value={closingRemarks}
                onChange={(e) => setClosingRemarks(e.target.value)}
                placeholder="Optional handover or end-of-day remarks..."
              />
            </FormField>
          </div>
        </div>
      </div>

      {/* Historical Closings */}
      <div className="rounded-2xl border border-[#dfe5e3] bg-white p-5">
        <h2 className="border-b border-[#eef1f3] pb-3 text-[14.5px] font-semibold text-[#162123]">
          Closing History ({closings.length})
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-[13px] tabular-nums">
            <thead>
              <tr className="border-b border-[#e5eae8] text-[11px] font-semibold uppercase text-[#5c696d]">
                <th className="py-2">Closing ID</th>
                <th className="py-2">Date</th>
                <th className="py-2">Status</th>
                <th className="py-2 text-right">Net Collection</th>
                <th className="py-2 text-right">Cash Diff.</th>
                <th className="py-2">Cash Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f3]">
              {closings.map((dc) => (
                <tr key={dc.id} className="hover:bg-[#f8faf9]">
                  <td className="py-2.5 font-mono text-[12px] font-semibold text-[#046c4b]">
                    {dc.id}
                  </td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedDate(dc.date)}
                      className="cursor-pointer font-medium text-[#162123] hover:text-[#046c4b] hover:underline"
                    >
                      {formatBillingDate(dc.date)}
                    </button>
                  </td>
                  <td className="py-2.5">
                    <StatusBadge status={dc.status} />
                  </td>
                  <td className="py-2.5 text-right font-semibold">
                    {formatPaiseINR(dc.snapshot.netCollectionPaise)}
                  </td>
                  <td className="py-2.5 text-right">
                    {dc.snapshot.differencePaise > 0 ? "+" : ""}
                    {formatPaiseINR(dc.snapshot.differencePaise)}
                  </td>
                  <td className="py-2.5">
                    <StatusBadge status={dc.snapshot.cashStatus} />
                  </td>
                  <td className="py-2.5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPrintTarget({ dateISO: dc.date, closing: dc, detailed: true })}
                    >
                      <Printer className="size-3.5" />
                      Print
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Cash Movement Modal */}
      <Modal
        open={movementOpen}
        onClose={() => setMovementOpen(false)}
        title="Record Cash Drawer Entry"
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setMovementOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleRecordMovement}>
              Save Entry
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <FormField label="Movement Type">
            <Select
              value={moveType}
              onChange={(e) => setMoveType(e.target.value as CashMovementType)}
              options={(Object.keys(MOVEMENT_LABELS) as CashMovementType[]).map((k) => ({
                value: k,
                label: MOVEMENT_LABELS[k],
              }))}
            />
          </FormField>
          <FormField label="Amount (₹)" required>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={moveAmountRupees}
              onChange={(e) => setMoveAmountRupees(e.target.value)}
            />
          </FormField>
          <FormField label="Description" required>
            <Input
              value={moveDesc}
              onChange={(e) => setMoveDesc(e.target.value)}
              placeholder="e.g., Clinic tea & stationery / Evening bank deposit"
            />
          </FormField>
        </div>
      </Modal>

      {/* 7-Step Closing Confirmation Modal */}
      <Modal
        open={closeModalOpen}
        onClose={() => setCloseModalOpen(false)}
        title={`Confirm Daily Closing — ${formatBillingDate(activeDate)}`}
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCloseModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleCloseDay}>
              <Lock className="size-4" />
              Lock &amp; Close Day
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-[13px] tabular-nums">
          <p className="text-[#5c696d]">
            Closing locks a snapshot of today&apos;s billing, payment collections, refunds, and physical cash reconciliation. Reopening later requires an explicit reason.
          </p>
          <div className="space-y-1.5 rounded-xl border border-[#e5eae8] bg-[#f8faf9] p-4">
            <div className="flex justify-between"><span>1. Invoices Issued</span><strong>{displaySnapshot.todaysInvoiceCount} ({formatPaiseINR(displaySnapshot.todaysBilledPaise)})</strong></div>
            <div className="flex justify-between"><span>2. Gross Collections</span><strong>{formatPaiseINR(displaySnapshot.todaysGrossCollectionPaise)}</strong></div>
            <div className="flex justify-between"><span>3. Refunds Issued</span><strong className="text-[#b42318]">-{formatPaiseINR(displaySnapshot.todaysRefundsPaise)}</strong></div>
            <div className="flex justify-between"><span>4. Net Collection</span><strong className="text-[#046c4b]">{formatPaiseINR(displaySnapshot.netCollectionPaise)}</strong></div>
            <div className="flex justify-between"><span>5. Expected Cash</span><strong>{formatPaiseINR(liveSnapshot.expectedCashPaise)}</strong></div>
            <div className="flex justify-between"><span>6. Actual Cash Counted</span><strong>{formatPaiseINR(liveSnapshot.actualCashPaise)}</strong></div>
            <div className="flex justify-between border-t border-[#e5eae8] pt-1.5">
              <span>7. Cash Status</span>
              <StatusBadge status={liveSnapshot.cashStatus} />
            </div>
          </div>
          {liveSnapshot.differencePaise !== 0 && !discrepancyReason.trim() && (
            <p className="rounded-lg bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]">
              Discrepancy detected ({formatPaiseINR(liveSnapshot.differencePaise)}). Enter a Discrepancy Reason before locking.
            </p>
          )}
        </div>
      </Modal>

      {/* Reopen Modal */}
      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title={`Reopen Closed Day — ${formatBillingDate(activeDate)}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setReopenOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleReopen}>
              Reopen Day
            </Button>
          </>
        }
      >
        <FormField label="Reason for Reopening" required>
          <Textarea
            rows={3}
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            placeholder="e.g., Recounting cash drawer after late receipt discovery"
          />
        </FormField>
      </Modal>

      {/* Printable A4 Closing Report Modal */}
      <Modal
        open={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
        title={printTarget ? `Daily Closing Report — ${formatBillingDate(printTarget.dateISO)}` : "Report"}
        size="xl"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              className="mr-auto"
              onClick={() =>
                setPrintTarget((prev) => (prev ? { ...prev, detailed: !prev.detailed } : prev))
              }
            >
              {printTarget?.detailed ? "Switch to Summary" : "Switch to Detailed"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPrintTarget(null)}>
              Close
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" />
              Print A4 Report
            </Button>
          </>
        }
      >
        {printTarget && (
          <div className="admin-receipt-print-area overflow-x-auto rounded-lg border border-[#e5eae8] bg-[#f1f5f4] p-4">
            <PrintableDailyClosingSheet
              dateISO={printTarget.dateISO}
              snapshot={printTarget.closing?.snapshot ?? displaySnapshot}
              closingRemarks={printTarget.closing?.closingRemarks ?? closingRemarks}
              preparedBy={printTarget.closing?.closedBy ?? state.staff?.[0]?.name ?? state.doctor.name}
              detailed={printTarget.detailed}
              opts={{ prefs, doctorName: state.doctor.name }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
