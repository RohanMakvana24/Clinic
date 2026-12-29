// Shared Phase 08 Financial Data Models
// All monetary amounts MUST be stored in integer paise (₹500.00 = 50000).

export type Paise = number;

export type BillingPaymentMethod =
  | "Cash"
  | "UPI"
  | "Debit Card"
  | "Credit Card"
  | "Bank Transfer"
  | "Other";

export type BillingServiceCategory =
  | "New Consultation"
  | "Follow-up Consultation"
  | "General Consultation"
  | "Homeopathy Case Taking"
  | "Registration Charges"
  | "Medicine Charges"
  | "Dressing"
  | "Procedure Charges"
  | "Investigation Charges"
  | "Medical Certificate"
  | "Other Services";

export type BillingInvoiceCategory =
  | "Consultation"
  | "Follow-up"
  | "Medicines"
  | "Procedure"
  | "Investigation"
  | "Combined Bill"
  | "Other";

export type InvoiceLifecycleStatus = "Draft" | "Issued" | "Cancelled" | "Adjusted";

export type InvoicePaymentStatus =
  | "Unpaid"
  | "Partially Paid"
  | "Paid"
  | "Partially Refunded"
  | "Refunded";

export type BillingDiscountFormat = "fixed" | "percent";

export type BillingDiscountReason =
  | "Doctor approved"
  | "Family concession"
  | "Promotional discount"
  | "Financial assistance"
  | "Staff concession"
  | "Other";

export type InvoiceDiscount = {
  id: string;
  scope: "item" | "invoice";
  format: BillingDiscountFormat;
  /** Fixed paise when format === "fixed"; basis points (100 = 1%, 1000 = 10%) or percent number (10 = 10%) */
  value: number;
  computedPaise: Paise;
  reason: BillingDiscountReason;
  customReason?: string;
  approvedBy?: string;
  requiresApproval?: boolean;
};

export type TaxConfig = {
  enabled: boolean;
  label: string; // e.g., "Tax" — never invent GSTIN or statutory claims
  ratePercent: number; // e.g., 5 for 5%
  inclusive: boolean;
  applicableCategories: BillingServiceCategory[];
  displayOnInvoice: boolean;
  optionalRegistrationText?: string;
};

export type BillingService = {
  id: string; // SRV-00001
  name: string;
  category: BillingServiceCategory;
  shortCode: string;
  description: string;
  defaultChargePaise: Paise;
  taxApplicable: boolean;
  status: "Active" | "Archived";
  frequentlyUsed?: boolean;
  isDefaultNewConsultation?: boolean;
  isDefaultFollowUp?: boolean;
  isDefaultCaseTaking?: boolean;
  isDefaultRegistration?: boolean;
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
};

export type BillingInvoiceItem = {
  id: string;
  sortOrder: number;
  sourceType: "service" | "medicine" | "custom";
  serviceId?: string;
  prescriptionId?: string;
  prescriptionItemId?: string;
  medicineName?: string;
  formulation?: string;
  potencyOrStrength?: string;
  name: string;
  description: string;
  category: BillingServiceCategory;
  quantity: number;
  unitPricePaise: Paise;
  grossAmountPaise: Paise;
  discount?: InvoiceDiscount;
  discountPaise: Paise;
  taxableAmountPaise: Paise;
  taxRatePercent: number;
  taxPaise: Paise;
  netAmountPaise: Paise;
  complimentary?: boolean;
  complimentaryReason?: string;
  priceOverrideReason?: string;
  internalNote?: string;
};

export type InvoiceAdjustment = {
  id: string; // ADJ-2026-00001
  invoiceId: string;
  invoiceNumber: string;
  type: "credit_adjustment" | "charge_reduction" | "service_removed" | "post_issue_concession" | "medicine_return";
  originalAmountPaise: Paise;
  adjustmentAmountPaise: Paise;
  reason: string;
  internalNote?: string;
  relatedRefundId?: string;
  createdAt: string; // ISO timestamp
  createdBy: string;
};

export type InvoiceRevision = {
  id: string;
  invoiceId: string;
  revisionNumber: number;
  at: string; // ISO timestamp
  by: string;
  reason: string;
  previousTotalPaise: Paise;
  newTotalPaise: Paise;
  summary: string;
};

export type FinancialActivity = {
  id: string;
  at: string; // ISO timestamp
  by: string;
  entityType: "invoice" | "payment" | "refund" | "adjustment" | "closing" | "service" | "cash";
  entityId: string;
  action: string;
  details: string;
  amountPaise?: Paise;
};

export type BillingInvoice = {
  id: string; // INV-2026-00001 or legacy INV-00001
  invoiceNumber: string; // Finalized number (or DRAFT-xxxx while Draft)
  draftId?: string;
  lifecycleStatus: InvoiceLifecycleStatus;
  paymentStatus: InvoicePaymentStatus;
  category: BillingInvoiceCategory;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  assignedDoctor: string;
  appointmentId?: string;
  caseId?: string;
  caseNumber?: string;
  visitId?: string;
  prescriptionId?: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  time: string; // HH:mm (24h)
  dueDate?: string; // YYYY-MM-DD (optional — no overdue without due date)
  items: BillingInvoiceItem[];
  /** Immutable snapshot of items at issue time so master price changes never affect past bills */
  issuedItemSnapshot?: BillingInvoiceItem[];
  subtotalPaise: Paise;
  itemDiscountsPaise: Paise;
  invoiceDiscount?: InvoiceDiscount;
  invoiceDiscountPaise: Paise;
  totalDiscountPaise: Paise;
  taxEnabledSnapshot: boolean;
  taxLabelSnapshot?: string;
  taxPaise: Paise;
  roundOffPaise: Paise; // Explicit rounding adjustment (e.g. +25 paise for ₹0.25)
  invoiceTotalPaise: Paise; // subtotal - totalDiscount + exclusiveTax + roundOff
  creditAdjustmentsPaise: Paise; // Sum of linked InvoiceAdjustment amounts
  netInvoiceValuePaise: Paise; // invoiceTotal - creditAdjustments
  grossPaidPaise: Paise; // Sum of Successful allocations
  refundedPaise: Paise; // Sum of Completed refunds linked to payments allocated here
  netPaidPaise: Paise; // grossPaid - refunded
  balanceDuePaise: Paise; // max(0, netInvoiceValue - netPaid)
  creditBalancePaise: Paise; // max(0, netPaid - netInvoiceValue)
  remarks?: string; // Patient-visible note
  internalNotes?: string; // Private — NEVER printed on invoices/receipts
  cancelReason?: string;
  cancelledAt?: string;
  dueDateHistory?: Array<{
    previousDueDate?: string;
    newDueDate?: string;
    reason: string;
    at: string;
    by: string;
  }>;
  contactAttempts?: Array<{
    id: string;
    at: string;
    by: string;
    method: "Phone" | "In Person" | "SMS (Demo)" | "Other";
    outcome: string;
    note?: string;
  }>;
  activity: FinancialActivity[];
  revisions: InvoiceRevision[];
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  issuedAt?: string; // ISO timestamp
  createdBy: string;
  isDemoData?: boolean;
};

export type PaymentComponentStatus = "Pending" | "Successful" | "Failed" | "Cancelled";

export type PaymentComponent = {
  id: string;
  method: BillingPaymentMethod;
  amountPaise: Paise;
  tenderedPaise?: Paise; // For Cash (e.g., 100000 for ₹1,000)
  changeReturnedPaise?: Paise; // For Cash (e.g., 25000 for ₹250)
  reference?: string; // Masked/fictional transaction reference ONLY
  status: PaymentComponentStatus;
  notes?: string;
};

export type PaymentAllocation = {
  id: string;
  paymentId: string;
  invoiceId: string;
  invoiceNumber: string;
  amountPaise: Paise;
  isPreviousOutstanding?: boolean;
  createdAt: string;
};

export type BillingPayment = {
  id: string; // PAY-2026-00001 or legacy PAY-00001
  receiptNumber: string; // RCP-2026-00001 (only meaningful when Successful)
  collectionGroupId?: string; // Shared reference for split payments
  idempotencyKey?: string; // Prevents duplicate submissions
  patientId: string;
  patientName: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata payment date!)
  time: string; // HH:mm
  amountPaise: Paise; // Total applied payment amount (never tendered cash!)
  tenderedCashPaise?: Paise;
  changeReturnedPaise?: Paise;
  primaryMethod: BillingPaymentMethod;
  components: PaymentComponent[];
  allocations: PaymentAllocation[];
  reference: string; // Fictional/masked reference only
  status: PaymentComponentStatus;
  failureReason?: string;
  notes?: string;
  collectedBy: string;
  createdAt: string; // ISO timestamp
  updatedAt: string;
  confirmedAt?: string;
  isDemoData?: boolean;
};

export type PaymentReceipt = {
  id: string; // RCP-2026-00001
  paymentId: string;
  patientId: string;
  patientName: string;
  date: string;
  time: string;
  amountPaise: Paise;
  primaryMethod: BillingPaymentMethod;
  components: PaymentComponent[];
  allocations: PaymentAllocation[];
  previousOutstandingPaise: Paise;
  remainingBalancePaise: Paise;
  collectedBy: string;
  issuedAt: string;
};

export type RefundReason =
  | "Duplicate payment"
  | "Incorrect collection"
  | "Service cancelled"
  | "Billing correction"
  | "Medicine return"
  | "Other";

export type RefundKind =
  | "excess_payment_return"
  | "incorrect_collection_reversal"
  | "cancelled_or_reduced_service";

export type RefundStatus = "Pending" | "Completed" | "Cancelled";

export type BillingRefund = {
  id: string; // REF-2026-00001
  idempotencyKey?: string;
  paymentId: string;
  receiptNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  originalPaymentAmountPaise: Paise;
  refundAmountPaise: Paise;
  refundMethod: BillingPaymentMethod;
  kind: RefundKind;
  reason: RefundReason;
  customReason?: string;
  relatedAdjustmentId?: string;
  internalNotes?: string;
  approvedBy: string;
  status: RefundStatus;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  time: string; // HH:mm
  createdAt: string;
  completedAt?: string;
  createdBy: string;
};

export type CashMovementType =
  | "opening_cash"
  | "other_cash_in"
  | "cash_expense"
  | "cash_withdrawal"
  | "cash_deposit_out"
  | "adjustment";

export type CashMovement = {
  id: string; // CM-2026-00001
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  type: CashMovementType;
  amountPaise: Paise; // Always positive; sign determined by type
  description: string;
  reason?: string;
  linkedExpenseId?: string; // Prevents double-counting when Phase 11 integrates expenses
  recordedBy: string;
  createdAt: string;
};

export type CashDenominationEntry = {
  denominationRupees: number; // 500, 200, 100, 50, 20, 10, 5, 2, 1, or custom
  quantity: number;
};

export type CashDenominationCount = {
  date: string;
  entries: CashDenominationEntry[];
  totalNotesAndCoins: number;
  totalCountedPaise: Paise;
  expectedCashPaise: Paise;
  differencePaise: Paise; // actual - expected
  status: "Balanced" | "Cash Short" | "Cash Excess";
  discrepancyReason?: string;
  savedAt: string;
  savedBy: string;
};

export type DailyClosingStatus = "Open" | "Closed" | "Reopened";

export type DailyClosingRevision = {
  id: string;
  at: string;
  by: string;
  action: "Closed" | "Reopened" | "Re-closed";
  reason: string;
  snapshotNetCollectionPaise: Paise;
  snapshotDifferencePaise: Paise;
};

export type DailyClosingSnapshot = {
  openingOutstandingPaise: Paise;
  todaysBilledPaise: Paise;
  todaysInvoiceCount: number;
  todaysDiscountsPaise: Paise;
  todaysGrossCollectionPaise: Paise;
  collectionsFromTodayInvoicesPaise: Paise;
  collectionsFromOlderInvoicesPaise: Paise;
  todaysRefundsPaise: Paise;
  netCollectionPaise: Paise;
  newOutstandingPaise: Paise;
  closingOutstandingPaise: Paise;
  cashCollectedPaise: Paise;
  nonCashCollectedPaise: Paise;
  cashRefundsPaise: Paise;
  nonCashRefundsPaise: Paise;
  openingCashPaise: Paise;
  otherCashInPaise: Paise;
  cashExpensesPaise: Paise;
  cashWithdrawalsPaise: Paise;
  expectedCashPaise: Paise;
  actualCashPaise: Paise;
  differencePaise: Paise;
  cashStatus: "Balanced" | "Cash Short" | "Cash Excess";
  methodTotals: Array<{
    method: BillingPaymentMethod;
    count: number;
    grossPaise: Paise;
    refundPaise: Paise;
    netPaise: Paise;
  }>;
  successfulPaymentCount: number;
};

export type DailyClosing = {
  id: string; // CLS-2026-00001
  date: string; // YYYY-MM-DD (unique per clinic day!)
  status: DailyClosingStatus;
  snapshot: DailyClosingSnapshot;
  denominationCount?: CashDenominationCount;
  closingRemarks?: string;
  discrepancyReason?: string;
  closedAt?: string;
  closedBy?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  reopenReason?: string;
  revisions: DailyClosingRevision[];
};

export type PrintPaperSize = "A4" | "A5" | "80mm";
export type InvoicePrintTemplate =
  | "a4_detailed"
  | "a5_compact"
  | "thermal_80mm"
  | "combined_bill"
  | "consultation_only"
  | "preprinted_letterhead";

export type BillingPreferences = {
  invoicePrefix: string; // "INV"
  receiptPrefix: string; // "RCP"
  refundPrefix: string; // "REF"
  adjustmentPrefix: string; // "ADJ"
  includeYearInNumber: boolean; // INV-2026-00001
  defaultDueDays: number; // 7
  defaultInvoiceCategory: BillingInvoiceCategory;
  defaultPaymentMethod: BillingPaymentMethod;
  enableRoundOffByDefault: boolean;
  defaultPaperSize: PrintPaperSize;
  defaultInvoiceTemplate: InvoicePrintTemplate;
  defaultReceiptTemplate: PrintPaperSize;
  enabledPaymentMethods: BillingPaymentMethod[];
  allowPartialPayments: boolean;
  allowSplitPayments: boolean;
  allowPayLater: boolean;
  discountApprovalThresholdPercent: number; // e.g., 20
  showLogo: boolean;
  showLetterhead: boolean;
  headerSpacingPx: number;
  footerText: string;
  showSignatureSpace: boolean;
  showAmountInWords: boolean;
  thermalCompactMode: boolean;
  tax: TaxConfig;
  defaultOpeningCashPaise: Paise;
  updatedAt?: string;
};

export type PatientLedgerEntry = {
  id: string;
  date: string;
  time: string;
  sortKey: string;
  kind: "opening" | "invoice" | "payment" | "adjustment" | "refund";
  reference: string;
  description: string;
  debitPaise: Paise; // Increases what patient owes
  creditPaise: Paise; // Decreases what patient owes
  runningBalancePaise: Paise;
  linkedId?: string;
};

export type AgeingBucketId =
  | "not_yet_due"
  | "due_today"
  | "days_1_7"
  | "days_8_15"
  | "days_16_30"
  | "days_31_60"
  | "over_60"
  | "no_due_date";

export type AgeingBucketSummary = {
  id: AgeingBucketId;
  label: string;
  invoiceCount: number;
  patientCount: number;
  outstandingPaise: Paise;
};

export type BillingDraft = {
  draftId: string;
  existingInvoiceId?: string;
  patientId: string;
  category: BillingInvoiceCategory;
  date: string;
  dueDate: string;
  assignedDoctor: string;
  appointmentId?: string;
  caseId?: string;
  caseNumber?: string;
  visitId?: string;
  prescriptionId?: string;
  items: BillingInvoiceItem[];
  invoiceDiscount?: InvoiceDiscount;
  applyRoundOff: boolean;
  remarks: string;
  internalNotes: string;
  savedAt: string;
};

export type BillingStoreMeta = {
  /** Migration marker — guarantees legacy rupee records are NEVER multiplied by 100 twice */
  migratedFromLegacyVersion?: number;
  seededDemoVersion?: number;
  processedIdempotencyKeys: string[];
};
