"use client";

import { RotateCcw, Save, Settings2, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from "@/components/admin/ui";
import {
  BILLING_PAYMENT_METHODS,
  DEFAULT_BILLING_PREFERENCES,
  paiseToRupees,
  rupeesToPaise,
} from "@/lib/admin-billing";
import type {
  BillingInvoiceCategory,
  BillingPaymentMethod,
  BillingPreferences,
  BillingServiceCategory,
  InvoicePrintTemplate,
  PrintPaperSize,
} from "@/lib/admin-billing-types";
import { clinicActions } from "@/lib/admin-store";

const INVOICE_CATEGORIES: BillingInvoiceCategory[] = [
  "Consultation",
  "Follow-up",
  "Medicines",
  "Procedure",
  "Investigation",
  "Combined Bill",
  "Other",
];

const SERVICE_CATEGORIES: BillingServiceCategory[] = [
  "New Consultation",
  "Follow-up Consultation",
  "General Consultation",
  "Homeopathy Case Taking",
  "Registration Charges",
  "Medicine Charges",
  "Dressing",
  "Procedure Charges",
  "Investigation Charges",
  "Medical Certificate",
  "Other Services",
];

const INVOICE_TEMPLATES: Array<{ value: InvoicePrintTemplate; label: string }> = [
  { value: "a4_detailed", label: "A4 Detailed Clinic Invoice" },
  { value: "a5_compact", label: "A5 Compact Invoice" },
  { value: "thermal_80mm", label: "80mm Thermal Roll" },
  { value: "combined_bill", label: "Combined Consultation + Medicine Bill" },
  { value: "consultation_only", label: "Consultation-Only Invoice" },
  { value: "preprinted_letterhead", label: "Pre-printed Letterhead Layout" },
];

export function BillingSettingsClient() {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const [draft, setDraft] = useState<BillingPreferences | null>(null);
  const [openingCashRupees, setOpeningCashRupees] = useState("1000");
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    if (!state) return;
    const t = window.setTimeout(() => {
      const prefs = state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
      setDraft({
        ...prefs,
        tax: { ...prefs.tax },
        enabledPaymentMethods: [...prefs.enabledPaymentMethods],
      });
      setOpeningCashRupees(String(paiseToRupees(prefs.defaultOpeningCashPaise)));
    }, 0);
    return () => window.clearTimeout(t);
  }, [state?.billingPreferences?.updatedAt, state !== null]);

  if (!state || !draft) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const toggleMethod = (method: BillingPaymentMethod) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.enabledPaymentMethods.includes(method);
      const next = exists
        ? prev.enabledPaymentMethods.filter((m) => m !== method)
        : [...prev.enabledPaymentMethods, method];
      if (next.length === 0) return prev;
      return {
        ...prev,
        enabledPaymentMethods: next,
        defaultPaymentMethod: next.includes(prev.defaultPaymentMethod)
          ? prev.defaultPaymentMethod
          : next[0],
      };
    });
  };

  const toggleTaxCategory = (cat: BillingServiceCategory) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.tax.applicableCategories.includes(cat);
      return {
        ...prev,
        tax: {
          ...prev.tax,
          applicableCategories: exists
            ? prev.tax.applicableCategories.filter((c) => c !== cat)
            : [...prev.tax.applicableCategories, cat],
        },
      };
    });
  };

  const handleSave = () => {
    if (!draft) return;
    const nextPrefs: Partial<BillingPreferences> = {
      ...draft,
      invoicePrefix: (draft.invoicePrefix || "INV").toUpperCase().replace(/[^A-Z0-9]/g, ""),
      receiptPrefix: (draft.receiptPrefix || "RCP").toUpperCase().replace(/[^A-Z0-9]/g, ""),
      refundPrefix: (draft.refundPrefix || "REF").toUpperCase().replace(/[^A-Z0-9]/g, ""),
      adjustmentPrefix: (draft.adjustmentPrefix || "ADJ").toUpperCase().replace(/[^A-Z0-9]/g, ""),
      defaultDueDays: Math.max(0, Math.min(365, Math.round(Number(draft.defaultDueDays) || 0))),
      discountApprovalThresholdPercent: Math.max(
        0,
        Math.min(100, Number(draft.discountApprovalThresholdPercent) || 0),
      ),
      headerSpacingPx: Math.max(0, Math.min(120, Math.round(Number(draft.headerSpacingPx) || 0))),
      defaultOpeningCashPaise: Math.max(0, rupeesToPaise(openingCashRupees)),
      tax: {
        ...draft.tax,
        ratePercent: draft.tax.enabled
          ? Math.max(0, Math.min(50, Number(draft.tax.ratePercent) || 0))
          : 0,
      },
    };
    clinicActions.saveBillingPreferences(nextPrefs);
    notify("Billing preferences saved.", "success");
  };

  const handleReset = () => {
    clinicActions.resetBillingPreferences();
    setDraft({
      ...DEFAULT_BILLING_PREFERENCES,
      tax: { ...DEFAULT_BILLING_PREFERENCES.tax },
      enabledPaymentMethods: [...DEFAULT_BILLING_PREFERENCES.enabledPaymentMethods],
    });
    setOpeningCashRupees(String(paiseToRupees(DEFAULT_BILLING_PREFERENCES.defaultOpeningCashPaise)));
    setResetOpen(false);
    notify("Billing preferences restored to defaults.", "info");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Settings2}
        title="Billing & Print Settings"
        description="Configure numbering prefixes, payment policies, print layout defaults, and optional demonstration tax settings."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="size-4" />
              Reset Defaults
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave}>
              <Save className="size-4" />
              Save Settings
            </Button>
          </>
        }
      />

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-[12.5px] text-amber-900">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
        <p>
          <strong>Demo Configuration Only:</strong> Settings apply locally inside this browser. Do
          not enter real tax registration numbers, GSTINs, or bank credentials.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Document Numbering & Defaults */}
        <section className="rounded-2xl border border-[#dfe5e3] bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#eef1f3] pb-3">
            <Settings2 className="size-4 text-[#046c4b]" />
            <h2 className="text-[14.5px] font-semibold text-[#162123]">
              Numbering &amp; Invoice Defaults
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <FormField label="Invoice Prefix">
              <Input
                value={draft.invoicePrefix}
                onChange={(e) => setDraft({ ...draft, invoicePrefix: e.target.value })}
              />
            </FormField>
            <FormField label="Receipt Prefix">
              <Input
                value={draft.receiptPrefix}
                onChange={(e) => setDraft({ ...draft, receiptPrefix: e.target.value })}
              />
            </FormField>
            <FormField label="Refund Prefix">
              <Input
                value={draft.refundPrefix}
                onChange={(e) => setDraft({ ...draft, refundPrefix: e.target.value })}
              />
            </FormField>
            <FormField label="Adjustment Prefix">
              <Input
                value={draft.adjustmentPrefix}
                onChange={(e) => setDraft({ ...draft, adjustmentPrefix: e.target.value })}
              />
            </FormField>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <FormField label="Default Due Days">
              <Input
                type="number"
                min={0}
                max={365}
                value={String(draft.defaultDueDays)}
                onChange={(e) =>
                  setDraft({ ...draft, defaultDueDays: Number(e.target.value) || 0 })
                }
              />
            </FormField>
            <FormField label="Default Invoice Category">
              <Select
                value={draft.defaultInvoiceCategory}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    defaultInvoiceCategory: e.target.value as BillingInvoiceCategory,
                  })
                }
                options={INVOICE_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </FormField>
            <FormField label="Discount Approval Threshold (%)">
              <Input
                type="number"
                min={0}
                max={100}
                value={String(draft.discountApprovalThresholdPercent)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    discountApprovalThresholdPercent: Number(e.target.value) || 0,
                  })
                }
              />
            </FormField>
            <FormField label="Default Opening Cash (₹)">
              <Input
                type="number"
                min={0}
                step="0.01"
                value={openingCashRupees}
                onChange={(e) => setOpeningCashRupees(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid gap-2.5 pt-1 text-[13px] text-[#334155]">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={draft.includeYearInNumber}
                onChange={(e) => setDraft({ ...draft, includeYearInNumber: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Include year in generated numbers (e.g.{" "}
              <span className="font-mono text-[12px] text-[#046c4b]">
                {draft.invoicePrefix || "INV"}-2026-00001
              </span>
              )
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={draft.enableRoundOffByDefault}
                onChange={(e) => setDraft({ ...draft, enableRoundOffByDefault: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Enable explicit round-off to nearest rupee by default
            </label>
          </div>
        </section>

        {/* Payment Policies */}
        <section className="rounded-2xl border border-[#dfe5e3] bg-white p-5 space-y-4">
          <div className="border-b border-[#eef1f3] pb-3">
            <h2 className="text-[14.5px] font-semibold text-[#162123]">
              Payment Methods &amp; Policies
            </h2>
          </div>

          <FormField label="Default Payment Method">
            <Select
              value={draft.defaultPaymentMethod}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  defaultPaymentMethod: e.target.value as BillingPaymentMethod,
                })
              }
              options={draft.enabledPaymentMethods.map((m) => ({ value: m, label: m }))}
            />
          </FormField>

          <div>
            <p className="mb-2 text-[12px] font-medium text-[#475569]">Enabled Payment Methods</p>
            <div className="flex flex-wrap gap-2">
              {BILLING_PAYMENT_METHODS.map((m) => {
                const active = draft.enabledPaymentMethods.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleMethod(m)}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                      active
                        ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                        : "border-[#dfe5e3] bg-white text-[#64748b] hover:bg-[#f8fafc]"
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2.5 pt-2 text-[13px] text-[#334155]">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={draft.allowPartialPayments}
                onChange={(e) => setDraft({ ...draft, allowPartialPayments: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Allow partial payments on issued invoices
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={draft.allowSplitPayments}
                onChange={(e) => setDraft({ ...draft, allowSplitPayments: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Allow combined split payments (e.g. Cash + UPI)
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={draft.allowPayLater}
                onChange={(e) => setDraft({ ...draft, allowPayLater: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Allow issuing invoices as Pay Later / Unpaid
            </label>
          </div>
        </section>

        {/* Printing Preferences */}
        <section className="rounded-2xl border border-[#dfe5e3] bg-white p-5 space-y-4">
          <div className="border-b border-[#eef1f3] pb-3">
            <h2 className="text-[14.5px] font-semibold text-[#162123]">
              Invoice &amp; Receipt Print Defaults
            </h2>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <FormField label="Default Paper Size">
              <Select
                value={draft.defaultPaperSize}
                onChange={(e) =>
                  setDraft({ ...draft, defaultPaperSize: e.target.value as PrintPaperSize })
                }
                options={[
                  { value: "A4", label: "A4 (210 × 297 mm)" },
                  { value: "A5", label: "A5 (148 × 210 mm)" },
                  { value: "80mm", label: "80mm Thermal Roll" },
                ]}
              />
            </FormField>
            <FormField label="Default Receipt Format">
              <Select
                value={draft.defaultReceiptTemplate}
                onChange={(e) =>
                  setDraft({ ...draft, defaultReceiptTemplate: e.target.value as PrintPaperSize })
                }
                options={[
                  { value: "80mm", label: "80mm Thermal Roll" },
                  { value: "A5", label: "A5 Compact Receipt" },
                  { value: "A4", label: "A4 Full Receipt" },
                ]}
              />
            </FormField>
            <FormField label="Default Invoice Template">
              <Select
                value={draft.defaultInvoiceTemplate}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    defaultInvoiceTemplate: e.target.value as InvoicePrintTemplate,
                  })
                }
                options={INVOICE_TEMPLATES}
              />
            </FormField>
            <FormField label="Pre-printed Header Spacing (px)">
              <Input
                type="number"
                min={0}
                max={120}
                value={String(draft.headerSpacingPx)}
                onChange={(e) =>
                  setDraft({ ...draft, headerSpacingPx: Number(e.target.value) || 0 })
                }
              />
            </FormField>
          </div>

          <FormField label="Invoice Footer Message">
            <Textarea
              rows={2}
              value={draft.footerText}
              onChange={(e) => setDraft({ ...draft, footerText: e.target.value })}
            />
          </FormField>

          <div className="grid gap-2 text-[13px] text-[#334155] sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.showLogo}
                onChange={(e) => setDraft({ ...draft, showLogo: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Show clinic monogram logo
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.showLetterhead}
                onChange={(e) => setDraft({ ...draft, showLetterhead: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Show clinic letterhead
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.showSignatureSpace}
                onChange={(e) => setDraft({ ...draft, showSignatureSpace: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Include signatory space
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={draft.showAmountInWords}
                onChange={(e) => setDraft({ ...draft, showAmountInWords: e.target.checked })}
                className="size-4 accent-[#046c4b]"
              />
              Print amount in words (INR)
            </label>
          </div>
        </section>

        {/* Optional Tax Configuration (Disabled by Default) */}
        <section className="rounded-2xl border border-[#dfe5e3] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#eef1f3] pb-3">
            <h2 className="text-[14.5px] font-semibold text-[#162123]">
              Optional Tax Settings (Disabled by Default)
            </h2>
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={draft.tax.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, tax: { ...draft.tax, enabled: e.target.checked } })
                }
                className="size-4 accent-[#046c4b]"
              />
              Enable Tax
            </label>
          </div>

          <p className="text-[12.5px] leading-relaxed text-[#64748b]">
            Most homoeopathic consultation fees in India are exempt or configured without tax. Keep
            disabled unless demonstrating tax-line calculations. Never fabricate a statutory GSTIN.
          </p>

          <div
            className={`space-y-3.5 transition-opacity ${
              draft.tax.enabled ? "opacity-100" : "pointer-events-none opacity-50"
            }`}
          >
            <div className="grid gap-3.5 sm:grid-cols-2">
              <FormField label="Tax Label">
                <Input
                  value={draft.tax.label}
                  placeholder="Tax"
                  onChange={(e) =>
                    setDraft({ ...draft, tax: { ...draft.tax, label: e.target.value } })
                  }
                />
              </FormField>
              <FormField label="Rate (%)">
                <Input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={String(draft.tax.ratePercent)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      tax: { ...draft.tax, ratePercent: Number(e.target.value) || 0 },
                    })
                  }
                />
              </FormField>
            </div>
            <FormField label="Optional Display Registration Line (Demo Only)">
              <Input
                value={draft.tax.optionalRegistrationText ?? ""}
                placeholder="Leave blank unless needed for demo layout"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tax: { ...draft.tax, optionalRegistrationText: e.target.value },
                  })
                }
              />
            </FormField>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#334155]">
              <input
                type="checkbox"
                checked={draft.tax.inclusive}
                onChange={(e) =>
                  setDraft({ ...draft, tax: { ...draft.tax, inclusive: e.target.checked } })
                }
                className="size-4 accent-[#046c4b]"
              />
              Prices are tax-inclusive
            </label>
            <div>
              <p className="mb-1.5 text-[12px] font-medium text-[#475569]">
                Applicable Categories (leave empty for all)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SERVICE_CATEGORIES.map((cat) => {
                  const selected = draft.tax.applicableCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleTaxCategory(cat)}
                      className={`cursor-pointer rounded border px-2 py-1 text-[11px] font-medium ${
                        selected
                          ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                          : "border-[#dfe5e3] text-[#64748b]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onCancel={() => setResetOpen(false)}
        onConfirm={handleReset}
        title="Reset billing settings to defaults?"
        description="This restores prefixes, paper sizes, payment toggles, and tax settings back to default demo values. Existing invoices and payments will not be affected."
        confirmLabel="Reset Settings"
        tone="primary"
      />
    </div>
  );
}
