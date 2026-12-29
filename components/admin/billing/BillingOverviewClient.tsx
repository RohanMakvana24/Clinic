"use client";

import {
  AlertTriangle,
  Banknote,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  Tag,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  EmptyState,
  Input,
  PageHeader,
  PatientAvatar,
  Select,
  StatCard,
  StatusBadge,
} from "@/components/admin/ui";
import {
  addDaysToISODate,
  buildInvoicesCsv,
  computeInvoiceFinancialState,
  formatBillingDate,
  formatPaiseINR,
  paiseToRupees,
  triggerCsvDownload,
} from "@/lib/admin-billing";
import type { BillingInvoice } from "@/lib/admin-billing-types";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { PaymentCollectionDrawer } from "./PaymentCollectionDrawer";

type QuickTab =
  | "all"
  | "today"
  | "draft"
  | "paid"
  | "partial"
  | "unpaid"
  | "overdue"
  | "refunded"
  | "cancelled";

type DatePreset = "all" | "today" | "yesterday" | "7d" | "month" | "last_month" | "custom";

export function BillingOverviewClient() {
  const router = useRouter();
  const { ready, state, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [todayISO, setTodayISO] = useState("2026-12-29");
  useEffect(() => {
    const id = window.setTimeout(() => setTodayISO(getKolkataDateISO(Date.now())), 0);
    return () => window.clearTimeout(id);
  }, []);

  const [quickTab, setQuickTab] = useState<QuickTab>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [payingInvoice, setPayingInvoice] = useState<BillingInvoice | null>(null);

  const enrichedInvoices = useMemo(() => {
    const invoices = state?.billingInvoices ?? [];
    const payments = state?.billingPayments ?? [];
    const refunds = state?.billingRefunds ?? [];
    const adjustments = state?.billingAdjustments ?? [];
    return invoices.map((inv) => {
      const fin = computeInvoiceFinancialState(inv, payments, refunds, adjustments, todayISO);
      const receipts = payments
        .filter((p) => p.status === "Successful" && p.allocations.some((a) => a.invoiceId === inv.id))
        .map((p) => p.receiptNumber)
        .filter(Boolean);
      const refs = payments
        .filter((p) => p.allocations.some((a) => a.invoiceId === inv.id))
        .map((p) => p.reference)
        .filter(Boolean);
      return { inv, fin, receipts, refs };
    });
  }, [state, todayISO]);

  // Summary cards strictly distinguishing invoice-date vs payment-date metrics
  const kpis = useMemo(() => {
    const payments = state?.billingPayments ?? [];
    const refunds = state?.billingRefunds ?? [];
    const activeToday = enrichedInvoices.filter(
      (x) =>
        x.inv.date === todayISO &&
        x.inv.lifecycleStatus !== "Draft" &&
        x.inv.lifecycleStatus !== "Cancelled",
    );
    const todaysInvoicedPaise = activeToday.reduce((s, x) => s + x.inv.invoiceTotalPaise, 0);
    const todaysDiscountsPaise = activeToday.reduce((s, x) => s + x.inv.totalDiscountPaise, 0);
    const todaysCollectionPaise = payments
      .filter((p) => p.status === "Successful" && p.date === todayISO)
      .reduce((s, p) => s + p.amountPaise, 0);
    const todaysRefundsPaise = refunds
      .filter((r) => r.status === "Completed" && r.date === todayISO)
      .reduce((s, r) => s + r.refundAmountPaise, 0);
    const totalOutstandingPaise = enrichedInvoices
      .filter((x) => x.inv.lifecycleStatus !== "Draft" && x.inv.lifecycleStatus !== "Cancelled")
      .reduce((s, x) => s + x.fin.balanceDuePaise, 0);
    const partialCount = enrichedInvoices.filter(
      (x) =>
        x.inv.lifecycleStatus !== "Draft" &&
        x.inv.lifecycleStatus !== "Cancelled" &&
        x.fin.paymentStatus === "Partially Paid",
    ).length;

    return {
      todaysInvoicedPaise,
      todaysCollectionPaise,
      totalOutstandingPaise,
      partialCount,
      todaysDiscountsPaise,
      todaysRefundsPaise,
    };
  }, [enrichedInvoices, state, todayISO]);

  // Compact 7-day trend: invoiced vs collected (clearly separated!)
  const chartData = useMemo(() => {
    const payments = state?.billingPayments ?? [];
    const days: Array<{ label: string; invoiced: number; collected: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDaysToISODate(todayISO, -i);
      const invoicedPaise = enrichedInvoices
        .filter(
          (x) =>
            x.inv.date === d &&
            x.inv.lifecycleStatus !== "Draft" &&
            x.inv.lifecycleStatus !== "Cancelled",
        )
        .reduce((s, x) => s + x.inv.invoiceTotalPaise, 0);
      const collectedPaise = payments
        .filter((p) => p.status === "Successful" && p.date === d)
        .reduce((s, p) => s + p.amountPaise, 0);
      days.push({
        label: formatBillingDate(d).slice(0, 6),
        invoiced: paiseToRupees(invoicedPaise),
        collected: paiseToRupees(collectedPaise),
      });
    }
    return days;
  }, [enrichedInvoices, state, todayISO]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const monthPrefix = todayISO.slice(0, 7);
    const yesterdayISO = addDaysToISODate(todayISO, -1);
    const sevenDaysAgo = addDaysToISODate(todayISO, -6);

    const lastMonthDate = new Date(`${todayISO}T12:00:00`);
    lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
    const lastMonthPrefix = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, "0")}`;

    return enrichedInvoices.filter(({ inv, fin, receipts, refs }) => {
      if (quickTab === "today" && inv.date !== todayISO) return false;
      if (quickTab === "draft" && inv.lifecycleStatus !== "Draft") return false;
      if (quickTab === "cancelled" && inv.lifecycleStatus !== "Cancelled") return false;
      if (quickTab === "paid" && (inv.lifecycleStatus === "Draft" || inv.lifecycleStatus === "Cancelled" || fin.paymentStatus !== "Paid")) return false;
      if (quickTab === "partial" && fin.paymentStatus !== "Partially Paid") return false;
      if (quickTab === "unpaid" && (inv.lifecycleStatus === "Draft" || inv.lifecycleStatus === "Cancelled" || fin.paymentStatus !== "Unpaid")) return false;
      if (quickTab === "overdue" && !fin.isOverdue) return false;
      if (quickTab === "refunded" && fin.paymentStatus !== "Refunded" && fin.paymentStatus !== "Partially Refunded") return false;

      if (datePreset === "today" && inv.date !== todayISO) return false;
      if (datePreset === "yesterday" && inv.date !== yesterdayISO) return false;
      if (datePreset === "7d" && (inv.date < sevenDaysAgo || inv.date > todayISO)) return false;
      if (datePreset === "month" && !inv.date.startsWith(monthPrefix)) return false;
      if (datePreset === "last_month" && !inv.date.startsWith(lastMonthPrefix)) return false;
      if (datePreset === "custom") {
        if (customStart && inv.date < customStart) return false;
        if (customEnd && inv.date > customEnd) return false;
      }

      if (categoryFilter !== "All" && inv.category !== categoryFilter) return false;

      if (q) {
        const hay = [
          inv.invoiceNumber,
          inv.patientName,
          inv.patientId,
          inv.patientPhone ?? "",
          inv.caseNumber ?? "",
          ...receipts,
          ...refs,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedInvoices, quickTab, datePreset, customStart, customEnd, categoryFilter, search, todayISO]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleExport = () => {
    triggerCsvDownload(
      `aastha-invoices-${todayISO}.csv`,
      buildInvoicesCsv(filtered.map((x) => x.inv)),
    );
    notify(`Exported ${filtered.length} invoice(s) to CSV.`, "success");
  };

  if (!ready || !state) {
    return <div className="p-8 text-[13px] text-[#647175]">Loading billing directory…</div>;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Receipt}
        title="Billing & Invoices"
        description="Manage patient invoices, consultation charges, discounts, and simulated collections."
        actions={
          <>
            <Link href="/admin/billing/services">
              <Button variant="outline" size="sm" icon={Tag}>
                Services
              </Button>
            </Link>
            <Button variant="outline" size="sm" icon={Download} onClick={handleExport}>
              Export CSV
            </Button>
            <Link href="/admin/billing/settings">
              <Button variant="outline" size="sm" icon={Settings}>
                Settings
              </Button>
            </Link>
            <Link href="/admin/billing/new">
              <Button size="sm" icon={Plus}>
                New Invoice
              </Button>
            </Link>
          </>
        }
      />

      {/* 6 Clickable Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <button type="button" onClick={() => { setQuickTab("today"); setPage(1); }} className="cursor-pointer text-left">
          <StatCard
            label="Today's Invoiced"
            value={formatPaiseINR(kpis.todaysInvoicedPaise)}
            icon={Receipt}
            meta="Invoice date"
          />
        </button>
        <Link href="/admin/payments" className="text-left">
          <StatCard
            label="Today's Collection"
            value={formatPaiseINR(kpis.todaysCollectionPaise)}
            icon={Banknote}
            meta="Payment date"
          />
        </Link>
        <Link href="/admin/outstanding" className="text-left">
          <StatCard
            label="Total Outstanding"
            value={formatPaiseINR(kpis.totalOutstandingPaise)}
            icon={Wallet}
            meta="All open dues"
          />
        </Link>
        <button type="button" onClick={() => { setQuickTab("partial"); setPage(1); }} className="cursor-pointer text-left">
          <StatCard
            label="Partially Paid"
            value={String(kpis.partialCount)}
            icon={CreditCard}
            meta="Open invoices"
          />
        </button>
        <button type="button" onClick={() => { setQuickTab("today"); setPage(1); }} className="cursor-pointer text-left">
          <StatCard
            label="Today's Discounts"
            value={formatPaiseINR(kpis.todaysDiscountsPaise)}
            icon={Tag}
            meta="Invoice date"
          />
        </button>
        <Link href="/admin/refunds" className="text-left">
          <StatCard
            label="Today's Refunds"
            value={formatPaiseINR(kpis.todaysRefundsPaise)}
            icon={RotateCcw}
            meta="Completed refunds"
          />
        </Link>
      </div>

      {/* Compact Invoiced vs Collected 7-day Chart */}
      <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[13.5px] font-semibold text-[#162123]">
              Invoiced vs Collected (Last 7 Days)
            </h2>
            <p className="text-[11.5px] text-[#647175]">
              Billed amounts follow invoice date; collections follow actual payment date.
            </p>
          </div>
          <Link href="/admin/daily-closing">
            <Button variant="outline" size="sm">
              Open Daily Closing
            </Button>
          </Link>
        </div>
        <div className="h-[190px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef1f3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#647175" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#647175" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
              <Tooltip
                formatter={(val) => [`₹${Number(val ?? 0).toLocaleString("en-IN")}`, ""]}
                contentStyle={{ borderRadius: 10, border: "1px solid #e5e9ec", fontSize: 12 }}
              />
              <Bar dataKey="invoiced" name="Invoiced" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={24} />
              <Bar dataKey="collected" name="Collected" fill="#046c4b" radius={[4, 4, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All Invoices"],
            ["today", "Today"],
            ["draft", "Drafts"],
            ["paid", "Paid"],
            ["partial", "Partially Paid"],
            ["unpaid", "Unpaid"],
            ["overdue", "Overdue"],
            ["refunded", "Refunded"],
            ["cancelled", "Cancelled"],
          ] as Array<[QuickTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setQuickTab(id);
              setPage(1);
            }}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
              quickTab === id
                ? "border-[#046c4b] bg-[#046c4b] text-white"
                : "border-[#dce3e1] bg-white text-[#475458] hover:border-[#046c4b]/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[#e5e9ec] bg-white p-3.5">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]" aria-hidden="true" />
          <Input
            placeholder="Search invoice #, patient, ID, receipt #, case #…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={datePreset}
          onChange={(e) => {
            setDatePreset(e.target.value as DatePreset);
            setPage(1);
          }}
          className="w-[160px]"
          options={[
            { value: "all", label: "All Dates" },
            { value: "today", label: "Today" },
            { value: "yesterday", label: "Yesterday" },
            { value: "7d", label: "Last 7 Days" },
            { value: "month", label: "This Month" },
            { value: "last_month", label: "Last Month" },
            { value: "custom", label: "Custom Range" },
          ]}
        />
        {datePreset === "custom" && (
          <>
            <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-[145px]" />
            <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-[145px]" />
          </>
        )}
        <Select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="w-[160px]"
          options={[
            { value: "All", label: "All Categories" },
            { value: "Consultation", label: "Consultation" },
            { value: "Follow-up", label: "Follow-up" },
            { value: "Medicines", label: "Medicines" },
            { value: "Combined Bill", label: "Combined Bill" },
            { value: "Procedure", label: "Procedure" },
            { value: "Investigation", label: "Investigation" },
            { value: "Other", label: "Other" },
          ]}
        />
        {(quickTab !== "all" || datePreset !== "all" || categoryFilter !== "All" || search) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuickTab("all");
              setDatePreset("all");
              setCategoryFilter("All");
              setSearch("");
              setCustomStart("");
              setCustomEnd("");
              setPage(1);
            }}
          >
            Clear All
          </Button>
        )}
      </div>

      {/* Invoice Directory Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        {pageRows.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Receipt}
              title="No matching invoices"
              description="Try clearing filters or create a new patient invoice."
              action={
                <Link href="/admin/billing/new">
                  <Button size="sm" icon={Plus}>
                    New Invoice
                  </Button>
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-[13px]">
                <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-3 py-3">Patient</th>
                    <th className="px-3 py-3">Date</th>
                    <th className="px-3 py-3">Summary</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="px-3 py-3 text-right">Net Paid</th>
                    <th className="px-3 py-3 text-right">Balance</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f3f4]">
                  {pageRows.map(({ inv, fin }) => (
                    <tr key={inv.id} className="hover:bg-[#f7faf9]">
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/billing/${inv.id}`}
                          className="font-mono text-[12px] font-semibold text-[#046c4b] hover:underline"
                        >
                          {inv.invoiceNumber}
                        </Link>
                        <p className="text-[11px] text-[#647175]">{inv.lifecycleStatus}</p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <PatientAvatar name={inv.patientName} size="sm" />
                          <div>
                            <Link
                              href={`/admin/patients/${inv.patientId}`}
                              className="font-medium text-[#162123] hover:text-[#046c4b]"
                            >
                              {inv.patientName}
                            </Link>
                            <p className="font-mono text-[11px] text-[#647175]">{inv.patientId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[#475458]">
                        <p>{formatBillingDate(inv.date)}</p>
                        {fin.isOverdue && (
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#b42318]">
                            <AlertTriangle className="size-3" aria-hidden="true" />
                            {fin.daysOverdue}d overdue
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <p className="max-w-[180px] truncate text-[#2c383b]">
                          {inv.items[0]?.name ?? inv.category}
                        </p>
                        <p className="text-[11px] text-[#647175]">
                          {inv.items.length} item{inv.items.length === 1 ? "" : "s"} · {inv.category}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#162123]">
                        {formatPaiseINR(inv.lifecycleStatus === "Draft" ? inv.invoiceTotalPaise : fin.netInvoiceValuePaise)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#046c4b]">
                        {formatPaiseINR(fin.netPaidPaise)}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-semibold tabular-nums ${
                          fin.balanceDuePaise > 0 ? "text-[#b42318]" : "text-[#475458]"
                        }`}
                      >
                        {formatPaiseINR(fin.balanceDuePaise)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          status={
                            inv.lifecycleStatus === "Draft"
                              ? "Draft"
                              : inv.lifecycleStatus === "Cancelled"
                                ? "Cancelled"
                                : fin.paymentStatus
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {inv.lifecycleStatus === "Draft" ? (
                            <Link href={`/admin/billing/${inv.id}/edit`}>
                              <Button variant="outline" size="sm" icon={Edit3}>
                                Edit
                              </Button>
                            </Link>
                          ) : (
                            <Link href={`/admin/billing/${inv.id}`}>
                              <Button variant="outline" size="sm" icon={Eye}>
                                View
                              </Button>
                            </Link>
                          )}
                          {inv.lifecycleStatus !== "Draft" &&
                            inv.lifecycleStatus !== "Cancelled" &&
                            fin.balanceDuePaise > 0 && (
                              <Button
                                size="sm"
                                icon={CreditCard}
                                onClick={() => setPayingInvoice(inv)}
                              >
                                Collect
                              </Button>
                            )}
                          <Link
                            href={`/admin/billing/${inv.id}/print`}
                            aria-label={`Print ${inv.invoiceNumber}`}
                            className="grid size-8 place-items-center rounded-lg border border-[#dce3e1] text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                          >
                            <Printer className="size-3.5" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            aria-label={`Duplicate ${inv.invoiceNumber} as draft`}
                            title="Duplicate as Draft"
                            onClick={() => {
                              const copy = actions.duplicateInvoiceAsDraft(inv.id);
                              if (copy) {
                                notify(`Duplicated ${inv.invoiceNumber} as draft.`, "success");
                                router.push(`/admin/billing/${copy.id}/edit`);
                              }
                            }}
                            className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#dce3e1] text-[#475458] hover:bg-[#f1f5f4]"
                          >
                            <Copy className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f3] px-4 py-3 text-[12px] text-[#647175]">
              <span>
                Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of{" "}
                {filtered.length} records
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-[#dce3e1] bg-white px-2 text-[12px]"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span className="px-1 font-medium tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {payingInvoice && (
        <PaymentCollectionDrawer
          open={true}
          onClose={() => setPayingInvoice(null)}
          patientId={payingInvoice.patientId}
          patientName={payingInvoice.patientName}
          primaryInvoice={payingInvoice}
          onSuccess={(pay, rec) => {
            notify(
              rec
                ? `Payment ${rec.id} recorded (${formatPaiseINR(pay.amountPaise)}).`
                : `Payment status saved: ${pay.status}.`,
              pay.status === "Successful" ? "success" : "info",
            );
          }}
        />
      )}
    </div>
  );
}
