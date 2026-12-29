"use client";

import {
  AlertTriangle,
  CalendarClock,
  Clock,
  FileText,
  IndianRupee,
  PhoneCall,
  Search,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { PatientLedgerView } from "@/components/admin/billing/PatientLedgerView";
import { PaymentCollectionDrawer } from "@/components/admin/billing/PaymentCollectionDrawer";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  DatePicker,
  EmptyState,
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
  computeAgeingBuckets,
  computeInvoiceFinancialState,
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatPaiseINR,
} from "@/lib/admin-billing";
import type { AgeingBucketId, BillingInvoice } from "@/lib/admin-billing-types";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

export function OutstandingClient() {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const [todayISO, setTodayISO] = useState("");
  const [viewMode, setViewMode] = useState<"patient" | "invoice">("patient");
  const [bucketFilter, setBucketFilter] = useState<"all" | AgeingBucketId>("all");
  const [search, setSearch] = useState("");
  const [collectTarget, setCollectTarget] = useState<{
    patientId: string;
    patientName: string;
    invoice?: BillingInvoice;
  } | null>(null);
  const [dueDateTarget, setDueDateTarget] = useState<BillingInvoice | null>(null);
  const [newDueDate, setNewDueDate] = useState("");
  const [dueDateReason, setDueDateReason] = useState("");
  const [contactTarget, setContactTarget] = useState<BillingInvoice | null>(null);
  const [contactMethod, setContactMethod] = useState<"Phone" | "In Person" | "SMS (Demo)" | "Other">("Phone");
  const [contactOutcome, setContactOutcome] = useState("");
  const [contactNote, setContactNote] = useState("");
  const [statementTarget, setStatementTarget] = useState<{ patientId: string; patientName: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setTodayISO(getKolkataDateISO(Date.now())), 0);
    return () => window.clearTimeout(t);
  }, []);

  const invoices = state?.billingInvoices ?? [];
  const payments = state?.billingPayments ?? [];
  const refunds = state?.billingRefunds ?? [];
  const adjustments = state?.billingAdjustments ?? [];
  const prefs = state?.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;

  const ageing = useMemo(
    () =>
      computeAgeingBuckets(
        invoices,
        payments,
        refunds,
        adjustments,
        todayISO || undefined,
      ),
    [invoices, payments, refunds, adjustments, todayISO],
  );

  const openInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((inv) => inv.lifecycleStatus !== "Draft" && inv.lifecycleStatus !== "Cancelled")
      .map((inv) => {
        const fin = computeInvoiceFinancialState(inv, payments, refunds, adjustments, todayISO || undefined);
        const bucket = ageing.invoiceBucketMap[inv.id];
        return { inv, fin, bucket };
      })
      .filter(({ fin }) => fin.balanceDuePaise > 0)
      .filter(({ bucket }) => (bucketFilter === "all" ? true : bucket === bucketFilter))
      .filter(({ inv }) => {
        if (!q) return true;
        return `${inv.invoiceNumber} ${inv.patientName} ${inv.patientId} ${inv.patientPhone ?? ""}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.fin.daysOverdue - a.fin.daysOverdue || a.inv.date.localeCompare(b.inv.date));
  }, [invoices, payments, refunds, adjustments, todayISO, ageing.invoiceBucketMap, bucketFilter, search]);

  const patientRows = useMemo(() => {
    const map = new Map<
      string,
      {
        patientId: string;
        patientName: string;
        patientPhone?: string;
        invoiceCount: number;
        totalDuePaise: number;
        oldestDate: string;
        maxDaysOverdue: number;
        oldestInvoice: BillingInvoice;
      }
    >();
    for (const row of openInvoices) {
      const prev = map.get(row.inv.patientId);
      if (!prev) {
        map.set(row.inv.patientId, {
          patientId: row.inv.patientId,
          patientName: row.inv.patientName,
          patientPhone: row.inv.patientPhone,
          invoiceCount: 1,
          totalDuePaise: row.fin.balanceDuePaise,
          oldestDate: row.inv.date,
          maxDaysOverdue: row.fin.daysOverdue,
          oldestInvoice: row.inv,
        });
      } else {
        prev.invoiceCount += 1;
        prev.totalDuePaise += row.fin.balanceDuePaise;
        if (row.inv.date < prev.oldestDate) {
          prev.oldestDate = row.inv.date;
          prev.oldestInvoice = row.inv;
        }
        if (row.fin.daysOverdue > prev.maxDaysOverdue) {
          prev.maxDaysOverdue = row.fin.daysOverdue;
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.maxDaysOverdue - a.maxDaysOverdue || b.totalDuePaise - a.totalDuePaise,
    );
  }, [openInvoices]);

  if (!state) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const overdueInvoicesCount = openInvoices.filter((r) => r.fin.isOverdue).length;

  const handleSaveDueDate = () => {
    if (!dueDateTarget) return;
    if (!dueDateReason.trim()) {
      notify("Please enter a reason for updating the due date.", "error");
      return;
    }
    clinicActions.updateInvoiceDueDate(dueDateTarget.id, newDueDate || undefined, dueDateReason);
    notify(`Due date updated for ${dueDateTarget.invoiceNumber}.`, "success");
    setDueDateTarget(null);
    setDueDateReason("");
  };

  const handleSaveContact = () => {
    if (!contactTarget) return;
    if (!contactOutcome.trim()) {
      notify("Please enter the follow-up outcome.", "error");
      return;
    }
    clinicActions.addOutstandingContactAttempt(contactTarget.id, {
      method: contactMethod,
      outcome: contactOutcome.trim(),
      note: contactNote.trim() || undefined,
    });
    notify(`Contact attempt logged for ${contactTarget.invoiceNumber}.`, "success");
    setContactTarget(null);
    setContactOutcome("");
    setContactNote("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Wallet}
        title="Outstanding Balances & Ageing"
        description="Track unpaid and partially paid invoices, review 8-bucket overdue ageing, log manual follow-ups, and collect combined dues."
      />

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Outstanding"
          value={formatPaiseINR(ageing.totalOutstandingPaise)}
          icon={IndianRupee}
        />
        <StatCard
          label="Patients With Dues"
          value={String(ageing.patientIdsWithDue.length)}
          icon={Users}
        />
        <StatCard
          label="Open Invoices"
          value={String(openInvoices.length)}
          icon={FileText}
        />
        <StatCard
          label="Due Today"
          value={formatPaiseINR(ageing.dueTodayPaise)}
          icon={Clock}
        />
        <StatCard
          label="Overdue Amount"
          value={formatPaiseINR(ageing.overduePaise)}
          meta={`${overdueInvoicesCount} overdue`}
          icon={AlertTriangle}
        />
        <StatCard
          label="Partially Paid Dues"
          value={formatPaiseINR(ageing.partiallyPaidPaise)}
          icon={Wallet}
        />
      </div>

      {/* 8-Bucket Ageing Filter Strip */}
      <div className="rounded-2xl border border-[#dfe5e3] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13.5px] font-semibold text-[#162123]">
            Ageing Breakdown (Click any bucket to filter)
          </h2>
          {bucketFilter !== "all" && (
            <button
              type="button"
              onClick={() => setBucketFilter("all")}
              className="cursor-pointer text-[12px] font-medium text-[#046c4b] hover:underline"
            >
              Show All Buckets
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {ageing.buckets.map((b) => {
            const active = bucketFilter === b.id;
            const isDanger = b.id === "days_31_60" || b.id === "over_60";
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucketFilter(active ? "all" : b.id)}
                className={`cursor-pointer rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? "border-[#046c4b] bg-[#edf6f2]"
                    : b.outstandingPaise > 0 && isDanger
                      ? "border-[#fecaca] bg-[#fff5f5] hover:border-[#f87171]"
                      : "border-[#e5eae8] bg-[#fafbfb] hover:border-[#cbd5e1]"
                }`}
              >
                <p className="text-[10.5px] font-medium leading-tight text-[#5c696d]">{b.label}</p>
                <p
                  className={`mt-1 text-[14px] font-bold tabular-nums ${
                    b.outstandingPaise > 0 && isDanger ? "text-[#b42318]" : "text-[#162123]"
                  }`}
                >
                  {formatPaiseINR(b.outstandingPaise)}
                </p>
                <p className="text-[10px] text-[#64748b]">
                  {b.invoiceCount} inv · {b.patientCount} pt
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#dfe5e3] bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode("patient")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              viewMode === "patient"
                ? "bg-[#046c4b] text-white"
                : "text-[#5c696d] hover:text-[#162123]"
            }`}
          >
            Patient-wise ({patientRows.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("invoice")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              viewMode === "invoice"
                ? "bg-[#046c4b] text-white"
                : "text-[#5c696d] hover:text-[#162123]"
            }`}
          >
            Invoice-wise ({openInvoices.length})
          </button>
        </div>

        <div className="relative w-full max-w-[300px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94a3b8]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient or invoice..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Table */}
      {openInvoices.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No outstanding balances found"
          description={
            bucketFilter === "all"
              ? "All issued invoices are currently settled."
              : "No open invoices fall into the selected ageing bucket."
          }
        />
      ) : viewMode === "patient" ? (
        <div className="overflow-x-auto rounded-2xl border border-[#dfe5e3] bg-white">
          <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e5eae8] bg-[#f8faf9] text-[11px] font-semibold uppercase tracking-wide text-[#5c696d]">
                <th className="px-4 py-3">Patient</th>
                <th className="px-3 py-3 text-center">Open Invoices</th>
                <th className="px-3 py-3">Oldest Invoice</th>
                <th className="px-3 py-3">Ageing Status</th>
                <th className="px-3 py-3 text-right">Total Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f3] tabular-nums">
              {patientRows.map((p) => (
                <tr key={p.patientId} className="hover:bg-[#f8faf9]">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/patients/${p.patientId}`}
                      className="font-semibold text-[#162123] hover:text-[#046c4b]"
                    >
                      {p.patientName}
                    </Link>
                    <p className="font-mono text-[11px] text-[#64748b]">
                      {p.patientId} {p.patientPhone ? `· ${p.patientPhone}` : ""}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-center font-medium">{p.invoiceCount}</td>
                  <td className="px-3 py-3">
                    <p className="font-mono text-[12px] text-[#046c4b]">{p.oldestInvoice.invoiceNumber}</p>
                    <p className="text-[11px] text-[#64748b]">{formatBillingDate(p.oldestDate)}</p>
                  </td>
                  <td className="px-3 py-3">
                    {p.maxDaysOverdue > 0 ? (
                      <span className="inline-flex items-center rounded-md bg-[#fef3f2] px-2 py-0.5 text-[11.5px] font-semibold text-[#b42318]">
                        {p.maxDaysOverdue}d overdue
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-[#edf6f2] px-2 py-0.5 text-[11.5px] font-medium text-[#046c4b]">
                        Current
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right text-[14.5px] font-bold text-[#b42318]">
                    {formatPaiseINR(p.totalDuePaise)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setStatementTarget({ patientId: p.patientId, patientName: p.patientName })
                        }
                      >
                        Statement
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setCollectTarget({
                            patientId: p.patientId,
                            patientName: p.patientName,
                            invoice: p.oldestInvoice,
                          })
                        }
                      >
                        Collect
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#dfe5e3] bg-white">
          <table className="w-full min-w-[920px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e5eae8] bg-[#f8faf9] text-[11px] font-semibold uppercase tracking-wide text-[#5c696d]">
                <th className="px-4 py-3">Invoice</th>
                <th className="px-3 py-3">Patient</th>
                <th className="px-3 py-3">Due Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Net Value</th>
                <th className="px-3 py-3 text-right">Paid</th>
                <th className="px-3 py-3 text-right">Balance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f3] tabular-nums">
              {openInvoices.map(({ inv, fin }) => (
                <tr key={inv.id} className="hover:bg-[#f8faf9]">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/billing/${inv.id}`}
                      className="font-mono text-[12.5px] font-semibold text-[#046c4b] hover:underline"
                    >
                      {inv.invoiceNumber}
                    </Link>
                    <p className="text-[11px] text-[#64748b]">{formatBillingDate(inv.date)}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-medium text-[#162123]">{inv.patientName}</p>
                    <p className="text-[11px] text-[#64748b]">
                      {inv.contactAttempts?.length
                        ? `${inv.contactAttempts.length} follow-up${inv.contactAttempts.length === 1 ? "" : "s"}`
                        : inv.patientId}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <p className={fin.isOverdue ? "font-semibold text-[#b42318]" : "text-[#334155]"}>
                      {inv.dueDate ? formatBillingDate(inv.dueDate) : "No due date"}
                    </p>
                    {fin.isOverdue && (
                      <p className="text-[10.5px] text-[#b42318]">{fin.daysOverdue}d overdue</p>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={fin.paymentStatus} />
                  </td>
                  <td className="px-3 py-3 text-right">{formatPaiseINR(fin.netInvoiceValuePaise)}</td>
                  <td className="px-3 py-3 text-right text-[#046c4b]">{formatPaiseINR(fin.netPaidPaise)}</td>
                  <td className="px-3 py-3 text-right font-bold text-[#b42318]">
                    {formatPaiseINR(fin.balanceDuePaise)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Update due date"
                        onClick={() => {
                          setDueDateTarget(inv);
                          setNewDueDate(inv.dueDate ?? "");
                          setDueDateReason("");
                        }}
                      >
                        <CalendarClock className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Log manual follow-up"
                        onClick={() => {
                          setContactTarget(inv);
                          setContactOutcome("");
                          setContactNote("");
                        }}
                      >
                        <PhoneCall className="size-3.5" />
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setCollectTarget({
                            patientId: inv.patientId,
                            patientName: inv.patientName,
                            invoice: inv,
                          })
                        }
                      >
                        Collect
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Multi-invoice Payment Collection Drawer */}
      {collectTarget && (
        <PaymentCollectionDrawer
          open={Boolean(collectTarget)}
          onClose={() => setCollectTarget(null)}
          patientId={collectTarget.patientId}
          patientName={collectTarget.patientName}
          primaryInvoice={collectTarget.invoice}
          allowPreviousOutstanding
          onSuccess={(payment) => {
            notify(
              payment.status === "Successful"
                ? `Collected ${formatPaiseINR(payment.amountPaise)} (${payment.receiptNumber}).`
                : `Payment recorded as ${payment.status}.`,
              payment.status === "Successful" ? "success" : "info",
            );
            setCollectTarget(null);
          }}
        />
      )}

      {/* Due Date Modal */}
      <Modal
        open={Boolean(dueDateTarget)}
        onClose={() => setDueDateTarget(null)}
        title={`Update Due Date — ${dueDateTarget?.invoiceNumber ?? ""}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDueDateTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveDueDate}>
              Save Due Date
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <FormField label="New Due Date (leave empty to clear)">
            <DatePicker value={newDueDate} onChange={(e) => setNewDueDate(e.target.value)} />
          </FormField>
          <FormField label="Reason for Change" required>
            <Input
              value={dueDateReason}
              onChange={(e) => setDueDateReason(e.target.value)}
              placeholder="e.g., Patient requested extension till salary day"
            />
          </FormField>
        </div>
      </Modal>

      {/* Manual Contact Attempt Modal */}
      <Modal
        open={Boolean(contactTarget)}
        onClose={() => setContactTarget(null)}
        title={`Log Follow-up — ${contactTarget?.invoiceNumber ?? ""}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setContactTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveContact}>
              Log Contact
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <p className="text-[12px] text-[#64748b]">
            Manual demonstration record only — no SMS, WhatsApp, or email is actually sent.
          </p>
          <FormField label="Contact Method">
            <Select
              value={contactMethod}
              onChange={(e) =>
                setContactMethod(e.target.value as "Phone" | "In Person" | "SMS (Demo)" | "Other")
              }
              options={[
                { value: "Phone", label: "Phone" },
                { value: "In Person", label: "In Person" },
                { value: "SMS (Demo)", label: "SMS (Demo)" },
                { value: "Other", label: "Other" },
              ]}
            />
          </FormField>
          <FormField label="Outcome" required>
            <Input
              value={contactOutcome}
              onChange={(e) => setContactOutcome(e.target.value)}
              placeholder="e.g., Promised to settle on Friday visit"
            />
          </FormField>
          <FormField label="Notes">
            <Textarea
              rows={2}
              value={contactNote}
              onChange={(e) => setContactNote(e.target.value)}
              placeholder="Optional internal note"
            />
          </FormField>
        </div>
      </Modal>

      {/* Patient Ledger Statement Modal */}
      <Modal
        open={Boolean(statementTarget)}
        onClose={() => setStatementTarget(null)}
        title={statementTarget ? `Account Statement — ${statementTarget.patientName}` : "Statement"}
        size="xl"
      >
        {statementTarget && (
          <PatientLedgerView
            patientId={statementTarget.patientId}
            patientName={statementTarget.patientName}
            invoices={invoices}
            payments={payments}
            refunds={refunds}
            adjustments={adjustments}
            prefs={prefs}
            doctorName={state.doctor.name}
          />
        )}
      </Modal>
    </div>
  );
}
