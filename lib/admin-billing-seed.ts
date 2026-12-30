// Safe Idempotent Phase 08 Migration & Realistic Fictional Demo Data Seeder
// Converts legacy rupee-based `state.invoices` & `state.payments` to integer paise EXACTLY ONCE,
// preserving existing IDs/references, and adds missing Section 58 demonstration scenarios.

import {
  addDaysToISODate,
  calculateInvoiceTotalsPaise,
  DEFAULT_BILLING_PREFERENCES,
  reconcileInvoice,
  rupeesToPaise,
} from "./admin-billing";
import type {
  BillingInvoice,
  BillingInvoiceItem,
  BillingPayment,
  BillingPaymentMethod,
  BillingPreferences,
  BillingRefund,
  BillingService,
  BillingStoreMeta,
  CashMovement,
  DailyClosing,
  InvoiceAdjustment,
  PaymentReceipt,
} from "./admin-billing-types";
import { getKolkataDateISO } from "./admin-queue";
import type { ClinicStoreState, PaymentMethod } from "./admin-types";

export const PHASE8_MIGRATION_VERSION = 1;

function mapLegacyMethod(method: PaymentMethod): BillingPaymentMethod {
  if (method === "Cash") return "Cash";
  if (method === "UPI") return "UPI";
  if (method === "Card") return "Debit Card";
  if (method === "Bank Transfer") return "Bank Transfer";
  return "Other";
}

export function buildDefaultBillingServices(nowIso: string): BillingService[] {
  const base: Array<Omit<BillingService, "createdAt" | "updatedAt">> = [
    {
      id: "SRV-00001",
      name: "New Consultation",
      category: "New Consultation",
      shortCode: "NEW-CON",
      description: "Initial homeopathic consultation and remedy selection.",
      defaultChargePaise: 50000, // ₹500
      taxApplicable: false,
      status: "Active",
      frequentlyUsed: true,
      isDefaultNewConsultation: true,
    },
    {
      id: "SRV-00002",
      name: "Follow-up Consultation",
      category: "Follow-up Consultation",
      shortCode: "FU-CON",
      description: "Routine follow-up review and progress assessment.",
      defaultChargePaise: 30000, // ₹300
      taxApplicable: false,
      status: "Active",
      frequentlyUsed: true,
      isDefaultFollowUp: true,
    },
    {
      id: "SRV-00003",
      name: "Detailed Homeopathy Case Taking",
      category: "Homeopathy Case Taking",
      shortCode: "CASE-TK",
      description: "Extended constitutional case taking session.",
      defaultChargePaise: 80000, // ₹800
      taxApplicable: false,
      status: "Active",
      frequentlyUsed: true,
      isDefaultCaseTaking: true,
    },
    {
      id: "SRV-00004",
      name: "Patient Registration",
      category: "Registration Charges",
      shortCode: "REG",
      description: "One-time new patient file & registration fee.",
      defaultChargePaise: 10000, // ₹100
      taxApplicable: false,
      status: "Active",
      frequentlyUsed: false,
      isDefaultRegistration: true,
    },
    {
      id: "SRV-00005",
      name: "General Consultation",
      category: "General Consultation",
      shortCode: "GEN-CON",
      description: "Standard outpatient review consultation.",
      defaultChargePaise: 40000, // ₹400
      taxApplicable: false,
      status: "Active",
      frequentlyUsed: true,
    },
    {
      id: "SRV-00006",
      name: "Homeopathic Globules Pack (2 Weeks)",
      category: "Medicine Charges",
      shortCode: "MED-2W",
      description: "Dispensed homeopathic medicine supply for 14 days.",
      defaultChargePaise: 25000, // ₹250
      taxApplicable: false,
      status: "Active",
      frequentlyUsed: true,
    },
    {
      id: "SRV-00007",
      name: "Homeopathic Drops / Mother Tincture",
      category: "Medicine Charges",
      shortCode: "MED-MT",
      description: "30ml dilution / mother tincture bottle.",
      defaultChargePaise: 18000, // ₹180
      taxApplicable: false,
      status: "Active",
      frequentlyUsed: true,
    },
    {
      id: "SRV-00008",
      name: "Clinic Dressing",
      category: "Dressing",
      shortCode: "DRESS",
      description: "Minor wound cleaning & sterile dressing.",
      defaultChargePaise: 15000, // ₹150
      taxApplicable: false,
      status: "Active",
    },
    {
      id: "SRV-00009",
      name: "Nebulization / Minor Procedure",
      category: "Procedure Charges",
      shortCode: "PROC",
      description: "In-clinic supportive procedure charge.",
      defaultChargePaise: 20000, // ₹200
      taxApplicable: false,
      status: "Active",
    },
    {
      id: "SRV-00010",
      name: "Blood Glucose / BP Check",
      category: "Investigation Charges",
      shortCode: "INV-CHK",
      description: "Point-of-care screening check.",
      defaultChargePaise: 10000, // ₹100
      taxApplicable: false,
      status: "Active",
    },
    {
      id: "SRV-00011",
      name: "Medical Certificate Fee",
      category: "Medical Certificate",
      shortCode: "CERT",
      description: "Administrative charge for fitness/attendance certificate.",
      defaultChargePaise: 20000, // ₹200
      taxApplicable: false,
      status: "Active",
    },
    {
      id: "SRV-00012",
      name: "Acute Tele-Review Charge",
      category: "Other Services",
      shortCode: "TELE",
      description: "Short phone-based acute symptom review.",
      defaultChargePaise: 25000, // ₹250
      taxApplicable: false,
      status: "Active",
    },
  ];
  return base.map((s) => ({ ...s, createdAt: nowIso, updatedAt: nowIso }));
}

export type Phase8Bundle = {
  billingMeta: BillingStoreMeta;
  billingPreferences: BillingPreferences;
  billingServices: BillingService[];
  billingInvoices: BillingInvoice[];
  billingPayments: BillingPayment[];
  billingReceipts: PaymentReceipt[];
  billingRefunds: BillingRefund[];
  billingAdjustments: InvoiceAdjustment[];
  cashMovements: CashMovement[];
  dailyClosings: DailyClosing[];
};

/**
 * Idempotently migrates legacy rupee invoices/payments → integer paise and seeds missing
 * demonstration scenarios (paid, unpaid, partial, combined, discounted, multi-payment,
 * cash, UPI, split, failed, cancelled, full/partial refund, credit adjustment, overdue,
 * previous outstanding collection, daily cash closing with difference & reopened example).
 */
export function buildPhase8SeedAndMigration(state: ClinicStoreState, includeSamples = true): Phase8Bundle {
  const todayISO = getKolkataDateISO(Date.now());
  const nowIso = new Date().toISOString();
  const existingMeta = state.billingMeta;

  if (existingMeta?.migratedFromLegacyVersion === PHASE8_MIGRATION_VERSION && existingMeta?.seededDemoVersion === PHASE8_MIGRATION_VERSION) {
    return {
      billingMeta: existingMeta,
      billingPreferences: state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES,
      billingServices: state.billingServices ?? buildDefaultBillingServices(nowIso),
      billingInvoices: state.billingInvoices ?? [],
      billingPayments: state.billingPayments ?? [],
      billingReceipts: state.billingReceipts ?? [],
      billingRefunds: state.billingRefunds ?? [],
      billingAdjustments: state.billingAdjustments ?? [],
      cashMovements: state.cashMovements ?? [],
      dailyClosings: state.dailyClosings ?? [],
    };
  }

  const services =
    Array.isArray(state.billingServices) && state.billingServices.length > 0
      ? state.billingServices
      : buildDefaultBillingServices(nowIso);

  const doctorName = state.doctor.name;
  const receptionistName = state.staff?.[0]?.name ?? "Neha Joshi";
  const patientPhoneById = new Map(state.patients.map((p) => [p.id, p.phone]));
  const fallbackPatients = state.patients.slice(0, 10);
  const pickPatient = (idx: number) =>
    fallbackPatients[idx % Math.max(1, fallbackPatients.length)] ?? {
      id: "AC-00001",
      name: "Demo Patient",
      phone: "+91 98••• ••101",
    };

  const invoicesMap = new Map<string, BillingInvoice>();
  const paymentsList: BillingPayment[] = [];
  const receiptsList: PaymentReceipt[] = [];
  const refundsList: BillingRefund[] = [];
  const adjustmentsList: InvoiceAdjustment[] = [];
  const cashMovements: CashMovement[] = [];
  const dailyClosings: DailyClosing[] = [];

  // 1. Migrate legacy rupee-based invoices EXACTLY ONCE (preserving original IDs & numbers)
  const alreadyMigrated = existingMeta?.migratedFromLegacyVersion === PHASE8_MIGRATION_VERSION;
  if (!alreadyMigrated) {
    for (const legacyInv of state.invoices ?? []) {
      const items: BillingInvoiceItem[] = legacyInv.lineItems.map((li, idx) => {
        const unitPaise = rupeesToPaise(li.unitPrice);
        const grossPaise = Math.round(li.quantity * unitPaise);
        const isMed = /med|remed|drop|glob|tonic/i.test(li.description);
        return {
          id: `${legacyInv.id}-L${idx + 1}`,
          sortOrder: idx,
          sourceType: isMed ? "medicine" : "service",
          name: li.description,
          description: li.description,
          category: isMed ? "Medicine Charges" : "New Consultation",
          quantity: li.quantity,
          unitPricePaise: unitPaise,
          grossAmountPaise: grossPaise,
          discountPaise: 0,
          taxableAmountPaise: grossPaise,
          taxRatePercent: 0,
          taxPaise: 0,
          netAmountPaise: grossPaise,
        };
      });

      const discountPaise = rupeesToPaise(legacyInv.discount || 0);
      const calc = calculateInvoiceTotalsPaise({
        items,
        invoiceDiscount:
          discountPaise > 0
            ? {
                id: `disc-${legacyInv.id}`,
                scope: "invoice",
                format: "fixed",
                value: discountPaise,
                reason: "Doctor approved",
              }
            : undefined,
      });

      const inv: BillingInvoice = {
        id: legacyInv.id,
        invoiceNumber: legacyInv.id,
        lifecycleStatus: "Issued",
        paymentStatus: "Unpaid",
        category: items.some((i) => i.category === "Medicine Charges")
          ? items.some((i) => i.category !== "Medicine Charges")
            ? "Combined Bill"
            : "Medicines"
          : "Consultation",
        patientId: legacyInv.patientId,
        patientName: legacyInv.patientName,
        patientPhone: patientPhoneById.get(legacyInv.patientId),
        assignedDoctor: doctorName,
        appointmentId: legacyInv.appointmentId,
        date: legacyInv.date.slice(0, 10),
        time: "11:15",
        dueDate: legacyInv.dueDate ? legacyInv.dueDate.slice(0, 10) : undefined,
        items: calc.items,
        issuedItemSnapshot: calc.items,
        subtotalPaise: calc.subtotalPaise,
        itemDiscountsPaise: calc.itemDiscountsPaise,
        invoiceDiscount: calc.invoiceDiscount,
        invoiceDiscountPaise: calc.invoiceDiscountPaise,
        totalDiscountPaise: calc.totalDiscountPaise,
        taxEnabledSnapshot: false,
        taxPaise: 0,
        roundOffPaise: 0,
        invoiceTotalPaise: calc.invoiceTotalPaise,
        creditAdjustmentsPaise: 0,
        netInvoiceValuePaise: calc.invoiceTotalPaise,
        grossPaidPaise: 0,
        refundedPaise: 0,
        netPaidPaise: 0,
        balanceDuePaise: calc.invoiceTotalPaise,
        creditBalancePaise: 0,
        activity: [
          {
            id: `act-mig-${legacyInv.id}`,
            at: `${legacyInv.date.slice(0, 10)}T11:15:00+05:30`,
            by: receptionistName,
            entityType: "invoice",
            entityId: legacyInv.id,
            action: "Migrated from existing billing record",
            details: `Legacy invoice preserved with original amount.`,
            amountPaise: calc.invoiceTotalPaise,
          },
        ],
        revisions: [],
        createdAt: `${legacyInv.date.slice(0, 10)}T11:15:00+05:30`,
        updatedAt: `${legacyInv.date.slice(0, 10)}T11:15:00+05:30`,
        issuedAt: `${legacyInv.date.slice(0, 10)}T11:15:00+05:30`,
        createdBy: receptionistName,
        isDemoData: true,
      };
      invoicesMap.set(inv.id, inv);
    }

    // Migrate legacy payments (remembering legacy "Refunded" status becomes a Successful payment + linked Refund record)
    for (let i = 0; i < (state.payments ?? []).length; i++) {
      const lp = state.payments[i];
      const amountPaise = rupeesToPaise(lp.amount);
      const method = mapLegacyMethod(lp.method);
      const receiptNo = `RCP-LEG-${String(i + 1).padStart(4, "0")}`;
      const pay: BillingPayment = {
        id: lp.id,
        receiptNumber: receiptNo,
        patientId: lp.patientId,
        patientName: lp.patientName,
        date: lp.date.slice(0, 10),
        time: "11:25",
        amountPaise,
        primaryMethod: method,
        components: [
          {
            id: `${lp.id}-C1`,
            method,
            amountPaise,
            reference: lp.reference,
            status: "Successful",
          },
        ],
        allocations: [
          {
            id: `${lp.id}-A1`,
            paymentId: lp.id,
            invoiceId: lp.invoiceId,
            invoiceNumber: lp.invoiceId,
            amountPaise,
            createdAt: `${lp.date.slice(0, 10)}T11:25:00+05:30`,
          },
        ],
        reference: lp.reference,
        status: "Successful",
        collectedBy: receptionistName,
        createdAt: `${lp.date.slice(0, 10)}T11:25:00+05:30`,
        updatedAt: `${lp.date.slice(0, 10)}T11:25:00+05:30`,
        confirmedAt: `${lp.date.slice(0, 10)}T11:25:00+05:30`,
        isDemoData: true,
      };
      paymentsList.push(pay);

      receiptsList.push({
        id: receiptNo,
        paymentId: pay.id,
        patientId: pay.patientId,
        patientName: pay.patientName,
        date: pay.date,
        time: pay.time,
        amountPaise: pay.amountPaise,
        primaryMethod: pay.primaryMethod,
        components: pay.components,
        allocations: pay.allocations,
        previousOutstandingPaise: amountPaise,
        remainingBalancePaise: 0,
        collectedBy: pay.collectedBy,
        issuedAt: pay.createdAt,
      });

      if (lp.status === "Refunded") {
        refundsList.push({
          id: `REF-LEG-${String(i + 1).padStart(4, "0")}`,
          paymentId: pay.id,
          receiptNumber: receiptNo,
          invoiceId: lp.invoiceId,
          invoiceNumber: lp.invoiceId,
          patientId: lp.patientId,
          patientName: lp.patientName,
          originalPaymentAmountPaise: amountPaise,
          refundAmountPaise: amountPaise,
          refundMethod: method,
          kind: "cancelled_or_reduced_service",
          reason: "Service cancelled",
          approvedBy: doctorName,
          status: "Completed",
          date: lp.date.slice(0, 10),
          time: "14:00",
          createdAt: `${lp.date.slice(0, 10)}T14:00:00+05:30`,
          completedAt: `${lp.date.slice(0, 10)}T14:00:00+05:30`,
          createdBy: doctorName,
        });
      }
    }
  } else {
    for (const inv of state.billingInvoices ?? []) invoicesMap.set(inv.id, inv);
    paymentsList.push(...(state.billingPayments ?? []));
    receiptsList.push(...(state.billingReceipts ?? []));
    refundsList.push(...(state.billingRefunds ?? []));
    adjustmentsList.push(...(state.billingAdjustments ?? []));
    cashMovements.push(...(state.cashMovements ?? []));
    dailyClosings.push(...(state.dailyClosings ?? []));
  }

  if (!includeSamples) {
    return {
      billingMeta: {
        migratedFromLegacyVersion: PHASE8_MIGRATION_VERSION,
        processedIdempotencyKeys: existingMeta?.processedIdempotencyKeys ?? [],
      },
      billingPreferences: state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES,
      billingServices: services,
      billingInvoices: state.billingInvoices ?? Array.from(invoicesMap.values()),
      billingPayments: state.billingPayments ?? paymentsList,
      billingReceipts: state.billingReceipts ?? receiptsList,
      billingRefunds: state.billingRefunds ?? refundsList,
      billingAdjustments: state.billingAdjustments ?? adjustmentsList,
      cashMovements: state.cashMovements ?? [],
      dailyClosings: state.dailyClosings ?? [],
    };
  }

  // 2. Seed rich Section 58 demonstration scenarios (using INV-2026-8xxxx IDs to never collide with legacy)
  const addDemoInvoice = (
    id: string,
    patientIdx: number,
    date: string,
    dueDate: string | undefined,
    category: BillingInvoice["category"],
    rawItems: Array<{
      name: string;
      category: BillingInvoiceItem["category"];
      qty: number;
      unitPaise: number;
      sourceType?: BillingInvoiceItem["sourceType"];
    }>,
    opts?: {
      lifecycle?: BillingInvoice["lifecycleStatus"];
      discountPct?: number;
      discountFixedPaise?: number;
      discountReason?: "Doctor approved" | "Family concession" | "Financial assistance";
      cancelReason?: string;
      roundOff?: boolean;
      time?: string;
      caseNumber?: string;
    },
  ) => {
    if (invoicesMap.has(id)) return;
    const p = pickPatient(patientIdx);
    const items = rawItems.map((ri, idx) => ({
      id: `${id}-L${idx + 1}`,
      sortOrder: idx,
      sourceType: ri.sourceType ?? "service",
      name: ri.name,
      description: ri.name,
      category: ri.category,
      quantity: ri.qty,
      unitPricePaise: ri.unitPaise,
      grossAmountPaise: ri.qty * ri.unitPaise,
      discountPaise: 0,
      taxableAmountPaise: ri.qty * ri.unitPaise,
      taxRatePercent: 0,
      taxPaise: 0,
      netAmountPaise: ri.qty * ri.unitPaise,
    }));

    const calc = calculateInvoiceTotalsPaise({
      items,
      invoiceDiscount: opts?.discountPct
        ? {
            id: `disc-${id}`,
            scope: "invoice",
            format: "percent",
            value: opts.discountPct,
            reason: opts.discountReason ?? "Doctor approved",
            approvedBy: doctorName,
          }
        : opts?.discountFixedPaise
          ? {
              id: `disc-${id}`,
              scope: "invoice",
              format: "fixed",
              value: opts.discountFixedPaise,
              reason: opts.discountReason ?? "Doctor approved",
              approvedBy: doctorName,
            }
          : undefined,
      applyRoundOff: opts?.roundOff,
    });

    const t = opts?.time ?? "10:30";
    const inv: BillingInvoice = {
      id,
      invoiceNumber: opts?.lifecycle === "Draft" ? `DRAFT-${id.slice(-3)}` : id,
      lifecycleStatus: opts?.lifecycle ?? "Issued",
      paymentStatus: "Unpaid",
      category,
      patientId: p.id,
      patientName: p.name,
      patientPhone: p.phone,
      assignedDoctor: doctorName,
      caseNumber: opts?.caseNumber,
      date,
      time: t,
      dueDate,
      items: calc.items,
      issuedItemSnapshot: opts?.lifecycle === "Draft" ? undefined : calc.items,
      subtotalPaise: calc.subtotalPaise,
      itemDiscountsPaise: calc.itemDiscountsPaise,
      invoiceDiscount: calc.invoiceDiscount,
      invoiceDiscountPaise: calc.invoiceDiscountPaise,
      totalDiscountPaise: calc.totalDiscountPaise,
      taxEnabledSnapshot: false,
      taxPaise: 0,
      roundOffPaise: calc.roundOffPaise,
      invoiceTotalPaise: calc.invoiceTotalPaise,
      creditAdjustmentsPaise: 0,
      netInvoiceValuePaise: calc.invoiceTotalPaise,
      grossPaidPaise: 0,
      refundedPaise: 0,
      netPaidPaise: 0,
      balanceDuePaise: calc.invoiceTotalPaise,
      creditBalancePaise: 0,
      cancelReason: opts?.cancelReason,
      cancelledAt: opts?.lifecycle === "Cancelled" ? `${date}T12:00:00+05:30` : undefined,
      activity: [
        {
          id: `act-${id}-1`,
          at: `${date}T${t}:00+05:30`,
          by: receptionistName,
          entityType: "invoice",
          entityId: id,
          action: opts?.lifecycle === "Draft" ? "Draft created" : "Invoice issued",
          details: `${category} bill created (${rawItems.length} item${rawItems.length === 1 ? "" : "s"}).`,
          amountPaise: calc.invoiceTotalPaise,
        },
      ],
      revisions: [],
      createdAt: `${date}T${t}:00+05:30`,
      updatedAt: `${date}T${t}:00+05:30`,
      issuedAt: opts?.lifecycle === "Draft" ? undefined : `${date}T${t}:00+05:30`,
      createdBy: receptionistName,
      isDemoData: true,
    };
    invoicesMap.set(id, inv);
  };

  const addDemoPayment = (opts: {
    id: string;
    receiptNumber: string;
    patientIdx: number;
    date: string;
    time: string;
    components: Array<{ method: BillingPaymentMethod; amountPaise: number; reference: string }>;
    allocations: Array<{ invoiceId: string; amountPaise: number; isPreviousOutstanding?: boolean }>;
    status?: BillingPayment["status"];
    failureReason?: string;
    notes?: string;
  }) => {
    if (paymentsList.some((p) => p.id === opts.id)) return;
    const p = pickPatient(opts.patientIdx);
    const total = opts.components.reduce((s, c) => s + c.amountPaise, 0);
    const status = opts.status ?? "Successful";
    const pay: BillingPayment = {
      id: opts.id,
      receiptNumber: status === "Successful" ? opts.receiptNumber : "",
      collectionGroupId: opts.components.length > 1 ? `GRP-${opts.id}` : undefined,
      patientId: p.id,
      patientName: p.name,
      date: opts.date,
      time: opts.time,
      amountPaise: total,
      primaryMethod: opts.components[0]?.method ?? "Cash",
      components: opts.components.map((c, idx) => ({
        id: `${opts.id}-C${idx + 1}`,
        method: c.method,
        amountPaise: c.amountPaise,
        reference: c.reference,
        status,
      })),
      allocations: opts.allocations.map((a, idx) => ({
        id: `${opts.id}-A${idx + 1}`,
        paymentId: opts.id,
        invoiceId: a.invoiceId,
        invoiceNumber: a.invoiceId,
        amountPaise: a.amountPaise,
        isPreviousOutstanding: a.isPreviousOutstanding,
        createdAt: `${opts.date}T${opts.time}:00+05:30`,
      })),
      reference: opts.components.map((c) => c.reference).join(" / "),
      status,
      failureReason: opts.failureReason,
      notes: opts.notes,
      collectedBy: receptionistName,
      createdAt: `${opts.date}T${opts.time}:00+05:30`,
      updatedAt: `${opts.date}T${opts.time}:00+05:30`,
      confirmedAt: status === "Successful" ? `${opts.date}T${opts.time}:00+05:30` : undefined,
      isDemoData: true,
    };
    paymentsList.push(pay);
    if (status === "Successful") {
      receiptsList.push({
        id: opts.receiptNumber,
        paymentId: pay.id,
        patientId: pay.patientId,
        patientName: pay.patientName,
        date: pay.date,
        time: pay.time,
        amountPaise: pay.amountPaise,
        primaryMethod: pay.primaryMethod,
        components: pay.components,
        allocations: pay.allocations,
        previousOutstandingPaise: total,
        remainingBalancePaise: 0,
        collectedBy: pay.collectedBy,
        issuedAt: pay.createdAt,
      });
    }
  };

  const yesterday = addDaysToISODate(todayISO, -1);
  const twoDaysAgo = addDaysToISODate(todayISO, -2);
  const tenDaysAgo = addDaysToISODate(todayISO, -10);
  const twentyFiveDaysAgo = addDaysToISODate(todayISO, -25);

  // Scenario A: Paid consultation (Today, Cash)
  addDemoInvoice("INV-2026-80001", 0, todayISO, todayISO, "Consultation", [
    { name: "New Consultation", category: "New Consultation", qty: 1, unitPaise: 50000 },
  ], { time: "09:45", caseNumber: "CASE-00001" });
  addDemoPayment({
    id: "PAY-2026-80001",
    receiptNumber: "RCP-2026-80001",
    patientIdx: 0,
    date: todayISO,
    time: "09:50",
    components: [{ method: "Cash", amountPaise: 50000, reference: "CASH-80001" }],
    allocations: [{ invoiceId: "INV-2026-80001", amountPaise: 50000 }],
  });

  // Scenario B: Combined Consultation + Medicine with Split Payment (Today, Cash ₹300 + UPI ₹500)
  addDemoInvoice("INV-2026-80002", 1, todayISO, todayISO, "Combined Bill", [
    { name: "New Consultation", category: "New Consultation", qty: 1, unitPaise: 50000 },
    { name: "Homeopathic Globules Pack (2 Weeks)", category: "Medicine Charges", qty: 1, unitPaise: 30000, sourceType: "medicine" },
  ], { time: "10:15" });
  addDemoPayment({
    id: "PAY-2026-80002",
    receiptNumber: "RCP-2026-80002",
    patientIdx: 1,
    date: todayISO,
    time: "10:20",
    components: [
      { method: "Cash", amountPaise: 30000, reference: "CASH-80002" },
      { method: "UPI", amountPaise: 50000, reference: "DEMO-UPI-80002" },
    ],
    allocations: [{ invoiceId: "INV-2026-80002", amountPaise: 80000 }],
    notes: "Split collection demo (Cash + UPI).",
  });

  // Scenario C: Discounted Invoice (Today, 10% off ₹1,000 = ₹900)
  addDemoInvoice("INV-2026-80003", 2, todayISO, addDaysToISODate(todayISO, 7), "Combined Bill", [
    { name: "Detailed Homeopathy Case Taking", category: "Homeopathy Case Taking", qty: 1, unitPaise: 80000 },
    { name: "Nebulization / Minor Procedure", category: "Procedure Charges", qty: 1, unitPaise: 20000 },
  ], { discountPct: 10, discountReason: "Family concession", time: "10:45" });
  addDemoPayment({
    id: "PAY-2026-80003",
    receiptNumber: "RCP-2026-80003",
    patientIdx: 2,
    date: todayISO,
    time: "10:50",
    components: [{ method: "UPI", amountPaise: 90000, reference: "DEMO-UPI-80003" }],
    allocations: [{ invoiceId: "INV-2026-80003", amountPaise: 90000 }],
  });

  // Scenario D: Partially Paid + Multiple Payments (Today, ₹1,500 invoice, ₹500 + ₹600 paid, ₹400 balance)
  addDemoInvoice("INV-2026-80004", 3, todayISO, addDaysToISODate(todayISO, 7), "Combined Bill", [
    { name: "Detailed Homeopathy Case Taking", category: "Homeopathy Case Taking", qty: 1, unitPaise: 80000 },
    { name: "Homeopathic Globules Pack (2 Weeks)", category: "Medicine Charges", qty: 2, unitPaise: 35000, sourceType: "medicine" },
  ], { time: "11:00" });
  addDemoPayment({
    id: "PAY-2026-80004A",
    receiptNumber: "RCP-2026-80004",
    patientIdx: 3,
    date: todayISO,
    time: "11:05",
    components: [{ method: "Cash", amountPaise: 50000, reference: "CASH-80004A" }],
    allocations: [{ invoiceId: "INV-2026-80004", amountPaise: 50000 }],
  });
  addDemoPayment({
    id: "PAY-2026-80004B",
    receiptNumber: "RCP-2026-80005",
    patientIdx: 3,
    date: todayISO,
    time: "11:40",
    components: [{ method: "Debit Card", amountPaise: 60000, reference: "DEMO-CARD-80004B" }],
    allocations: [{ invoiceId: "INV-2026-80004", amountPaise: 60000 }],
  });

  // Scenario E: Unpaid Invoice with Failed & Cancelled simulated UPI attempt
  addDemoInvoice("INV-2026-80005", 4, todayISO, todayISO, "Consultation", [
    { name: "New Consultation", category: "New Consultation", qty: 1, unitPaise: 50000 },
  ], { time: "12:00" });
  addDemoPayment({
    id: "PAY-2026-80005F",
    receiptNumber: "",
    patientIdx: 4,
    date: todayISO,
    time: "12:05",
    components: [{ method: "UPI", amountPaise: 50000, reference: "DEMO-UPI-FAIL" }],
    allocations: [{ invoiceId: "INV-2026-80005", amountPaise: 50000 }],
    status: "Failed",
    failureReason: "Simulated bank timeout (demo).",
  });
  addDemoPayment({
    id: "PAY-2026-80005C",
    receiptNumber: "",
    patientIdx: 4,
    date: todayISO,
    time: "12:08",
    components: [{ method: "UPI", amountPaise: 50000, reference: "DEMO-UPI-CNCL" }],
    allocations: [{ invoiceId: "INV-2026-80005", amountPaise: 50000 }],
    status: "Cancelled",
    notes: "Cancelled by operator before confirmation.",
  });

  // Scenario F: Historical invoice issued yesterday, paid TODAY (separates invoice date vs payment date!)
  addDemoInvoice("INV-2026-80006", 5, yesterday, yesterday, "Combined Bill", [
    { name: "Follow-up Consultation", category: "Follow-up Consultation", qty: 1, unitPaise: 30000 },
    { name: "Homeopathic Drops / Mother Tincture", category: "Medicine Charges", qty: 2, unitPaise: 20000, sourceType: "medicine" },
  ], { time: "16:30" });
  addDemoPayment({
    id: "PAY-2026-80006",
    receiptNumber: "RCP-2026-80006",
    patientIdx: 5,
    date: todayISO,
    time: "09:15",
    components: [{ method: "UPI", amountPaise: 70000, reference: "DEMO-UPI-OLD" }],
    allocations: [{ invoiceId: "INV-2026-80006", amountPaise: 70000, isPreviousOutstanding: true }],
    notes: "Previous outstanding collected today.",
  });

  // Scenario G: Credit Adjustment + Partial Refund (₹1,000 invoice, ₹1,000 paid, ₹200 adjusted & refunded)
  addDemoInvoice("INV-2026-80007", 6, twoDaysAgo, twoDaysAgo, "Combined Bill", [
    { name: "Detailed Homeopathy Case Taking", category: "Homeopathy Case Taking", qty: 1, unitPaise: 80000 },
    { name: "Medical Certificate Fee", category: "Medical Certificate", qty: 1, unitPaise: 20000 },
  ], { lifecycle: "Adjusted", time: "11:00" });
  addDemoPayment({
    id: "PAY-2026-80007",
    receiptNumber: "RCP-2026-80007",
    patientIdx: 6,
    date: twoDaysAgo,
    time: "11:10",
    components: [{ method: "Cash", amountPaise: 100000, reference: "CASH-80007" }],
    allocations: [{ invoiceId: "INV-2026-80007", amountPaise: 100000 }],
  });
  if (!adjustmentsList.some((a) => a.id === "ADJ-2026-80001")) {
    adjustmentsList.push({
      id: "ADJ-2026-80001",
      invoiceId: "INV-2026-80007",
      invoiceNumber: "INV-2026-80007",
      type: "service_removed",
      originalAmountPaise: 100000,
      adjustmentAmountPaise: 20000,
      reason: "Certificate not required; service removed",
      relatedRefundId: "REF-2026-80001",
      createdAt: `${todayISO}T12:15:00+05:30`,
      createdBy: doctorName,
    });
  }
  if (!refundsList.some((r) => r.id === "REF-2026-80001")) {
    const p6 = pickPatient(6);
    refundsList.push({
      id: "REF-2026-80001",
      paymentId: "PAY-2026-80007",
      receiptNumber: "RCP-2026-80007",
      invoiceId: "INV-2026-80007",
      invoiceNumber: "INV-2026-80007",
      patientId: p6.id,
      patientName: p6.name,
      originalPaymentAmountPaise: 100000,
      refundAmountPaise: 20000,
      refundMethod: "Cash",
      kind: "cancelled_or_reduced_service",
      reason: "Service cancelled",
      relatedAdjustmentId: "ADJ-2026-80001",
      internalNotes: "Linked credit adjustment ADJ-2026-80001.",
      approvedBy: doctorName,
      status: "Completed",
      date: todayISO,
      time: "12:20",
      createdAt: `${todayISO}T12:20:00+05:30`,
      completedAt: `${todayISO}T12:20:00+05:30`,
      createdBy: receptionistName,
    });
  }

  // Scenario H: Full Refund Example
  addDemoInvoice("INV-2026-80008", 7, tenDaysAgo, tenDaysAgo, "Consultation", [
    { name: "New Consultation", category: "New Consultation", qty: 1, unitPaise: 50000 },
  ], { time: "10:00" });
  addDemoPayment({
    id: "PAY-2026-80008",
    receiptNumber: "RCP-2026-80008",
    patientIdx: 7,
    date: tenDaysAgo,
    time: "10:05",
    components: [{ method: "Bank Transfer", amountPaise: 50000, reference: "DEMO-NEFT-80008" }],
    allocations: [{ invoiceId: "INV-2026-80008", amountPaise: 50000 }],
  });
  if (!refundsList.some((r) => r.id === "REF-2026-80002")) {
    const p7 = pickPatient(7);
    refundsList.push({
      id: "REF-2026-80002",
      paymentId: "PAY-2026-80008",
      receiptNumber: "RCP-2026-80008",
      invoiceId: "INV-2026-80008",
      invoiceNumber: "INV-2026-80008",
      patientId: p7.id,
      patientName: p7.name,
      originalPaymentAmountPaise: 50000,
      refundAmountPaise: 50000,
      refundMethod: "Bank Transfer",
      kind: "incorrect_collection_reversal",
      reason: "Duplicate payment",
      approvedBy: doctorName,
      status: "Completed",
      date: tenDaysAgo,
      time: "15:00",
      createdAt: `${tenDaysAgo}T15:00:00+05:30`,
      completedAt: `${tenDaysAgo}T15:00:00+05:30`,
      createdBy: receptionistName,
    });
  }

  // Scenario I: Overdue Invoices across ageing buckets (10d & 25d old)
  addDemoInvoice("INV-2026-80009", 8, tenDaysAgo, addDaysToISODate(tenDaysAgo, 3), "Consultation", [
    { name: "New Consultation", category: "New Consultation", qty: 1, unitPaise: 50000 },
  ], { time: "17:00" }); // 7 days overdue
  addDemoInvoice("INV-2026-80010", 9, twentyFiveDaysAgo, addDaysToISODate(twentyFiveDaysAgo, 5), "Combined Bill", [
    { name: "Detailed Homeopathy Case Taking", category: "Homeopathy Case Taking", qty: 1, unitPaise: 80000 },
    { name: "Homeopathic Globules Pack (2 Weeks)", category: "Medicine Charges", qty: 1, unitPaise: 25000, sourceType: "medicine" },
  ], { time: "18:00" }); // 20 days overdue

  // Scenario J: Cancelled Invoice (unpaid) + Draft Invoice
  addDemoInvoice("INV-2026-80011", 0, twoDaysAgo, undefined, "Procedure", [
    { name: "Clinic Dressing", category: "Dressing", qty: 1, unitPaise: 15000 },
  ], { lifecycle: "Cancelled", cancelReason: "Created in error — patient declined dressing." });
  addDemoInvoice("INV-2026-80012", 1, todayISO, addDaysToISODate(todayISO, 7), "Follow-up", [
    { name: "Follow-up Consultation", category: "Follow-up Consultation", qty: 1, unitPaise: 30000 },
  ], { lifecycle: "Draft" });

  // Reconcile all invoices from authoritative payments/refunds/adjustments
  const billingInvoices = Array.from(invoicesMap.values())
    .map((inv) => reconcileInvoice(inv, paymentsList, refundsList, adjustmentsList, todayISO))
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));

  // Seed demo cash movements for today & yesterday
  if (!cashMovements.some((c) => c.id === "CM-2026-80001")) {
    cashMovements.push(
      {
        id: "CM-2026-80001",
        date: todayISO,
        time: "09:00",
        type: "opening_cash",
        amountPaise: 100000, // ₹1,000 opening float
        description: "Morning cash drawer opening balance (demo)",
        recordedBy: receptionistName,
        createdAt: `${todayISO}T09:00:00+05:30`,
      },
      {
        id: "CM-2026-80002",
        date: todayISO,
        time: "13:15",
        type: "cash_expense",
        amountPaise: 15000, // ₹150 petty cash
        description: "Clinic drinking water & stationery (demo cash expense)",
        recordedBy: receptionistName,
        createdAt: `${todayISO}T13:15:00+05:30`,
      },
    );
  }

  // Seed historical closed day (cash difference) & reopened closing example
  if (!dailyClosings.some((dc) => dc.id === "CLS-2026-80001")) {
    dailyClosings.push({
      id: "CLS-2026-80001",
      date: twoDaysAgo,
      status: "Closed",
      snapshot: {
        openingOutstandingPaise: 155000,
        todaysBilledPaise: 100000,
        todaysInvoiceCount: 1,
        todaysDiscountsPaise: 0,
        todaysGrossCollectionPaise: 100000,
        collectionsFromTodayInvoicesPaise: 100000,
        collectionsFromOlderInvoicesPaise: 0,
        todaysRefundsPaise: 0,
        netCollectionPaise: 100000,
        newOutstandingPaise: 0,
        closingOutstandingPaise: 155000,
        cashCollectedPaise: 100000,
        nonCashCollectedPaise: 0,
        cashRefundsPaise: 0,
        nonCashRefundsPaise: 0,
        openingCashPaise: 100000,
        otherCashInPaise: 0,
        cashExpensesPaise: 0,
        cashWithdrawalsPaise: 0,
        expectedCashPaise: 200000,
        actualCashPaise: 195000, // ₹50 short demo example
        differencePaise: -5000,
        cashStatus: "Cash Short",
        methodTotals: [
          { method: "Cash", count: 1, grossPaise: 100000, refundPaise: 0, netPaise: 100000 },
        ],
        successfulPaymentCount: 1,
      },
      closingRemarks: "Routine closing with ₹50 coin shortage noted.",
      discrepancyReason: "Pending loose change reconciliation (demo).",
      closedAt: `${twoDaysAgo}T20:15:00+05:30`,
      closedBy: receptionistName,
      revisions: [
        {
          id: "crev-1",
          at: `${twoDaysAgo}T20:15:00+05:30`,
          by: receptionistName,
          action: "Closed",
          reason: "End of clinic day closing",
          snapshotNetCollectionPaise: 100000,
          snapshotDifferencePaise: -5000,
        },
      ],
    });
  }

  if (!dailyClosings.some((dc) => dc.id === "CLS-2026-80002")) {
    dailyClosings.push({
      id: "CLS-2026-80002",
      date: yesterday,
      status: "Reopened",
      snapshot: {
        openingOutstandingPaise: 155000,
        todaysBilledPaise: 70000,
        todaysInvoiceCount: 1,
        todaysDiscountsPaise: 0,
        todaysGrossCollectionPaise: 0,
        collectionsFromTodayInvoicesPaise: 0,
        collectionsFromOlderInvoicesPaise: 0,
        todaysRefundsPaise: 0,
        netCollectionPaise: 0,
        newOutstandingPaise: 70000,
        closingOutstandingPaise: 225000,
        cashCollectedPaise: 0,
        nonCashCollectedPaise: 0,
        cashRefundsPaise: 0,
        nonCashRefundsPaise: 0,
        openingCashPaise: 100000,
        otherCashInPaise: 0,
        cashExpensesPaise: 0,
        cashWithdrawalsPaise: 0,
        expectedCashPaise: 100000,
        actualCashPaise: 100000,
        differencePaise: 0,
        cashStatus: "Balanced",
        methodTotals: [],
        successfulPaymentCount: 0,
      },
      closingRemarks: "Reopened to verify pending UPI invoice carry-forward.",
      closedAt: `${yesterday}T20:10:00+05:30`,
      closedBy: receptionistName,
      reopenedAt: `${todayISO}T09:10:00+05:30`,
      reopenedBy: doctorName,
      reopenReason: "Audit check for next-day collection on INV-2026-80006 (demo).",
      revisions: [
        {
          id: "crev-2a",
          at: `${yesterday}T20:10:00+05:30`,
          by: receptionistName,
          action: "Closed",
          reason: "Initial day closing",
          snapshotNetCollectionPaise: 0,
          snapshotDifferencePaise: 0,
        },
        {
          id: "crev-2b",
          at: `${todayISO}T09:10:00+05:30`,
          by: doctorName,
          action: "Reopened",
          reason: "Audit check for next-day collection on INV-2026-80006 (demo).",
          snapshotNetCollectionPaise: 0,
          snapshotDifferencePaise: 0,
        },
      ],
    });
  }

  return {
    billingMeta: {
      migratedFromLegacyVersion: PHASE8_MIGRATION_VERSION,
      seededDemoVersion: PHASE8_MIGRATION_VERSION,
      processedIdempotencyKeys: existingMeta?.processedIdempotencyKeys ?? [],
    },
    billingPreferences: state.billingPreferences ?? DEFAULT_BILLING_PREFERENCES,
    billingServices: services,
    billingInvoices,
    billingPayments: paymentsList.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)),
    billingReceipts: receiptsList,
    billingRefunds: refundsList,
    billingAdjustments: adjustmentsList,
    cashMovements,
    dailyClosings,
  };
}
