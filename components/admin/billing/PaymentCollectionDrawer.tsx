"use client";

import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Plus,
  QrCode,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  FormField,
  Input,
  SideDrawer,
} from "@/components/admin/ui";
import {
  allocatePaymentAcrossInvoices,
  calculateCashChangePaise,
  computeInvoiceFinancialState,
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatPaiseINR,
  getKolkataTime24,
  paiseToRupees,
  rupeesToPaise,
} from "@/lib/admin-billing";
import type {
  BillingInvoice,
  BillingPayment,
  BillingPaymentMethod,
  PaymentComponentStatus,
  PaymentReceipt,
} from "@/lib/admin-billing-types";
import { getKolkataDateISO } from "@/lib/admin-queue";

type SplitRow = {
  id: string;
  method: BillingPaymentMethod;
  amountRupees: string;
  reference: string;
};

type PaymentCollectionDrawerProps = {
  open: boolean;
  onClose: () => void;
  patientId: string;
  patientName: string;
  /** Primary invoice to collect against (optional for multi-invoice collection) */
  primaryInvoice?: BillingInvoice;
  /** Allow allocating to older unpaid invoices as well */
  allowPreviousOutstanding?: boolean;
  onSuccess: (payment: BillingPayment, receipt: PaymentReceipt | null) => void;
};

const METHOD_ICONS: Record<BillingPaymentMethod, typeof Banknote> = {
  Cash: Banknote,
  UPI: Smartphone,
  "Debit Card": CreditCard,
  "Credit Card": CreditCard,
  "Bank Transfer": Building2,
  Other: Wallet,
};

const QUICK_CASH_RUPEES = [100, 200, 500, 1000, 2000] as const;

export function PaymentCollectionDrawer({
  open,
  onClose,
  patientId,
  patientName,
  primaryInvoice,
  allowPreviousOutstanding = true,
  onSuccess,
}: PaymentCollectionDrawerProps) {
  const { state, actions } = useClinicStore();
  const prefs = state?.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
  const enabledMethods = prefs.enabledPaymentMethods;

  const openInvoices = useMemo(() => {
    const all = state?.billingInvoices ?? [];
    const pays = state?.billingPayments ?? [];
    const refs = state?.billingRefunds ?? [];
    const adjs = state?.billingAdjustments ?? [];
    return all
      .filter(
        (i) =>
          i.patientId === patientId &&
          i.lifecycleStatus !== "Draft" &&
          i.lifecycleStatus !== "Cancelled",
      )
      .map((i) => {
        const fin = computeInvoiceFinancialState(i, pays, refs, adjs);
        return { inv: i, balanceDuePaise: fin.balanceDuePaise, isOverdue: fin.isOverdue };
      })
      .filter((x) => x.balanceDuePaise > 0)
      .sort((a, b) => a.inv.date.localeCompare(b.inv.date));
  }, [state, patientId]);

  const initialSelectedIds = useMemo(() => {
    if (primaryInvoice) return [primaryInvoice.id];
    return openInvoices.map((x) => x.inv.id);
  }, [primaryInvoice, openInvoices]);

  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds);
  const [mode, setMode] = useState<"full" | "partial" | "split">("full");
  const [method, setMethod] = useState<BillingPaymentMethod>(
    enabledMethods.includes(prefs.defaultPaymentMethod)
      ? prefs.defaultPaymentMethod
      : enabledMethods[0] ?? "Cash",
  );
  const [amountRupees, setAmountRupees] = useState<string>(() => {
    const base = primaryInvoice
      ? openInvoices.find((x) => x.inv.id === primaryInvoice.id)?.balanceDuePaise ??
        primaryInvoice.balanceDuePaise
      : openInvoices.reduce((s, x) => s + x.balanceDuePaise, 0);
    return String(paiseToRupees(base));
  });
  const [tenderedRupees, setTenderedRupees] = useState<string>("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => getKolkataDateISO(Date.now()));
  const [upiStage, setUpiStage] = useState<"idle" | "pending">("idle");
  const [splitRows, setSplitRows] = useState<SplitRow[]>(() => [
    { id: "sp-1", method: "Cash", amountRupees: "", reference: "" },
    { id: "sp-2", method: "UPI", amountRupees: "", reference: "" },
  ]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Stable idempotency key per drawer session prevents accidental double submission
  const idempKeyRef = useRef<string>("");

  const selectedInvoiceObjs = useMemo(
    () => openInvoices.filter((x) => selectedIds.includes(x.inv.id)),
    [openInvoices, selectedIds],
  );
  const totalSelectedDuePaise = selectedInvoiceObjs.reduce((s, x) => s + x.balanceDuePaise, 0);

  const amountPaise = useMemo(() => {
    if (mode === "full") return totalSelectedDuePaise;
    if (mode === "split") {
      return splitRows.reduce((s, r) => s + Math.max(0, rupeesToPaise(r.amountRupees)), 0);
    }
    return Math.max(0, rupeesToPaise(amountRupees));
  }, [mode, totalSelectedDuePaise, splitRows, amountRupees]);

  const cashCalc = useMemo(() => {
    const tendered = tenderedRupees.trim()
      ? rupeesToPaise(tenderedRupees)
      : amountPaise;
    return calculateCashChangePaise(amountPaise, tendered);
  }, [amountPaise, tenderedRupees]);

  const allocationPreview = useMemo(
    () =>
      allocatePaymentAcrossInvoices(
        amountPaise,
        selectedInvoiceObjs.map((x) => ({
          id: x.inv.id,
          invoiceNumber: x.inv.invoiceNumber,
          date: x.inv.date,
          balanceDuePaise: x.balanceDuePaise,
        })),
      ),
    [amountPaise, selectedInvoiceObjs],
  );

  const toggleInvoice = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
    setError("");
  };

  const commitPayment = (status: PaymentComponentStatus, failureReason?: string) => {
    if (submitting) return;
    setError("");

    if (selectedInvoiceObjs.length === 0) {
      setError("Select at least one open invoice to apply payment.");
      return;
    }
    if (amountPaise <= 0) {
      setError("Enter a payment amount greater than ₹0.");
      return;
    }
    if (amountPaise > totalSelectedDuePaise) {
      setError(
        `Payment (${formatPaiseINR(amountPaise)}) exceeds selected balance due (${formatPaiseINR(
          totalSelectedDuePaise,
        )}).`,
      );
      return;
    }
    if (mode !== "split" && method === "Cash" && tenderedRupees.trim() && !cashCalc.valid) {
      setError("Cash tendered is less than the amount being applied.");
      return;
    }
    if (allocationPreview.unallocatedPaise > 0) {
      setError("Unallocated amount remains. Please review selected invoices.");
      return;
    }

    const components =
      mode === "split"
        ? splitRows
            .filter((r) => rupeesToPaise(r.amountRupees) > 0)
            .map((r) => ({
              method: r.method,
              amountPaise: rupeesToPaise(r.amountRupees),
              reference: r.reference || undefined,
            }))
        : [
            {
              method,
              amountPaise,
              tenderedPaise: method === "Cash" && tenderedRupees.trim() ? rupeesToPaise(tenderedRupees) : undefined,
              changeReturnedPaise:
                method === "Cash" && tenderedRupees.trim() ? cashCalc.changeReturnedPaise : undefined,
              reference: reference || undefined,
            },
          ];

    if (components.length === 0) {
      setError("Add at least one payment method with an amount.");
      return;
    }

    setSubmitting(true);
    const res = actions.recordBillingPayment({
      idempotencyKey:
        idempKeyRef.current ||
        (idempKeyRef.current = `pay-${patientId}-${Date.now().toString(36)}`),
      patientId,
      date: paymentDate,
      time: getKolkataTime24(Date.now()),
      components,
      allocations: allocationPreview.allocations.map((a) => ({
        ...a,
        isPreviousOutstanding: primaryInvoice ? a.invoiceId !== primaryInvoice.id : false,
      })),
      status,
      failureReason,
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    onSuccess(res.payment, res.receipt);
    onClose();
  };

  const remainingAfterPaise = Math.max(0, totalSelectedDuePaise - amountPaise);

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title="Collect Payment (Demo)"
      description={`${patientName} (${patientId}) · Simulated clinic transaction only`}
      widthClass="max-w-[540px]"
      footer={
        mode !== "split" && method === "UPI" && upiStage === "idle" ? (
          <>
            <Button variant="outline" size="sm" onClick={onClose}>
              Pay Later
            </Button>
            <Button
              size="sm"
              icon={QrCode}
              onClick={() => {
                if (amountPaise <= 0 || amountPaise > totalSelectedDuePaise) {
                  setError("Check payment amount before starting demo UPI confirmation.");
                  return;
                }
                setError("");
                setUpiStage("pending");
              }}
            >
              Initiate Demo UPI
            </Button>
          </>
        ) : mode !== "split" && method === "UPI" && upiStage === "pending" ? (
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => commitPayment("Cancelled", "Cancelled by operator")}
            >
              Cancel Payment
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => commitPayment("Failed", "Simulated UPI timeout (demo)")}
            >
              Simulate Failed
            </Button>
            <Button
              size="sm"
              icon={CheckCircle2}
              disabled={submitting}
              onClick={() => commitPayment("Successful")}
            >
              Confirm Demo Payment
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              icon={CheckCircle2}
              disabled={submitting || selectedInvoiceObjs.length === 0}
              onClick={() => commitPayment("Successful")}
            >
              {submitting ? "Recording…" : `Confirm ${formatPaiseINR(amountPaise)}`}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            <strong>Simulated demo payment.</strong> Never enter real card numbers, CVV, expiry,
            UPI PINs, OTPs, or banking passwords.
          </span>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[#fecdca] bg-[#fef2f2] px-3 py-2 text-[12.5px] font-medium text-[#b42318]"
          >
            {error}
          </p>
        )}

        {/* Invoice Selection / Previous Outstanding Allocation */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#162123]">
              Open Invoices ({openInvoices.length})
            </span>
            <span className="text-[12px] font-medium text-[#046c4b] tabular-nums">
              Selected Due: {formatPaiseINR(totalSelectedDuePaise)}
            </span>
          </div>
          {openInvoices.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#dce3e1] p-3 text-[12.5px] text-[#647175]">
              No open balances for this patient.
            </p>
          ) : (
            <div className="max-h-[150px] space-y-1.5 overflow-y-auto pr-1">
              {openInvoices.map(({ inv, balanceDuePaise, isOverdue }) => {
                const checked = selectedIds.includes(inv.id);
                const disabled = !allowPreviousOutstanding && primaryInvoice && inv.id !== primaryInvoice.id;
                return (
                  <label
                    key={inv.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-[12.5px] transition-colors ${
                      checked
                        ? "border-[#046c4b] bg-[#edf6f2]/70"
                        : "border-[#e5e9ec] bg-white hover:border-[#b9d4c9]"
                    } ${disabled ? "opacity-50" : ""}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={Boolean(disabled)}
                        onChange={() => toggleInvoice(inv.id)}
                        className="size-4 accent-[#046c4b]"
                      />
                      <div>
                        <span className="font-mono text-[12px] font-semibold text-[#162123]">
                          {inv.invoiceNumber}
                        </span>
                        {primaryInvoice && inv.id !== primaryInvoice.id && (
                          <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Older Due
                          </span>
                        )}
                        {isOverdue && (
                          <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                            Overdue
                          </span>
                        )}
                        <p className="text-[11px] text-[#647175]">
                          {formatBillingDate(inv.date)} · Total {formatPaiseINR(inv.netInvoiceValuePaise)}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums text-[#b42318]">
                      {formatPaiseINR(balanceDuePaise)}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Mode selector: Full / Partial / Split */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#f1f5f4] p-1">
          {(
            [
              { id: "full", label: "Full Payment" },
              { id: "partial", label: "Partial Payment", disabled: !prefs.allowPartialPayments },
              { id: "split", label: "Split Payment", disabled: !prefs.allowSplitPayments },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              disabled={"disabled" in tab && tab.disabled}
              onClick={() => {
                setMode(tab.id);
                setUpiStage("idle");
                setError("");
                if (tab.id === "partial") {
                  setAmountRupees(String(paiseToRupees(totalSelectedDuePaise)));
                } else if (tab.id === "split") {
                  const half = Math.floor(totalSelectedDuePaise / 2);
                  const rem = totalSelectedDuePaise - half;
                  setSplitRows([
                    { id: "sp-1", method: "Cash", amountRupees: String(paiseToRupees(half)), reference: "" },
                    { id: "sp-2", method: "UPI", amountRupees: String(paiseToRupees(rem)), reference: "" },
                  ]);
                }
              }}
              className={`cursor-pointer rounded-lg py-2 text-[12px] font-semibold transition-colors disabled:opacity-40 ${
                mode === tab.id
                  ? "bg-white text-[#046c4b] shadow-sm"
                  : "text-[#526063] hover:text-[#162123]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Partial amount input */}
        {mode === "partial" && (
          <FormField label="Amount Being Collected (₹)" htmlFor="pc-amt" required>
            <Input
              id="pc-amt"
              type="number"
              inputMode="decimal"
              min={0.01}
              step="0.01"
              value={amountRupees}
              onChange={(e) => {
                setAmountRupees(e.target.value);
                setError("");
              }}
            />
          </FormField>
        )}

        {/* Single Payment Method */}
        {mode !== "split" ? (
          <>
            <div className="space-y-1.5">
              <span className="text-[12.5px] font-semibold text-[#162123]">Payment Method</span>
              <div className="grid grid-cols-3 gap-2">
                {enabledMethods.map((m) => {
                  const Icon = METHOD_ICONS[m];
                  const active = method === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMethod(m);
                        setUpiStage("idle");
                        setError("");
                      }}
                      className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-[12px] font-medium transition-colors ${
                        active
                          ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                          : "border-[#dce3e1] bg-white text-[#475458] hover:border-[#b9d4c9]"
                      }`}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      <span className="truncate">{m}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cash tendered & instant change calculation */}
            {method === "Cash" && (
              <div className="space-y-2.5 rounded-xl border border-[#cde3d9] bg-[#f4faf7] p-3.5">
                <FormField label="Cash Tendered (₹)" htmlFor="pc-tendered">
                  <Input
                    id="pc-tendered"
                    type="number"
                    inputMode="decimal"
                    placeholder={String(paiseToRupees(amountPaise))}
                    value={tenderedRupees}
                    onChange={(e) => {
                      setTenderedRupees(e.target.value);
                      setError("");
                    }}
                  />
                </FormField>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTenderedRupees(String(paiseToRupees(amountPaise)))}
                    className="cursor-pointer rounded-md border border-[#046c4b]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#046c4b] hover:bg-[#edf6f2]"
                  >
                    Exact ({formatPaiseINR(amountPaise)})
                  </button>
                  {QUICK_CASH_RUPEES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setTenderedRupees(String(r))}
                      className="cursor-pointer rounded-md border border-[#dce3e1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#f1f5f4]"
                    >
                      ₹{r.toLocaleString("en-IN")}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-[#cde3d9] pt-2 text-[12.5px] tabular-nums">
                  <span className="text-[#1b4a3a]">Change to Return</span>
                  <span className="text-[15px] font-bold text-[#046c4b]">
                    {formatPaiseINR(cashCalc.changeReturnedPaise, true)}
                  </span>
                </div>
                <p className="text-[11px] text-[#4a6b5f]">
                  Only the applied amount ({formatPaiseINR(amountPaise)}) is recorded as clinic collection.
                </p>
              </div>
            )}

            {/* Simulated UPI DEMO screen (NO real UPI URI!) */}
            {method === "UPI" && upiStage === "pending" && (
              <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-center">
                <div className="mx-auto grid size-24 place-items-center rounded-xl border-2 border-dashed border-blue-400 bg-white">
                  <QrCode className="size-12 text-blue-700" aria-hidden="true" />
                </div>
                <p className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                  <Clock className="size-3" aria-hidden="true" />
                  DEMO ONLY · NO REAL UPI REQUEST
                </p>
                <p className="text-[18px] font-bold text-[#0f172a] tabular-nums">
                  {formatPaiseINR(amountPaise, true)}
                </p>
                <p className="text-[11px] text-[#475569]">
                  Status: Pending confirmation — click Confirm, Failed, or Cancel below.
                </p>
              </div>
            )}

            <FormField label="Fictional Reference (Optional)" htmlFor="pc-ref">
              <Input
                id="pc-ref"
                placeholder="e.g. DEMO-UPI-98123 (never enter card # or PIN)"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </FormField>
          </>
        ) : (
          /* Split Payment Rows */
          <div className="space-y-2.5 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-semibold text-[#162123]">Split Components</span>
              <button
                type="button"
                onClick={() =>
                  setSplitRows((prev) => [
                    ...prev,
                    { id: `sp-${prev.length + 1}-${Date.now()}`, method: "Cash", amountRupees: "", reference: "" },
                  ])
                }
                className="inline-flex cursor-pointer items-center gap-1 text-[11.5px] font-semibold text-[#046c4b] hover:underline"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add method
              </button>
            </div>
            {splitRows.map((row) => (
              <div key={row.id} className="grid grid-cols-[125px_1fr_auto] items-center gap-2">
                <select
                  value={row.method}
                  onChange={(e) =>
                    setSplitRows((prev) =>
                      prev.map((x) =>
                        x.id === row.id ? { ...x, method: e.target.value as BillingPaymentMethod } : x,
                      ),
                    )
                  }
                  className="h-9 rounded-lg border border-[#d5dddb] bg-white px-2 text-[12px] text-[#162123]"
                >
                  {enabledMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  inputMode="decimal"
                  placeholder="Amount (₹)"
                  value={row.amountRupees}
                  onChange={(e) =>
                    setSplitRows((prev) =>
                      prev.map((x) => (x.id === row.id ? { ...x, amountRupees: e.target.value } : x)),
                    )
                  }
                />
                <button
                  type="button"
                  disabled={splitRows.length <= 1}
                  onClick={() => setSplitRows((prev) => prev.filter((x) => x.id !== row.id))}
                  aria-label="Remove split method"
                  className="grid size-9 cursor-pointer place-items-center rounded-lg text-[#647175] hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Payment Date" htmlFor="pc-date">
            <Input
              id="pc-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
          </FormField>
          <FormField label="Notes (Optional)" htmlFor="pc-notes">
            <Input
              id="pc-notes"
              placeholder="Internal note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>
        </div>

        {/* Summary */}
        <div className="space-y-1.5 rounded-xl border border-[#e5e9ec] bg-white p-3.5 text-[12.5px] tabular-nums">
          <div className="flex justify-between text-[#526063]">
            <span>Selected Balance Due</span>
            <span>{formatPaiseINR(totalSelectedDuePaise)}</span>
          </div>
          <div className="flex justify-between font-semibold text-[#046c4b]">
            <span>Amount Being Collected</span>
            <span>{formatPaiseINR(amountPaise)}</span>
          </div>
          <div className="flex justify-between border-t border-[#eef1f3] pt-1.5 font-semibold">
            <span>Remaining Balance</span>
            <span className={remainingAfterPaise > 0 ? "text-[#b42318]" : "text-[#046c4b]"}>
              {formatPaiseINR(remainingAfterPaise)}
            </span>
          </div>
        </div>
      </div>
    </SideDrawer>
  );
}
