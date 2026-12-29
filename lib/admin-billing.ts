// Centralized Integer-Paise Financial Calculation & Formatting Engine
// ALL monetary math uses integer paise internally (₹500.00 = 50000).
// Never use raw floating-point arithmetic for financial totals.

import type {
  AgeingBucketId,
  AgeingBucketSummary,
  BillingDiscountFormat,
  BillingInvoice,
  BillingInvoiceItem,
  BillingPayment,
  BillingPaymentMethod,
  BillingPreferences,
  BillingRefund,
  CashDenominationCount,
  CashDenominationEntry,
  CashMovement,
  DailyClosingSnapshot,
  InvoiceAdjustment,
  InvoiceDiscount,
  InvoicePaymentStatus,
  Paise,
  PatientLedgerEntry,
  TaxConfig,
} from "./admin-billing-types";
import { localDay } from "./admin-reports";
import { getKolkataDateISO } from "./admin-queue";

export const STANDARD_INDIAN_DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

export const BILLING_PAYMENT_METHODS: readonly BillingPaymentMethod[] = [
  "Cash",
  "UPI",
  "Debit Card",
  "Credit Card",
  "Bank Transfer",
  "Other",
] as const;

export const DEFAULT_BILLING_PREFERENCES: BillingPreferences = {
  invoicePrefix: "INV",
  receiptPrefix: "RCP",
  refundPrefix: "REF",
  adjustmentPrefix: "ADJ",
  includeYearInNumber: true,
  defaultDueDays: 7,
  defaultInvoiceCategory: "Consultation",
  defaultPaymentMethod: "UPI",
  enableRoundOffByDefault: false,
  defaultPaperSize: "A4",
  defaultInvoiceTemplate: "a4_detailed",
  defaultReceiptTemplate: "80mm",
  enabledPaymentMethods: ["Cash", "UPI", "Debit Card", "Credit Card", "Bank Transfer", "Other"],
  allowPartialPayments: true,
  allowSplitPayments: true,
  allowPayLater: true,
  discountApprovalThresholdPercent: 20,
  showLogo: true,
  showLetterhead: true,
  headerSpacingPx: 20,
  footerText:
    "Thank you for visiting Aastha Homoeopathic Clinic. This is a demonstration billing document — no real payment transaction was processed.",
  showSignatureSpace: true,
  showAmountInWords: true,
  thermalCompactMode: true,
  tax: {
    enabled: false, // Disabled by default per Section 19
    label: "Tax",
    ratePercent: 0,
    inclusive: false,
    applicableCategories: [],
    displayOnInvoice: false,
    optionalRegistrationText: "",
  },
  defaultOpeningCashPaise: 100000, // ₹1,000.00
};

/** Safe integer paise conversion from rupee number or string (avoids float drift like 19.99*100). */
export function rupeesToPaise(rupees: number | string): Paise {
  if (typeof rupees === "string") {
    const cleaned = rupees.replace(/[^0-9.-]/g, "");
    if (!cleaned || cleaned === "-" || cleaned === ".") return 0;
    const negative = cleaned.startsWith("-");
    const unsigned = negative ? cleaned.slice(1) : cleaned;
    const [wholePart = "0", fracPart = ""] = unsigned.split(".");
    const whole = Number.parseInt(wholePart || "0", 10);
    const paddedFrac = (fracPart + "00").slice(0, 2);
    const frac = Number.parseInt(paddedFrac, 10);
    if (!Number.isFinite(whole) || !Number.isFinite(frac)) return 0;
    // Handle 3rd decimal rounding accurately
    const thirdDigit = fracPart.length >= 3 ? Number.parseInt(fracPart[2], 10) : 0;
    const roundedFrac = thirdDigit >= 5 ? frac + 1 : frac;
    const total = whole * 100 + roundedFrac;
    return negative ? -total : total;
  }
  if (!Number.isFinite(rupees)) return 0;
  return Math.round((rupees + Number.EPSILON) * 100);
}

export function paiseToRupees(paise: Paise): number {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  return safe / 100;
}

const inrWholeFmt = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrTwoDecFmt = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats integer paise in Indian numbering system (`en-IN`).
 * Automatically shows decimals when paise % 100 !== 0 or forceDecimals === true.
 */
export function formatPaiseINR(paise: Paise, forceDecimals = false): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const hasRemainder = Math.abs(safe % 100) !== 0;
  if (forceDecimals || hasRemainder) {
    return inrTwoDecFmt.format(safe / 100);
  }
  return inrWholeFmt.format(safe / 100);
}

export function formatPaisePlain(paise: Paise): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  return (safe / 100).toFixed(2);
}

/** Converts integer paise into Indian English currency words (Crore / Lakh / Thousand / Paise). */
export function amountInWordsINR(paise: Paise): string {
  const safe = Math.abs(Math.round(Number.isFinite(paise) ? paise : 0));
  if (safe === 0) return "Rupees Zero Only";

  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const twoDigits = (n: number): string => {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`;
  };

  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    const parts: string[] = [];
    if (h > 0) parts.push(`${ones[h]} Hundred`);
    if (rem > 0) parts.push(twoDigits(rem));
    return parts.join(" ");
  };

  const rupees = Math.floor(safe / 100);
  const remPaise = safe % 100;

  const chunks: string[] = [];
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const rest = rupees % 1000;

  if (crore > 0) chunks.push(`${twoDigits(crore)} Crore`);
  if (lakh > 0) chunks.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) chunks.push(`${twoDigits(thousand)} Thousand`);
  if (rest > 0) chunks.push(threeDigits(rest));

  const prefix = paise < 0 ? "Minus " : "";
  const rupeeText = chunks.length > 0 ? `Rupees ${chunks.join(" ")}` : "";
  const paiseText = remPaise > 0 ? `${twoDigits(remPaise)} Paise` : "";
  if (rupeeText && paiseText) return `${prefix}${rupeeText} and ${paiseText} Only`;
  if (rupeeText) return `${prefix}${rupeeText} Only`;
  return `${prefix}${paiseText} Only`;
}

/** Formats ISO date `YYYY-MM-DD` as `DD MMM YYYY` in Indian style (per Section 01). */
export function formatBillingDate(isoDate?: string): string {
  if (!isoDate) return "—";
  const part = isoDate.slice(0, 10);
  const [y, m, d] = part.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(d).padStart(2, "0")} ${months[m - 1] ?? ""} ${y}`;
}

export function formatBillingTime12h(time24?: string): string {
  if (!time24) return "—";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${String(displayH).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

export function getKolkataTime24(ms = Date.now()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(ms));
    const h = parts.find((p) => p.type === "hour")?.value ?? "00";
    const m = parts.find((p) => p.type === "minute")?.value ?? "00";
    return `${h === "24" ? "00" : h}:${m}`;
  } catch {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
}

export function addDaysToISODate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate(),
  ).padStart(2, "0")}`;
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.slice(0, 10).split("-").map(Number);
  const [y2, m2, d2] = toISO.slice(0, 10).split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86400000);
}

/** Generate next unique prefixed financial number (e.g. INV-2026-00001). Never reuses existing IDs. */
export function nextBillingNumber(
  prefix: string,
  existingNumbers: readonly string[],
  year = new Date().getFullYear(),
  includeYear = true,
  digits = 5,
): string {
  let maxSeq = 0;
  for (const raw of existingNumbers) {
    if (!raw || raw.startsWith("DRAFT-")) continue;
    const parts = raw.split("-");
    if (parts[0] !== prefix) continue;
    const tail = Number.parseInt(parts[parts.length - 1] ?? "", 10);
    if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
  }
  const seqStr = String(maxSeq + 1).padStart(digits, "0");
  return includeYear ? `${prefix}-${year}-${seqStr}` : `${prefix}-${seqStr}`;
}

/** Pure discount calculation clamped to eligible base amount (never negative, never exceeds base). */
export function computeDiscountPaise(
  basePaise: Paise,
  format: BillingDiscountFormat,
  value: number,
): Paise {
  const safeBase = Math.max(0, Math.round(basePaise));
  if (safeBase === 0 || !Number.isFinite(value) || value <= 0) return 0;
  if (format === "fixed") {
    return Math.min(safeBase, Math.round(value));
  }
  const clampedPct = Math.min(100, Math.max(0, value));
  return Math.min(safeBase, Math.round((safeBase * clampedPct) / 100));
}

/** Compute a single invoice line item in integer paise. */
export function calculateInvoiceItem(
  raw: Omit<
    BillingInvoiceItem,
    "grossAmountPaise" | "discountPaise" | "taxableAmountPaise" | "taxRatePercent" | "taxPaise" | "netAmountPaise"
  >,
  taxConfig?: TaxConfig,
): BillingInvoiceItem {
  const qty = Number.isFinite(raw.quantity) && raw.quantity > 0 ? raw.quantity : 0;
  const unitPaise = raw.complimentary ? 0 : Math.max(0, Math.round(raw.unitPricePaise));
  const grossAmountPaise = Math.round(qty * unitPaise);

  const discountPaise = raw.discount
    ? computeDiscountPaise(grossAmountPaise, raw.discount.format, raw.discount.value)
    : 0;
  const nextDiscount: InvoiceDiscount | undefined = raw.discount
    ? { ...raw.discount, computedPaise: discountPaise }
    : undefined;

  const afterDiscount = Math.max(0, grossAmountPaise - discountPaise);

  const taxApplies = Boolean(
    taxConfig?.enabled &&
      taxConfig.ratePercent > 0 &&
      (taxConfig.applicableCategories.length === 0 ||
        taxConfig.applicableCategories.includes(raw.category)),
  );
  const taxRatePercent = taxApplies ? Math.max(0, taxConfig!.ratePercent) : 0;

  let taxableAmountPaise = afterDiscount;
  let taxPaise = 0;
  if (taxApplies) {
    if (taxConfig!.inclusive) {
      // Extract tax from tax-inclusive price: base = amount * 100 / (100 + rate)
      taxableAmountPaise = Math.round((afterDiscount * 100) / (100 + taxRatePercent));
      taxPaise = afterDiscount - taxableAmountPaise;
    } else {
      taxPaise = Math.round((afterDiscount * taxRatePercent) / 100);
    }
  }

  const netAmountPaise = taxConfig?.inclusive ? afterDiscount : afterDiscount + taxPaise;

  return {
    ...raw,
    quantity: qty,
    unitPricePaise: unitPaise,
    grossAmountPaise,
    discount: nextDiscount,
    discountPaise,
    taxableAmountPaise,
    taxRatePercent,
    taxPaise,
    netAmountPaise,
  };
}

export type CalculatedInvoiceTotals = {
  items: BillingInvoiceItem[];
  subtotalPaise: Paise;
  itemDiscountsPaise: Paise;
  afterItemDiscountsPaise: Paise;
  invoiceDiscount?: InvoiceDiscount;
  invoiceDiscountPaise: Paise;
  totalDiscountPaise: Paise;
  taxPaise: Paise;
  preRoundTotalPaise: Paise;
  roundOffPaise: Paise;
  invoiceTotalPaise: Paise;
};

/**
 * Computes full invoice totals in exact integer paise:
 * 1. Line items: gross = qty * unitPrice
 * 2. Item discounts subtracted per line
 * 3. Invoice-level discount computed AFTER item discounts (per Section 18)
 * 4. Optional tax (only when explicitly enabled)
 * 5. Optional explicit round-off to nearest rupee (stored separately, e.g. +25p for ₹0.25)
 */
export function calculateInvoiceTotalsPaise(input: {
  items: Array<
    Omit<
      BillingInvoiceItem,
      "grossAmountPaise" | "discountPaise" | "taxableAmountPaise" | "taxRatePercent" | "taxPaise" | "netAmountPaise"
    >
  >;
  invoiceDiscount?: Omit<InvoiceDiscount, "computedPaise">;
  taxConfig?: TaxConfig;
  /** Pass true to round to nearest rupee explicitly, or provide an explicit paise override */
  applyRoundOff?: boolean;
  explicitRoundOffPaise?: Paise;
}): CalculatedInvoiceTotals {
  const calculatedItems = input.items.map((item) =>
    calculateInvoiceItem(item, input.taxConfig),
  );

  const subtotalPaise = calculatedItems.reduce((s, i) => s + i.grossAmountPaise, 0);
  const itemDiscountsPaise = calculatedItems.reduce((s, i) => s + i.discountPaise, 0);
  const afterItemDiscountsPaise = Math.max(0, subtotalPaise - itemDiscountsPaise);

  const invoiceDiscountPaise = input.invoiceDiscount
    ? computeDiscountPaise(
        afterItemDiscountsPaise,
        input.invoiceDiscount.format,
        input.invoiceDiscount.value,
      )
    : 0;

  const invoiceDiscount: InvoiceDiscount | undefined = input.invoiceDiscount
    ? { ...input.invoiceDiscount, computedPaise: invoiceDiscountPaise }
    : undefined;

  const totalDiscountPaise = Math.min(subtotalPaise, itemDiscountsPaise + invoiceDiscountPaise);

  // Recompute exclusive/inclusive tax proportionally after invoice-level discount if tax is enabled
  let taxPaise = 0;
  const taxEnabled = Boolean(input.taxConfig?.enabled && input.taxConfig.ratePercent > 0);
  if (taxEnabled) {
    const discountRatio =
      afterItemDiscountsPaise > 0
        ? (afterItemDiscountsPaise - invoiceDiscountPaise) / afterItemDiscountsPaise
        : 0;
    for (const item of calculatedItems) {
      if (item.taxRatePercent <= 0) continue;
      const itemBaseAfterInvDisc = Math.round(
        (item.grossAmountPaise - item.discountPaise) * discountRatio,
      );
      if (input.taxConfig!.inclusive) {
        const netBase = Math.round((itemBaseAfterInvDisc * 100) / (100 + item.taxRatePercent));
        taxPaise += itemBaseAfterInvDisc - netBase;
      } else {
        taxPaise += Math.round((itemBaseAfterInvDisc * item.taxRatePercent) / 100);
      }
    }
  }

  const netBeforeTax = Math.max(0, afterItemDiscountsPaise - invoiceDiscountPaise);
  const preRoundTotalPaise =
    taxEnabled && !input.taxConfig?.inclusive ? netBeforeTax + taxPaise : netBeforeTax;

  let roundOffPaise = 0;
  if (typeof input.explicitRoundOffPaise === "number" && Number.isFinite(input.explicitRoundOffPaise)) {
    roundOffPaise = Math.round(input.explicitRoundOffPaise);
  } else if (input.applyRoundOff) {
    const nearestRupeePaise = Math.round(preRoundTotalPaise / 100) * 100;
    roundOffPaise = nearestRupeePaise - preRoundTotalPaise;
  }

  const invoiceTotalPaise = Math.max(0, preRoundTotalPaise + roundOffPaise);

  return {
    items: calculatedItems,
    subtotalPaise,
    itemDiscountsPaise,
    afterItemDiscountsPaise,
    invoiceDiscount,
    invoiceDiscountPaise,
    totalDiscountPaise,
    taxPaise,
    preRoundTotalPaise,
    roundOffPaise,
    invoiceTotalPaise,
  };
}

/** Calculates cash change without ever recording tendered cash as collection. */
export function calculateCashChangePaise(
  amountToApplyPaise: Paise,
  tenderedCashPaise: Paise,
): {
  valid: boolean;
  appliedPaise: Paise;
  changeReturnedPaise: Paise;
  shortfallPaise: Paise;
} {
  const apply = Math.max(0, Math.round(amountToApplyPaise));
  const tendered = Math.max(0, Math.round(tenderedCashPaise));
  if (tendered >= apply) {
    return {
      valid: true,
      appliedPaise: apply,
      changeReturnedPaise: tendered - apply,
      shortfallPaise: 0,
    };
  }
  return {
    valid: false,
    appliedPaise: tendered,
    changeReturnedPaise: 0,
    shortfallPaise: apply - tendered,
  };
}

/**
 * Computes authoritative derived invoice financial state strictly from linked payments,
 * refunds, and credit adjustments. Never trusts stale denormalized totals.
 */
export function computeInvoiceFinancialState(
  invoice: Pick<BillingInvoice, "id" | "invoiceTotalPaise" | "lifecycleStatus" | "dueDate">,
  payments: readonly BillingPayment[],
  refunds: readonly BillingRefund[],
  adjustments: readonly InvoiceAdjustment[],
  todayISO = getKolkataDateISO(Date.now()),
): {
  creditAdjustmentsPaise: Paise;
  netInvoiceValuePaise: Paise;
  grossPaidPaise: Paise;
  refundedPaise: Paise;
  netPaidPaise: Paise;
  balanceDuePaise: Paise;
  creditBalancePaise: Paise;
  paymentStatus: InvoicePaymentStatus;
  isOverdue: boolean;
  daysOverdue: number;
  isDueToday: boolean;
} {
  const creditAdjustmentsPaise = adjustments
    .filter((a) => a.invoiceId === invoice.id)
    .reduce((sum, a) => sum + Math.max(0, Math.round(a.adjustmentAmountPaise)), 0);

  const netInvoiceValuePaise =
    invoice.lifecycleStatus === "Cancelled" || invoice.lifecycleStatus === "Draft"
      ? 0
      : Math.max(0, Math.round(invoice.invoiceTotalPaise) - creditAdjustmentsPaise);

  const grossPaidPaise = payments
    .filter((p) => p.status === "Successful")
    .reduce((sum, p) => {
      const alloc = p.allocations
        .filter((a) => a.invoiceId === invoice.id)
        .reduce((as, a) => as + Math.max(0, Math.round(a.amountPaise)), 0);
      return sum + alloc;
    }, 0);

  const refundedPaise = refunds
    .filter((r) => r.invoiceId === invoice.id && r.status === "Completed")
    .reduce((sum, r) => sum + Math.max(0, Math.round(r.refundAmountPaise)), 0);

  const netPaidPaise = Math.max(0, grossPaidPaise - refundedPaise);
  const balanceDuePaise =
    invoice.lifecycleStatus === "Cancelled" || invoice.lifecycleStatus === "Draft"
      ? 0
      : Math.max(0, netInvoiceValuePaise - netPaidPaise);
  const creditBalancePaise =
    invoice.lifecycleStatus === "Cancelled" || invoice.lifecycleStatus === "Draft"
      ? Math.max(0, netPaidPaise)
      : Math.max(0, netPaidPaise - netInvoiceValuePaise);

  let paymentStatus: InvoicePaymentStatus = "Unpaid";
  if (grossPaidPaise > 0 && refundedPaise >= grossPaidPaise) {
    paymentStatus = "Refunded";
  } else if (refundedPaise > 0 && netPaidPaise > 0) {
    paymentStatus = balanceDuePaise > 0 ? "Partially Refunded" : "Paid";
  } else if (invoice.lifecycleStatus === "Cancelled" || invoice.lifecycleStatus === "Draft") {
    paymentStatus = "Unpaid";
  } else if (netInvoiceValuePaise === 0) {
    paymentStatus = "Paid";
  } else if (balanceDuePaise === 0 && netPaidPaise >= netInvoiceValuePaise) {
    paymentStatus = "Paid";
  } else if (netPaidPaise > 0 && balanceDuePaise > 0) {
    paymentStatus = "Partially Paid";
  } else {
    paymentStatus = "Unpaid";
  }

  // Overdue ONLY when invoice is active, has an explicit dueDate, balance > 0, and dueDate < today
  const hasDueDate = Boolean(invoice.dueDate && invoice.dueDate.length >= 10);
  const diff = hasDueDate ? diffDaysISO(invoice.dueDate!, todayISO) : 0;
  const activeWithBalance =
    invoice.lifecycleStatus !== "Cancelled" &&
    invoice.lifecycleStatus !== "Draft" &&
    balanceDuePaise > 0;
  const isOverdue = activeWithBalance && hasDueDate && diff > 0;
  const isDueToday = activeWithBalance && hasDueDate && diff === 0;
  const daysOverdue = isOverdue ? diff : 0;

  return {
    creditAdjustmentsPaise,
    netInvoiceValuePaise,
    grossPaidPaise,
    refundedPaise,
    netPaidPaise,
    balanceDuePaise,
    creditBalancePaise,
    paymentStatus,
    isOverdue,
    daysOverdue,
    isDueToday,
  };
}

/** Reconciles an invoice object with live payments, refunds, and adjustments. */
export function reconcileInvoice(
  invoice: BillingInvoice,
  payments: readonly BillingPayment[],
  refunds: readonly BillingRefund[],
  adjustments: readonly InvoiceAdjustment[],
  todayISO?: string,
): BillingInvoice {
  const s = computeInvoiceFinancialState(invoice, payments, refunds, adjustments, todayISO);
  return {
    ...invoice,
    creditAdjustmentsPaise: s.creditAdjustmentsPaise,
    netInvoiceValuePaise: s.netInvoiceValuePaise,
    grossPaidPaise: s.grossPaidPaise,
    refundedPaise: s.refundedPaise,
    netPaidPaise: s.netPaidPaise,
    balanceDuePaise: s.balanceDuePaise,
    creditBalancePaise: s.creditBalancePaise,
    paymentStatus: s.paymentStatus,
  };
}

/** Allocates a lump-sum payment across invoices (oldest dues first) without double-counting. */
export function allocatePaymentAcrossInvoices(
  totalAmountPaise: Paise,
  selectedInvoices: Array<{ id: string; invoiceNumber: string; date: string; balanceDuePaise: Paise }>,
): {
  allocations: Array<{
    invoiceId: string;
    invoiceNumber: string;
    amountPaise: Paise;
  }>;
  unallocatedPaise: Paise;
} {
  let remaining = Math.max(0, Math.round(totalAmountPaise));
  const sorted = [...selectedInvoices].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.invoiceNumber.localeCompare(b.invoiceNumber);
  });
  const allocations: Array<{ invoiceId: string; invoiceNumber: string; amountPaise: Paise }> = [];
  for (const inv of sorted) {
    if (remaining <= 0) break;
    const due = Math.max(0, Math.round(inv.balanceDuePaise));
    if (due === 0) continue;
    const applied = Math.min(remaining, due);
    allocations.push({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      amountPaise: applied,
    });
    remaining -= applied;
  }
  return { allocations, unallocatedPaise: remaining };
}

/** Computes remaining refundable amount on a single payment record. */
export function getRemainingRefundablePaise(
  payment: BillingPayment,
  refunds: readonly BillingRefund[],
): Paise {
  if (payment.status !== "Successful") return 0;
  const alreadyRefunded = refunds
    .filter((r) => r.paymentId === payment.id && r.status !== "Cancelled")
    .reduce((sum, r) => sum + Math.max(0, Math.round(r.refundAmountPaise)), 0);
  return Math.max(0, Math.round(payment.amountPaise) - alreadyRefunded);
}

/** Validates a requested refund against the original successful payment and prior refunds. */
export function validateRefundPaise(
  payment: BillingPayment | undefined,
  requestedPaise: Paise,
  refunds: readonly BillingRefund[],
): { ok: true; remainingAfterPaise: Paise } | { ok: false; error: string } {
  if (!payment) {
    return { ok: false, error: "Refund must reference a valid existing payment." };
  }
  if (payment.status !== "Successful") {
    return {
      ok: false,
      error: `Cannot refund a ${payment.status.toLowerCase()} payment. Only successful payments are refundable.`,
    };
  }
  const amount = Math.round(requestedPaise);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Refund amount must be greater than ₹0." };
  }
  const remaining = getRemainingRefundablePaise(payment, refunds);
  if (amount > remaining) {
    return {
      ok: false,
      error: `Requested refund (${formatPaiseINR(amount)}) exceeds remaining refundable amount (${formatPaiseINR(remaining)}).`,
    };
  }
  return { ok: true, remainingAfterPaise: remaining - amount };
}

/** Computes 8-bucket outstanding ageing analysis per Section 35. */
export function computeAgeingBuckets(
  invoices: readonly BillingInvoice[],
  payments: readonly BillingPayment[],
  refunds: readonly BillingRefund[],
  adjustments: readonly InvoiceAdjustment[],
  todayISO = getKolkataDateISO(Date.now()),
): {
  buckets: AgeingBucketSummary[];
  totalOutstandingPaise: Paise;
  dueTodayPaise: Paise;
  overduePaise: Paise;
  partiallyPaidPaise: Paise;
  patientIdsWithDue: string[];
  invoiceBucketMap: Record<string, AgeingBucketId>;
} {
  const defs: Array<{ id: AgeingBucketId; label: string }> = [
    { id: "not_yet_due", label: "Not Yet Due" },
    { id: "due_today", label: "Due Today" },
    { id: "days_1_7", label: "1–7 Days Overdue" },
    { id: "days_8_15", label: "8–15 Days Overdue" },
    { id: "days_16_30", label: "16–30 Days Overdue" },
    { id: "days_31_60", label: "31–60 Days Overdue" },
    { id: "over_60", label: "More Than 60 Days Overdue" },
    { id: "no_due_date", label: "No Due Date" },
  ];

  const counters = new Map<
    AgeingBucketId,
    { invoiceCount: number; patients: Set<string>; outstandingPaise: Paise }
  >();
  for (const d of defs) {
    counters.set(d.id, { invoiceCount: 0, patients: new Set(), outstandingPaise: 0 });
  }

  let totalOutstandingPaise = 0;
  let dueTodayPaise = 0;
  let overduePaise = 0;
  let partiallyPaidPaise = 0;
  const patientSet = new Set<string>();
  const invoiceBucketMap: Record<string, AgeingBucketId> = {};

  for (const inv of invoices) {
    if (inv.lifecycleStatus === "Draft" || inv.lifecycleStatus === "Cancelled") continue;
    const fin = computeInvoiceFinancialState(inv, payments, refunds, adjustments, todayISO);
    if (fin.balanceDuePaise <= 0) continue;

    totalOutstandingPaise += fin.balanceDuePaise;
    patientSet.add(inv.patientId);
    if (fin.paymentStatus === "Partially Paid" || fin.paymentStatus === "Partially Refunded") {
      partiallyPaidPaise += fin.balanceDuePaise;
    }

    let bucketId: AgeingBucketId = "no_due_date";
    if (!inv.dueDate) {
      bucketId = "no_due_date";
    } else {
      const diff = diffDaysISO(inv.dueDate, todayISO);
      if (diff < 0) bucketId = "not_yet_due";
      else if (diff === 0) {
        bucketId = "due_today";
        dueTodayPaise += fin.balanceDuePaise;
      } else {
        overduePaise += fin.balanceDuePaise;
        if (diff <= 7) bucketId = "days_1_7";
        else if (diff <= 15) bucketId = "days_8_15";
        else if (diff <= 30) bucketId = "days_16_30";
        else if (diff <= 60) bucketId = "days_31_60";
        else bucketId = "over_60";
      }
    }

    invoiceBucketMap[inv.id] = bucketId;
    const c = counters.get(bucketId)!;
    c.invoiceCount += 1;
    c.patients.add(inv.patientId);
    c.outstandingPaise += fin.balanceDuePaise;
  }

  const buckets: AgeingBucketSummary[] = defs.map((d) => {
    const c = counters.get(d.id)!;
    return {
      id: d.id,
      label: d.label,
      invoiceCount: c.invoiceCount,
      patientCount: c.patients.size,
      outstandingPaise: c.outstandingPaise,
    };
  });

  return {
    buckets,
    totalOutstandingPaise,
    dueTodayPaise,
    overduePaise,
    partiallyPaidPaise,
    patientIdsWithDue: Array.from(patientSet),
    invoiceBucketMap,
  };
}

/** Builds strictly patient-scoped chronological Debit/Credit/Running Balance ledger. */
export function buildPatientLedger(
  patientId: string,
  invoices: readonly BillingInvoice[],
  payments: readonly BillingPayment[],
  refunds: readonly BillingRefund[],
  adjustments: readonly InvoiceAdjustment[],
  range?: { startISO?: string; endISO?: string },
): {
  openingBalancePaise: Paise;
  closingBalancePaise: Paise;
  totalInvoicesPaise: Paise;
  totalPaymentsPaise: Paise;
  totalAdjustmentsPaise: Paise;
  totalRefundsPaise: Paise;
  entries: PatientLedgerEntry[];
} {
  type RawEntry = Omit<PatientLedgerEntry, "runningBalancePaise">;
  const raw: RawEntry[] = [];

  const patientInvoices = invoices.filter(
    (inv) => inv.patientId === patientId && inv.lifecycleStatus !== "Draft" && inv.lifecycleStatus !== "Cancelled",
  );
  const patientInvoiceIds = new Set(patientInvoices.map((i) => i.id));

  for (const inv of patientInvoices) {
    raw.push({
      id: `led-inv-${inv.id}`,
      date: inv.date,
      time: inv.time || "10:00",
      sortKey: `${inv.date}T${inv.time || "10:00"}-1-${inv.invoiceNumber}`,
      kind: "invoice",
      reference: inv.invoiceNumber,
      description: `${inv.category} Invoice (${inv.items.length} item${inv.items.length === 1 ? "" : "s"})${
        inv.totalDiscountPaise > 0 ? ` · Disc. ${formatPaiseINR(inv.totalDiscountPaise)}` : ""
      }`,
      debitPaise: inv.invoiceTotalPaise,
      creditPaise: 0,
      linkedId: inv.id,
    });
  }

  for (const adj of adjustments) {
    if (!patientInvoiceIds.has(adj.invoiceId)) continue;
    const d = adj.createdAt.slice(0, 10);
    const t = adj.createdAt.slice(11, 16) || "12:00";
    raw.push({
      id: `led-adj-${adj.id}`,
      date: d,
      time: t,
      sortKey: `${d}T${t}-2-${adj.id}`,
      kind: "adjustment",
      reference: adj.id,
      description: `Credit Adjustment on ${adj.invoiceNumber} — ${adj.reason}`,
      debitPaise: 0,
      creditPaise: adj.adjustmentAmountPaise,
      linkedId: adj.invoiceId,
    });
  }

  for (const pay of payments) {
    if (pay.patientId !== patientId || pay.status !== "Successful") continue;
    raw.push({
      id: `led-pay-${pay.id}`,
      date: pay.date,
      time: pay.time || "12:00",
      sortKey: `${pay.date}T${pay.time || "12:00"}-3-${pay.receiptNumber}`,
      kind: "payment",
      reference: pay.receiptNumber || pay.id,
      description: `Payment (${pay.primaryMethod}) · ${pay.allocations.map((a) => a.invoiceNumber).join(", ")}`,
      debitPaise: 0,
      creditPaise: pay.amountPaise,
      linkedId: pay.id,
    });
  }

  for (const ref of refunds) {
    if (ref.patientId !== patientId || ref.status !== "Completed") continue;
    raw.push({
      id: `led-ref-${ref.id}`,
      date: ref.date,
      time: ref.time || "14:00",
      sortKey: `${ref.date}T${ref.time || "14:00"}-4-${ref.id}`,
      kind: "refund",
      reference: ref.id,
      description: `Refund (${ref.refundMethod}) against ${ref.receiptNumber} — ${ref.reason}`,
      debitPaise: ref.refundAmountPaise,
      creditPaise: 0,
      linkedId: ref.paymentId,
    });
  }

  raw.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let openingBalancePaise = 0;
  let running = 0;
  let totalInvoicesPaise = 0;
  let totalPaymentsPaise = 0;
  let totalAdjustmentsPaise = 0;
  let totalRefundsPaise = 0;
  const entries: PatientLedgerEntry[] = [];

  for (const r of raw) {
    if (range?.startISO && r.date < range.startISO) {
      openingBalancePaise += r.debitPaise - r.creditPaise;
      running = openingBalancePaise;
      continue;
    }
    if (range?.endISO && r.date > range.endISO) continue;

    if (entries.length === 0 && range?.startISO) {
      entries.push({
        id: "led-opening",
        date: range.startISO,
        time: "00:00",
        sortKey: `${range.startISO}T00:00-0`,
        kind: "opening",
        reference: "OPENING",
        description: `Opening Balance before ${formatBillingDate(range.startISO)}`,
        debitPaise: openingBalancePaise > 0 ? openingBalancePaise : 0,
        creditPaise: openingBalancePaise < 0 ? Math.abs(openingBalancePaise) : 0,
        runningBalancePaise: openingBalancePaise,
      });
    }

    running += r.debitPaise - r.creditPaise;
    if (r.kind === "invoice") totalInvoicesPaise += r.debitPaise;
    if (r.kind === "payment") totalPaymentsPaise += r.creditPaise;
    if (r.kind === "adjustment") totalAdjustmentsPaise += r.creditPaise;
    if (r.kind === "refund") totalRefundsPaise += r.debitPaise;

    entries.push({ ...r, runningBalancePaise: running });
  }

  return {
    openingBalancePaise,
    closingBalancePaise: running,
    totalInvoicesPaise,
    totalPaymentsPaise,
    totalAdjustmentsPaise,
    totalRefundsPaise,
    entries,
  };
}

/** Computes exact physical cash drawer reconciliation in integer paise. */
export function computeExpectedCashPaise(input: {
  openingCashPaise: Paise;
  cashPaymentsPaise: Paise;
  otherCashInPaise: Paise;
  cashRefundsPaise: Paise;
  cashExpensesPaise: Paise;
  cashWithdrawalsPaise: Paise;
}): Paise {
  return (
    Math.round(input.openingCashPaise) +
    Math.round(input.cashPaymentsPaise) +
    Math.round(input.otherCashInPaise) -
    Math.round(input.cashRefundsPaise) -
    Math.round(input.cashExpensesPaise) -
    Math.round(input.cashWithdrawalsPaise)
  );
}

export function computeDenominationTotalPaise(
  entries: readonly CashDenominationEntry[],
): { totalNotesAndCoins: number; totalCountedPaise: Paise } {
  let totalNotesAndCoins = 0;
  let totalCountedPaise = 0;
  for (const e of entries) {
    const qty = Math.max(0, Math.floor(Number.isFinite(e.quantity) ? e.quantity : 0));
    const denom = Math.max(0, Math.round(Number.isFinite(e.denominationRupees) ? e.denominationRupees : 0));
    totalNotesAndCoins += qty;
    totalCountedPaise += denom * 100 * qty;
  }
  return { totalNotesAndCoins, totalCountedPaise };
}

export function evaluateCashDifference(
  actualCashPaise: Paise,
  expectedCashPaise: Paise,
): {
  differencePaise: Paise;
  status: CashDenominationCount["status"];
} {
  const diff = Math.round(actualCashPaise) - Math.round(expectedCashPaise);
  if (diff === 0) return { differencePaise: 0, status: "Balanced" };
  return {
    differencePaise: diff,
    status: diff < 0 ? "Cash Short" : "Cash Excess",
  };
}

/**
 * Authoritative Daily Collection & Cash Closing summary.
 * Strictly separates invoice-date activity from payment-date collections and older dues collected today.
 */
export function computeDailyCollectionSummary(input: {
  dateISO: string;
  invoices: readonly BillingInvoice[];
  payments: readonly BillingPayment[];
  refunds: readonly BillingRefund[];
  adjustments: readonly InvoiceAdjustment[];
  cashMovements: readonly CashMovement[];
  openingCashFallbackPaise?: Paise;
  actualCashPaise?: Paise;
}): DailyClosingSnapshot {
  const { dateISO, invoices, payments, refunds, adjustments, cashMovements } = input;

  const activeInvoices = invoices.filter(
    (inv) => inv.lifecycleStatus !== "Draft" && inv.lifecycleStatus !== "Cancelled",
  );
  const invDateById = new Map(activeInvoices.map((i) => [i.id, i.date.slice(0, 10)]));

  // Invoice-date metrics (STRICTLY invoices issued on dateISO)
  const todaysInvoices = activeInvoices.filter((inv) => inv.date.slice(0, 10) === dateISO);
  const todaysBilledPaise = todaysInvoices.reduce((s, i) => s + i.invoiceTotalPaise, 0);
  const todaysDiscountsPaise = todaysInvoices.reduce((s, i) => s + i.totalDiscountPaise, 0);

  // Adjustments created on or before dateISO
  const adjUpToPrev = adjustments.filter((a) => localDay(a.createdAt) < dateISO);
  const adjUpToToday = adjustments.filter((a) => localDay(a.createdAt) <= dateISO);
  const payUpToPrev = payments.filter((p) => p.status === "Successful" && p.date.slice(0, 10) < dateISO);
  const payUpToToday = payments.filter((p) => p.status === "Successful" && p.date.slice(0, 10) <= dateISO);
  const refUpToPrev = refunds.filter((r) => r.status === "Completed" && r.date.slice(0, 10) < dateISO);
  const refUpToToday = refunds.filter((r) => r.status === "Completed" && r.date.slice(0, 10) <= dateISO);

  const openingOutstandingPaise = activeInvoices
    .filter((i) => i.date.slice(0, 10) < dateISO)
    .reduce(
      (s, i) => s + computeInvoiceFinancialState(i, payUpToPrev, refUpToPrev, adjUpToPrev, dateISO).balanceDuePaise,
      0,
    );

  const closingOutstandingPaise = activeInvoices
    .filter((i) => i.date.slice(0, 10) <= dateISO)
    .reduce(
      (s, i) => s + computeInvoiceFinancialState(i, payUpToToday, refUpToToday, adjUpToToday, dateISO).balanceDuePaise,
      0,
    );

  const newOutstandingPaise = todaysInvoices.reduce(
    (s, i) => s + computeInvoiceFinancialState(i, payUpToToday, refUpToToday, adjUpToToday, dateISO).balanceDuePaise,
    0,
  );

  // Payment-date metrics (STRICTLY payments received on dateISO)
  const todaysPayments = payments.filter(
    (p) => p.status === "Successful" && p.date.slice(0, 10) === dateISO,
  );
  const todaysRefunds = refunds.filter(
    (r) => r.status === "Completed" && r.date.slice(0, 10) === dateISO,
  );

  let todaysGrossCollectionPaise = 0;
  let collectionsFromTodayInvoicesPaise = 0;
  let collectionsFromOlderInvoicesPaise = 0;

  const methodMap = new Map<
    BillingPaymentMethod,
    { count: number; grossPaise: Paise; refundPaise: Paise }
  >();
  for (const m of BILLING_PAYMENT_METHODS) {
    methodMap.set(m, { count: 0, grossPaise: 0, refundPaise: 0 });
  }

  for (const p of todaysPayments) {
    todaysGrossCollectionPaise += p.amountPaise;

    // Split payment components attributed to exact method!
    if (p.components.length > 0) {
      const seenMethods = new Set<BillingPaymentMethod>();
      for (const comp of p.components) {
        if (comp.status !== "Successful") continue;
        const entry = methodMap.get(comp.method) ?? methodMap.get("Other")!;
        entry.grossPaise += comp.amountPaise;
        if (!seenMethods.has(comp.method)) {
          entry.count += 1;
          seenMethods.add(comp.method);
        }
      }
    } else {
      const entry = methodMap.get(p.primaryMethod) ?? methodMap.get("Other")!;
      entry.grossPaise += p.amountPaise;
      entry.count += 1;
    }

    // Separate today's invoices vs older dues collected today
    if (p.allocations.length > 0) {
      for (const alloc of p.allocations) {
        const invDate = invDateById.get(alloc.invoiceId);
        if (invDate && invDate < dateISO) {
          collectionsFromOlderInvoicesPaise += alloc.amountPaise;
        } else {
          collectionsFromTodayInvoicesPaise += alloc.amountPaise;
        }
      }
    } else {
      collectionsFromTodayInvoicesPaise += p.amountPaise;
    }
  }

  let todaysRefundsPaise = 0;
  for (const r of todaysRefunds) {
    todaysRefundsPaise += r.refundAmountPaise;
    const entry = methodMap.get(r.refundMethod) ?? methodMap.get("Other")!;
    entry.refundPaise += r.refundAmountPaise;
  }

  const netCollectionPaise = todaysGrossCollectionPaise - todaysRefundsPaise;
  const cashEntry = methodMap.get("Cash")!;
  const cashCollectedPaise = cashEntry.grossPaise;
  const cashRefundsPaise = cashEntry.refundPaise;
  const nonCashCollectedPaise = todaysGrossCollectionPaise - cashCollectedPaise;
  const nonCashRefundsPaise = todaysRefundsPaise - cashRefundsPaise;

  // Cash movements on dateISO
  const dayMovements = cashMovements.filter((cm) => cm.date.slice(0, 10) === dateISO);
  const openingMove = dayMovements.find((cm) => cm.type === "opening_cash");
  const openingCashPaise = openingMove
    ? openingMove.amountPaise
    : Math.round(input.openingCashFallbackPaise ?? 0);

  let otherCashInPaise = 0;
  let cashExpensesPaise = 0;
  let cashWithdrawalsPaise = 0;
  for (const cm of dayMovements) {
    if (cm.type === "other_cash_in") otherCashInPaise += cm.amountPaise;
    else if (cm.type === "cash_expense") cashExpensesPaise += cm.amountPaise;
    else if (cm.type === "cash_withdrawal" || cm.type === "cash_deposit_out") {
      cashWithdrawalsPaise += cm.amountPaise;
    } else if (cm.type === "adjustment") {
      otherCashInPaise += cm.amountPaise;
    }
  }

  const expectedCashPaise = computeExpectedCashPaise({
    openingCashPaise,
    cashPaymentsPaise: cashCollectedPaise,
    otherCashInPaise,
    cashRefundsPaise,
    cashExpensesPaise,
    cashWithdrawalsPaise,
  });

  const actualCashPaise =
    typeof input.actualCashPaise === "number" ? Math.round(input.actualCashPaise) : expectedCashPaise;
  const { differencePaise, status: cashStatus } = evaluateCashDifference(
    actualCashPaise,
    expectedCashPaise,
  );

  const methodTotals = BILLING_PAYMENT_METHODS.map((method) => {
    const e = methodMap.get(method)!;
    return {
      method,
      count: e.count,
      grossPaise: e.grossPaise,
      refundPaise: e.refundPaise,
      netPaise: e.grossPaise - e.refundPaise,
    };
  });

  return {
    openingOutstandingPaise,
    todaysBilledPaise,
    todaysInvoiceCount: todaysInvoices.length,
    todaysDiscountsPaise,
    todaysGrossCollectionPaise,
    collectionsFromTodayInvoicesPaise,
    collectionsFromOlderInvoicesPaise,
    todaysRefundsPaise,
    netCollectionPaise,
    newOutstandingPaise,
    closingOutstandingPaise,
    cashCollectedPaise,
    nonCashCollectedPaise,
    cashRefundsPaise,
    nonCashRefundsPaise,
    openingCashPaise,
    otherCashInPaise,
    cashExpensesPaise,
    cashWithdrawalsPaise,
    expectedCashPaise,
    actualCashPaise,
    differencePaise,
    cashStatus,
    methodTotals,
    successfulPaymentCount: todaysPayments.length,
  };
}

/** CSV utilities — strictly exclude internalNotes and private clinical details. */
function escapeCsvCell(val: string | number): string {
  const s = String(val ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildInvoicesCsv(invoices: readonly BillingInvoice[]): string {
  const headers = [
    "Invoice Number",
    "Date",
    "Patient ID",
    "Patient Name",
    "Category",
    "Lifecycle Status",
    "Payment Status",
    "Subtotal (INR)",
    "Discount (INR)",
    "Tax (INR)",
    "Round-off (INR)",
    "Invoice Total (INR)",
    "Adjustments (INR)",
    "Net Paid (INR)",
    "Balance Due (INR)",
    "Due Date",
  ];
  const rows = invoices.map((inv) => [
    inv.invoiceNumber,
    inv.date,
    inv.patientId,
    inv.patientName,
    inv.category,
    inv.lifecycleStatus,
    inv.paymentStatus,
    formatPaisePlain(inv.subtotalPaise),
    formatPaisePlain(inv.totalDiscountPaise),
    formatPaisePlain(inv.taxPaise),
    formatPaisePlain(inv.roundOffPaise),
    formatPaisePlain(inv.invoiceTotalPaise),
    formatPaisePlain(inv.creditAdjustmentsPaise),
    formatPaisePlain(inv.netPaidPaise),
    formatPaisePlain(inv.balanceDuePaise),
    inv.dueDate ?? "",
  ]);
  return [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))].join("\n");
}

export function buildPaymentsCsv(payments: readonly BillingPayment[]): string {
  const headers = [
    "Receipt Number",
    "Payment ID",
    "Date",
    "Time",
    "Patient ID",
    "Patient Name",
    "Invoices",
    "Primary Method",
    "Reference",
    "Amount (INR)",
    "Status",
    "Collected By",
  ];
  const rows = payments.map((p) => [
    p.receiptNumber,
    p.id,
    p.date,
    p.time,
    p.patientId,
    p.patientName,
    p.allocations.map((a) => a.invoiceNumber).join("; "),
    p.primaryMethod,
    p.reference,
    formatPaisePlain(p.amountPaise),
    p.status,
    p.collectedBy,
  ]);
  return [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))].join("\n");
}

export function buildDailyClosingCsv(dateISO: string, snap: DailyClosingSnapshot): string {
  const lines: Array<[string, string]> = [
    ["Metric", "Value (INR)"],
    ["Clinic Date", dateISO],
    ["Opening Outstanding", formatPaisePlain(snap.openingOutstandingPaise)],
    ["Today's Billed Amount", formatPaisePlain(snap.todaysBilledPaise)],
    ["Today's Invoice Count", String(snap.todaysInvoiceCount)],
    ["Today's Discounts", formatPaisePlain(snap.todaysDiscountsPaise)],
    ["Gross Collection (Payment Date)", formatPaisePlain(snap.todaysGrossCollectionPaise)],
    ["Collections from Today's Invoices", formatPaisePlain(snap.collectionsFromTodayInvoicesPaise)],
    ["Collections from Older Dues", formatPaisePlain(snap.collectionsFromOlderInvoicesPaise)],
    ["Refunds Issued Today", formatPaisePlain(snap.todaysRefundsPaise)],
    ["Net Collection", formatPaisePlain(snap.netCollectionPaise)],
    ["Closing Outstanding", formatPaisePlain(snap.closingOutstandingPaise)],
    ["Opening Cash", formatPaisePlain(snap.openingCashPaise)],
    ["Cash Payments", formatPaisePlain(snap.cashCollectedPaise)],
    ["Other Cash In", formatPaisePlain(snap.otherCashInPaise)],
    ["Cash Refunds", formatPaisePlain(snap.cashRefundsPaise)],
    ["Cash Expenses", formatPaisePlain(snap.cashExpensesPaise)],
    ["Cash Withdrawals / Deposits", formatPaisePlain(snap.cashWithdrawalsPaise)],
    ["Expected Cash", formatPaisePlain(snap.expectedCashPaise)],
    ["Actual Cash Counted", formatPaisePlain(snap.actualCashPaise)],
    ["Cash Difference", formatPaisePlain(snap.differencePaise)],
    ["Cash Status", snap.cashStatus],
  ];
  return lines.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
