"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Eye,
  Pill,
  Plus,
  Printer,
  Save,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  ConfirmDialog,
  FormField,
  Input,
  Modal,
  PageHeader,
  SearchableSelect,
  Select,
  Textarea,
} from "@/components/admin/ui";
import {
  addDaysToISODate,
  calculateInvoiceTotalsPaise,
  computeInvoiceFinancialState,
  DEFAULT_BILLING_PREFERENCES,
  formatBillingDate,
  formatPaiseINR,
  getKolkataTime24,
  paiseToRupees,
  rupeesToPaise,
} from "@/lib/admin-billing";
import {
  getLatestBillingDraft,
  removeBillingDraft,
  saveBillingDraft,
} from "@/lib/admin-billing-drafts";
import type {
  BillingDiscountFormat,
  BillingDiscountReason,
  BillingInvoice,
  BillingInvoiceCategory,
  BillingInvoiceItem,
  BillingServiceCategory,
} from "@/lib/admin-billing-types";
import { getKolkataDateISO } from "@/lib/admin-queue";
import { PrintableInvoiceSheet } from "./FinancialPrintSheets";
import { PaymentCollectionDrawer } from "./PaymentCollectionDrawer";

const INVOICE_CATEGORIES: BillingInvoiceCategory[] = [
  "Consultation",
  "Follow-up",
  "Medicines",
  "Procedure",
  "Investigation",
  "Combined Bill",
  "Other",
];

const DISCOUNT_REASONS: BillingDiscountReason[] = [
  "Doctor approved",
  "Family concession",
  "Promotional discount",
  "Financial assistance",
  "Staff concession",
  "Other",
];

type EditableLine = {
  id: string;
  sourceType: BillingInvoiceItem["sourceType"];
  serviceId?: string;
  prescriptionId?: string;
  prescriptionItemId?: string;
  medicineName?: string;
  formulation?: string;
  potencyOrStrength?: string;
  name: string;
  description: string;
  category: BillingServiceCategory;
  quantity: string;
  unitRupees: string;
  discountFormat: BillingDiscountFormat;
  discountValue: string;
  complimentary: boolean;
  complimentaryReason: string;
};

function makeEmptyLine(idx: number): EditableLine {
  return {
    id: `line-${Date.now()}-${idx}`,
    sourceType: "custom",
    name: "",
    description: "",
    category: "Other Services",
    quantity: "1",
    unitRupees: "0",
    discountFormat: "fixed",
    discountValue: "",
    complimentary: false,
    complimentaryReason: "",
  };
}

export function InvoiceBuilderClient({ existingId }: { existingId?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { ready, state, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const queryPatientId = searchParams.get("patientId") ?? "";
  const queryCaseId = searchParams.get("caseId") ?? "";
  const queryVisitId = searchParams.get("visitId") ?? "";
  const queryApptId = searchParams.get("appointmentId") ?? "";
  const queryRxId = searchParams.get("prescriptionId") ?? "";

  const prefs = state?.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
  const draftKey = existingId ? `edit-${existingId}` : "new";

  const existingInvoice = useMemo(
    () => (existingId ? (state?.billingInvoices ?? []).find((i) => i.id === existingId) : undefined),
    [state, existingId],
  );

  const [todayISO, setTodayISO] = useState("2026-12-29");
  useEffect(() => {
    const id = window.setTimeout(() => setTodayISO(getKolkataDateISO(Date.now())), 0);
    return () => window.clearTimeout(id);
  }, []);

  const [initialized, setInitialized] = useState(false);
  const [patientId, setPatientId] = useState(queryPatientId);
  const [pendingPatientSwitch, setPendingPatientSwitch] = useState<string | null>(null);
  const [category, setCategory] = useState<BillingInvoiceCategory>(prefs.defaultInvoiceCategory);
  const [date, setDate] = useState("2026-12-29");
  const [dueDate, setDueDate] = useState("");
  const [caseId, setCaseId] = useState(queryCaseId);
  const [visitId, setVisitId] = useState(queryVisitId);
  const [appointmentId, setAppointmentId] = useState(queryApptId);
  const [prescriptionId, setPrescriptionId] = useState(queryRxId);
  const [lines, setLines] = useState<EditableLine[]>([]);
  const [invDiscountFormat, setInvDiscountFormat] = useState<BillingDiscountFormat>("percent");
  const [invDiscountValue, setInvDiscountValue] = useState("");
  const [invDiscountReason, setInvDiscountReason] = useState<BillingDiscountReason>("Doctor approved");
  const [invDiscountCustomReason, setInvDiscountCustomReason] = useState("");
  const [applyRoundOff, setApplyRoundOff] = useState(prefs.enableRoundOffByDefault);
  const [remarks, setRemarks] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [showPreview, setShowPreview] = useState(false);
  const [showRxModal, setShowRxModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [issuedForPayment, setIssuedForPayment] = useState<BillingInvoice | null>(null);
  const [recoverableDraft, setRecoverableDraft] = useState<ReturnType<typeof getLatestBillingDraft>>(null);
  const [serviceQuery, setServiceQuery] = useState("");
  const [rxSelection, setRxSelection] = useState<
    Record<string, { selected: boolean; qty: string; unitRupees: string }>
  >({});

  const idempRef = useRef("");

  // Initialize once after hydration
  useEffect(() => {
    if (!ready || !state || initialized) return;
    const t = window.setTimeout(() => {
      if (!idempRef.current) {
        idempRef.current = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      }
      if (existingInvoice) {
        setPatientId(existingInvoice.patientId);
        setCategory(existingInvoice.category);
        setDate(existingInvoice.date);
        setDueDate(existingInvoice.dueDate ?? "");
        setCaseId(existingInvoice.caseId ?? "");
        setVisitId(existingInvoice.visitId ?? "");
        setAppointmentId(existingInvoice.appointmentId ?? "");
        setPrescriptionId(existingInvoice.prescriptionId ?? "");
        setLines(
          existingInvoice.items.map((it) => ({
            id: it.id,
            sourceType: it.sourceType,
            serviceId: it.serviceId,
            prescriptionId: it.prescriptionId,
            prescriptionItemId: it.prescriptionItemId,
            medicineName: it.medicineName,
            formulation: it.formulation,
            potencyOrStrength: it.potencyOrStrength,
            name: it.name,
            description: it.description,
            category: it.category,
            quantity: String(it.quantity),
            unitRupees: String(paiseToRupees(it.unitPricePaise)),
            discountFormat: it.discount?.format ?? "fixed",
            discountValue: it.discount
              ? String(
                  it.discount.format === "fixed"
                    ? paiseToRupees(it.discount.value)
                    : it.discount.value,
                )
              : "",
            complimentary: Boolean(it.complimentary),
            complimentaryReason: it.complimentaryReason ?? "",
          })),
        );
        if (existingInvoice.invoiceDiscount) {
          setInvDiscountFormat(existingInvoice.invoiceDiscount.format);
          setInvDiscountValue(
            String(
              existingInvoice.invoiceDiscount.format === "fixed"
                ? paiseToRupees(existingInvoice.invoiceDiscount.value)
                : existingInvoice.invoiceDiscount.value,
            ),
          );
          setInvDiscountReason(existingInvoice.invoiceDiscount.reason);
          setInvDiscountCustomReason(existingInvoice.invoiceDiscount.customReason ?? "");
        }
        setApplyRoundOff(existingInvoice.roundOffPaise !== 0);
        setRemarks(existingInvoice.remarks ?? "");
        setInternalNotes(existingInvoice.internalNotes ?? "");
      } else {
        const nowDay = getKolkataDateISO(Date.now());
        setDate(nowDay);
        setDueDate(addDaysToISODate(nowDay, prefs.defaultDueDays));
        if (!queryPatientId) {
          const savedDraft = getLatestBillingDraft(draftKey);
          if (savedDraft && savedDraft.items.length > 0) {
            setRecoverableDraft(savedDraft);
          }
        }
      }
      setInitialized(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, [ready, state, initialized, existingInvoice, queryPatientId, draftKey, prefs.defaultDueDays]);

  // Selected patient financial context
  const patient = useMemo(
    () => state?.patients.find((p) => p.id === patientId),
    [state, patientId],
  );

  const patientOpenDues = useMemo(() => {
    if (!patientId || !state) return { totalPaise: 0, count: 0 };
    const pays = state.billingPayments ?? [];
    const refs = state.billingRefunds ?? [];
    const adjs = state.billingAdjustments ?? [];
    let totalPaise = 0;
    let count = 0;
    for (const inv of state.billingInvoices ?? []) {
      if (inv.patientId !== patientId || inv.lifecycleStatus === "Draft" || inv.lifecycleStatus === "Cancelled") {
        continue;
      }
      const fin = computeInvoiceFinancialState(inv, pays, refs, adjs, todayISO);
      if (fin.balanceDuePaise > 0) {
        totalPaise += fin.balanceDuePaise;
        count += 1;
      }
    }
    return { totalPaise, count };
  }, [state, patientId, todayISO]);

  // Duplicate billing warning if same visit/case/appointment already has an issued invoice
  const duplicateVisitInvoice = useMemo(() => {
    if (!state || (!caseId && !visitId && !appointmentId)) return null;
    return (
      (state.billingInvoices ?? []).find(
        (i) =>
          i.id !== existingId &&
          i.lifecycleStatus !== "Draft" &&
          i.lifecycleStatus !== "Cancelled" &&
          ((visitId && i.visitId === visitId) ||
            (appointmentId && i.appointmentId === appointmentId) ||
            (caseId && i.caseId === caseId && i.date === date)),
      ) ?? null
    );
  }, [state, existingId, caseId, visitId, appointmentId, date]);

  // Patient's finalized prescriptions (Phase 7 integration — explicit opt-in supply!)
  const patientRxList = useMemo(() => {
    if (!state || !patientId) return [];
    return (state.digitalPrescriptions ?? []).filter(
      (rx) =>
        rx.patientId === patientId &&
        !rx.archivedAt &&
        (rx.status === "Finalized" || rx.status === "Revised"),
    );
  }, [state, patientId]);

  // Active services for quick picker
  const activeServices = useMemo(() => {
    const list = (state?.billingServices ?? []).filter((s) => s.status === "Active");
    const q = serviceQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.shortCode.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q),
    );
  }, [state, serviceQuery]);

  // Live integer-paise calculation
  const totals = useMemo(() => {
    const rawItems = lines.map((l, idx) => {
      const unitPaise = l.complimentary ? 0 : Math.max(0, rupeesToPaise(l.unitRupees));
      const qty = Math.max(0, Number(l.quantity) || 0);
      const discVal = Number(l.discountValue) || 0;
      return {
        id: l.id,
        sortOrder: idx,
        sourceType: l.sourceType,
        serviceId: l.serviceId,
        prescriptionId: l.prescriptionId,
        prescriptionItemId: l.prescriptionItemId,
        medicineName: l.medicineName,
        formulation: l.formulation,
        potencyOrStrength: l.potencyOrStrength,
        name: l.name,
        description: l.description,
        category: l.category,
        quantity: qty,
        unitPricePaise: unitPaise,
        discount:
          discVal > 0
            ? {
                id: `ldisc-${l.id}`,
                scope: "item" as const,
                format: l.discountFormat,
                value:
                  l.discountFormat === "fixed" ? rupeesToPaise(l.discountValue) : discVal,
                computedPaise: 0,
                reason: "Doctor approved" as const,
              }
            : undefined,
        complimentary: l.complimentary,
        complimentaryReason: l.complimentaryReason,
      };
    });

    const invDiscNum = Number(invDiscountValue) || 0;
    return calculateInvoiceTotalsPaise({
      items: rawItems,
      invoiceDiscount:
        invDiscNum > 0
          ? {
              id: "inv-disc",
              scope: "invoice",
              format: invDiscountFormat,
              value:
                invDiscountFormat === "fixed"
                  ? rupeesToPaise(invDiscountValue)
                  : invDiscNum,
              reason: invDiscountReason,
              customReason: invDiscountCustomReason || undefined,
            }
          : undefined,
      taxConfig: prefs.tax,
      applyRoundOff,
    });
  }, [lines, invDiscountFormat, invDiscountValue, invDiscountReason, invDiscountCustomReason, prefs.tax, applyRoundOff]);

  // Debounced auto-save draft to isolated localStorage
  useEffect(() => {
    if (!initialized || existingInvoice?.lifecycleStatus === "Issued") return;
    if (!patientId && lines.length === 0) return;
    const t = window.setTimeout(() => {
      setSaveState("saving");
      const ok = saveBillingDraft(draftKey, {
        draftId: draftKey,
        existingInvoiceId: existingId,
        patientId,
        category,
        date,
        dueDate,
        assignedDoctor: state?.doctor.name ?? "Dr. Vijay J. Sagar",
        appointmentId: appointmentId || undefined,
        caseId: caseId || undefined,
        visitId: visitId || undefined,
        prescriptionId: prescriptionId || undefined,
        items: totals.items,
        invoiceDiscount: totals.invoiceDiscount,
        applyRoundOff,
        remarks,
        internalNotes,
        savedAt: new Date().toISOString(),
      });
      setSaveState(ok ? "saved" : "error");
    }, 650);
    return () => window.clearTimeout(t);
  }, [initialized, existingInvoice, draftKey, existingId, patientId, category, date, dueDate, appointmentId, caseId, visitId, prescriptionId, totals, applyRoundOff, remarks, internalNotes, state?.doctor.name]);

  // Keyboard shortcuts: Ctrl+S save draft, Ctrl+P preview
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (patientId && lines.length > 0) {
          const res = actions.saveBillingInvoice({
            id: existingId,
            lifecycle: "Draft",
            category,
            patientId,
            appointmentId: appointmentId || undefined,
            caseId: caseId || undefined,
            visitId: visitId || undefined,
            prescriptionId: prescriptionId || undefined,
            date,
            dueDate: dueDate || undefined,
            items: totals.items,
            invoiceDiscount: totals.invoiceDiscount,
            applyRoundOff,
            remarks,
            internalNotes,
          });
          if (res.ok) notify("Draft saved.", "success");
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setShowPreview(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const addServiceToBill = (svcId: string) => {
    const svc = (state?.billingServices ?? []).find((s) => s.id === svcId);
    if (!svc) return;
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${prev.length}`,
        sourceType: "service",
        serviceId: svc.id,
        name: svc.name,
        description: svc.description,
        category: svc.category,
        quantity: "1",
        unitRupees: String(paiseToRupees(svc.defaultChargePaise)),
        discountFormat: "fixed",
        discountValue: "",
        complimentary: false,
        complimentaryReason: "",
      },
    ]);
  };

  const handleSaveCustomToMaster = (line: EditableLine) => {
    if (!line.name.trim()) return;
    actions.saveBillingService({
      name: line.name.trim(),
      category: line.category,
      shortCode: line.name.trim().slice(0, 6).toUpperCase(),
      description: line.description.trim() || "Added from invoice builder.",
      defaultChargePaise: rupeesToPaise(line.unitRupees),
      taxApplicable: false,
      status: "Active",
    });
    notify(`Saved "${line.name}" to Service Master.`, "success");
  };

  const handleAddSelectedMedicines = () => {
    const added: EditableLine[] = [];
    for (const rx of patientRxList) {
      for (const item of rx.items) {
        const key = `${rx.id}::${item.id}`;
        const sel = rxSelection[key];
        if (!sel?.selected) continue;
        // Prevent charging same supplied prescription item twice
        if (lines.some((l) => l.prescriptionItemId === item.id)) continue;
        const unitPaise = rupeesToPaise(sel.unitRupees);
        if (unitPaise <= 0) {
          notify(`Enter an explicit price for ${item.medicineName}.`, "error");
          return;
        }
        added.push({
          id: `med-${Date.now()}-${item.id}`,
          sourceType: "medicine",
          prescriptionId: rx.id,
          prescriptionItemId: item.id,
          medicineName: item.medicineName,
          formulation: item.formulation,
          potencyOrStrength: item.strengthOrPotency,
          name: `${item.medicineName}${item.strengthOrPotency ? ` ${item.strengthOrPotency}` : ""}`,
          description: `Supplied per ${rx.prescriptionNumber} (no inventory auto-deducted)`,
          category: "Medicine Charges",
          quantity: String(Math.max(1, Number(sel.qty) || 1)),
          unitRupees: sel.unitRupees,
          discountFormat: "fixed",
          discountValue: "",
          complimentary: false,
          complimentaryReason: "",
        });
      }
    }
    if (added.length === 0) {
      notify("Select at least one medicine supplied by the clinic.", "info");
      return;
    }
    setLines((prev) => [...prev, ...added]);
    setPrescriptionId(added[0].prescriptionId ?? prescriptionId);
    if (category === "Consultation") setCategory("Combined Bill");
    setShowRxModal(false);
    setRxSelection({});
    notify(`Added ${added.length} medicine charge(s). Stock is not auto-deducted.`, "success");
  };

  const submitInvoice = (lifecycle: "Draft" | "Issued", openPaymentAfter = false) => {
    if (!patientId) {
      notify("Please select a patient first.", "error");
      return;
    }
    if (lifecycle === "Issued") {
      if (lines.length === 0 || lines.some((l) => !l.name.trim() || (Number(l.quantity) || 0) <= 0)) {
        notify("Ensure every charge line has a name and positive quantity.", "error");
        return;
      }
      if (
        invDiscountValue &&
        invDiscountReason === "Other" &&
        !invDiscountCustomReason.trim()
      ) {
        notify("Please enter a custom reason for the invoice discount.", "error");
        return;
      }
    }
    const res = actions.saveBillingInvoice({
      id: existingId,
      idempotencyKey: lifecycle === "Issued" ? idempRef.current : undefined,
      lifecycle,
      category,
      patientId,
      appointmentId: appointmentId || undefined,
      caseId: caseId || undefined,
      visitId: visitId || undefined,
      prescriptionId: prescriptionId || undefined,
      date,
      time: getKolkataTime24(Date.now()),
      dueDate: dueDate || undefined,
      items: totals.items,
      invoiceDiscount: totals.invoiceDiscount,
      applyRoundOff,
      remarks,
      internalNotes,
    });
    if (!res.ok) {
      notify(res.error, "error");
      return;
    }
    removeBillingDraft(draftKey);
    if (openPaymentAfter && lifecycle === "Issued") {
      setIssuedForPayment(res.invoice);
    } else if (lifecycle === "Draft") {
      notify(`Draft saved (${res.invoice.invoiceNumber}).`, "success");
      router.push(`/admin/billing`);
    } else {
      notify(`Invoice ${res.invoice.invoiceNumber} issued.`, "success");
      router.push(`/admin/billing/${res.invoice.id}`);
    }
  };

  const previewInvoiceObj: BillingInvoice = useMemo(
    () => ({
      id: existingId ?? "PREVIEW",
      invoiceNumber: existingInvoice?.invoiceNumber ?? "DRAFT-PREVIEW",
      lifecycleStatus: "Draft",
      paymentStatus: "Unpaid",
      category,
      patientId: patient?.id ?? "AC-00000",
      patientName: patient?.name ?? "Select Patient",
      patientPhone: patient?.phone,
      assignedDoctor: state?.doctor.name ?? "Dr. Vijay J. Sagar",
      date,
      time: "12:00",
      dueDate: dueDate || undefined,
      items: totals.items,
      subtotalPaise: totals.subtotalPaise,
      itemDiscountsPaise: totals.itemDiscountsPaise,
      invoiceDiscount: totals.invoiceDiscount,
      invoiceDiscountPaise: totals.invoiceDiscountPaise,
      totalDiscountPaise: totals.totalDiscountPaise,
      taxEnabledSnapshot: prefs.tax.enabled,
      taxLabelSnapshot: prefs.tax.label,
      taxPaise: totals.taxPaise,
      roundOffPaise: totals.roundOffPaise,
      invoiceTotalPaise: totals.invoiceTotalPaise,
      creditAdjustmentsPaise: 0,
      netInvoiceValuePaise: totals.invoiceTotalPaise,
      grossPaidPaise: 0,
      refundedPaise: 0,
      netPaidPaise: 0,
      balanceDuePaise: totals.invoiceTotalPaise,
      creditBalancePaise: 0,
      remarks,
      activity: [],
      revisions: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: "Clinic Staff",
    }),
    [existingId, existingInvoice, category, patient, state?.doctor.name, date, dueDate, totals, prefs.tax, remarks],
  );

  const discountPctApprox =
    totals.subtotalPaise > 0
      ? Math.round((totals.totalDiscountPaise / totals.subtotalPaise) * 100)
      : 0;

  if (!ready || !state) {
    return <div className="p-8 text-[13px] text-[#647175]">Loading invoice builder…</div>;
  }

  if (existingId && existingInvoice && existingInvoice.lifecycleStatus !== "Draft") {
    return (
      <div className="space-y-4 rounded-[14px] border border-[#e5e9ec] bg-white p-6">
        <p className="text-[15px] font-semibold text-[#162123]">
          Invoice {existingInvoice.invoiceNumber} is finalized ({existingInvoice.lifecycleStatus})
        </p>
        <p className="text-[13px] text-[#526063]">
          Issued invoices cannot be overwritten directly. Open the invoice details page to create a controlled credit adjustment or refund.
        </p>
        <Link href={`/admin/billing/${existingInvoice.id}`}>
          <Button size="sm">View Invoice Details</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Plus}
        title={existingId ? `Edit Draft — ${existingInvoice?.invoiceNumber ?? existingId}` : "Create New Invoice"}
        description="Point-of-sale clinic billing workspace using exact integer-paise arithmetic."
        actions={
          <>
            <span className="hidden text-[11.5px] text-[#647175] sm:inline">
              {saveState === "saving"
                ? "Saving draft…"
                : saveState === "saved"
                  ? "Draft auto-saved"
                  : saveState === "error"
                    ? "Storage unavailable"
                    : ""}
            </span>
            <Link href="/admin/billing">
              <Button variant="outline" size="sm" icon={ArrowLeft}>
                Back
              </Button>
            </Link>
            <Button variant="outline" size="sm" icon={Eye} onClick={() => setShowPreview(true)}>
              Preview
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowClearConfirm(true)}>
              Clear
            </Button>
            <Button variant="outline" size="sm" icon={Save} onClick={() => submitInvoice("Draft")}>
              Save Draft
            </Button>
          </>
        }
      />

      {/* Recoverable draft banner */}
      {recoverableDraft && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-[12.5px] text-blue-900">
          <span>
            Recovered unsaved draft from {formatBillingDate(recoverableDraft.savedAt)} ({recoverableDraft.items.length} item(s)).
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                setPatientId(recoverableDraft.patientId);
                setCategory(recoverableDraft.category);
                setDate(recoverableDraft.date);
                setDueDate(recoverableDraft.dueDate);
                setLines(
                  recoverableDraft.items.map((it) => ({
                    id: it.id,
                    sourceType: it.sourceType,
                    serviceId: it.serviceId,
                    name: it.name,
                    description: it.description,
                    category: it.category,
                    quantity: String(it.quantity),
                    unitRupees: String(paiseToRupees(it.unitPricePaise)),
                    discountFormat: it.discount?.format ?? "fixed",
                    discountValue: "",
                    complimentary: Boolean(it.complimentary),
                    complimentaryReason: it.complimentaryReason ?? "",
                  })),
                );
                setRecoverableDraft(null);
              }}
            >
              Resume Draft
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                removeBillingDraft(draftKey);
                setRecoverableDraft(null);
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      {/* Duplicate visit warning */}
      {duplicateVisitInvoice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-900">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              An invoice (<strong>{duplicateVisitInvoice.invoiceNumber}</strong>) already exists for this visit/date. Review before creating another bill.
            </span>
          </div>
          <Link href={`/admin/billing/${duplicateVisitInvoice.id}`}>
            <Button variant="outline" size="sm">
              Open Existing Invoice
            </Button>
          </Link>
        </div>
      )}

      {/* 65/35 Responsive Split Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_370px]">
        {/* Left 65%: Patient, Services, Item Table */}
        <div className="space-y-5">
          {/* Patient & Meta Card */}
          <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr]">
              <div className="space-y-1.5">
                <label className="text-[12.5px] font-semibold text-[#162123]">
                  Patient <span className="text-[#b42318]">*</span>
                </label>
                <SearchableSelect
                  id="inv-patient"
                  value={patientId}
                  onChange={(val) => {
                    if (patientId && val !== patientId && lines.length > 0) {
                      setPendingPatientSwitch(val);
                    } else {
                      setPatientId(val);
                    }
                  }}
                  options={state.patients.map((p) => ({
                    value: p.id,
                    label: p.name,
                    description: `${p.id} · ${p.phone}`,
                  }))}
                  placeholder="Search name, ID, or phone…"
                />
              </div>
              <FormField label="Invoice Category" htmlFor="inv-cat">
                <Select
                  id="inv-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BillingInvoiceCategory)}
                  options={INVOICE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </FormField>
              <FormField label="Invoice Date" htmlFor="inv-date">
                <Input id="inv-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </FormField>
            </div>

            {patient && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cde3d9] bg-[#f4faf7] px-4 py-2.5 text-[12.5px]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-semibold text-[#162123]">{patient.name}</span>
                  <span className="font-mono text-[#046c4b]">{patient.id}</span>
                  <span className="text-[#526063]">
                    {patient.age} yrs · {patient.gender}
                  </span>
                  <span className="text-[#526063]">{patient.phone}</span>
                </div>
                <div className="flex items-center gap-3">
                  {patientOpenDues.totalPaise > 0 ? (
                    <span className="rounded-md bg-red-100 px-2 py-0.5 text-[11.5px] font-semibold text-red-700 tabular-nums">
                      Previous Due: {formatPaiseINR(patientOpenDues.totalPaise)} ({patientOpenDues.count})
                    </span>
                  ) : (
                    <span className="text-[11.5px] font-medium text-[#046c4b]">No previous dues</span>
                  )}
                  <Link href={`/admin/patients/${patient.id}?tab=billing`} className="text-[11.5px] font-semibold text-[#046c4b] hover:underline">
                    View Profile
                  </Link>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="Due Date (Optional)" htmlFor="inv-due">
                <Input id="inv-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </FormField>
              <FormField label="Case Ref (Optional)" htmlFor="inv-case">
                <Input id="inv-case" value={caseId} onChange={(e) => setCaseId(e.target.value)} placeholder="e.g. CASE-00001" />
              </FormField>
              <FormField label="Assigned Doctor" htmlFor="inv-doc">
                <Input id="inv-doc" value={state.doctor.name} disabled />
              </FormField>
            </div>
          </section>

          {/* Smart Quick Service Picker + Add Medicine Charges */}
          <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[#162123]">Quick Add Services</h3>
              <div className="flex flex-wrap gap-2">
                {patientRxList.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Pill}
                    onClick={() => setShowRxModal(true)}
                  >
                    Add Medicine Charges ({patientRxList.length} Rx)
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  icon={Plus}
                  onClick={() => setLines((prev) => [...prev, makeEmptyLine(prev.length)])}
                >
                  Custom Charge
                </Button>
              </div>
            </div>

            <Input
              placeholder="Search services (New Consultation, Follow-up, Case Taking, Dressing…)"
              value={serviceQuery}
              onChange={(e) => setServiceQuery(e.target.value)}
            />

            <div className="flex flex-wrap gap-2">
              {activeServices.slice(0, 10).map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => addServiceToBill(svc.id)}
                  className="cursor-pointer rounded-lg border border-[#d5e5de] bg-[#f7fbf9] px-3 py-1.5 text-[12px] font-medium text-[#163e30] transition-colors hover:border-[#046c4b] hover:bg-[#edf6f2]"
                >
                  <span>{svc.name}</span>
                  <span className="ml-2 font-semibold tabular-nums text-[#046c4b]">
                    {formatPaiseINR(svc.defaultChargePaise)}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Editable Line Items Table */}
          <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
            <div className="border-b border-[#eef1f3] px-5 py-3">
              <h3 className="text-[13.5px] font-semibold text-[#162123]">
                Invoice Items ({lines.length})
              </h3>
            </div>
            {lines.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[#647175]">
                Click a quick service above, add prescribed medicine charges, or insert a custom line item.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-[12.5px]">
                  <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11px] font-semibold text-[#647175]">
                    <tr>
                      <th className="px-3 py-2.5 w-8">#</th>
                      <th className="px-2 py-2.5">Service / Item</th>
                      <th className="px-2 py-2.5 w-20">Qty</th>
                      <th className="px-2 py-2.5 w-28">Rate (₹)</th>
                      <th className="px-2 py-2.5 w-36">Item Disc.</th>
                      <th className="px-2 py-2.5 text-right w-24">Amount</th>
                      <th className="px-3 py-2.5 text-right w-16" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f3f4]">
                    {lines.map((line, idx) => {
                      const calc = totals.items[idx];
                      return (
                        <tr key={line.id} className="align-top">
                          <td className="px-3 py-3 text-[#647175] tabular-nums">{idx + 1}</td>
                          <td className="px-2 py-2.5 space-y-1">
                            <Input
                              value={line.name}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((x) => (x.id === line.id ? { ...x, name: e.target.value } : x)),
                                )
                              }
                              placeholder="Service or medicine name"
                            />
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#647175]">
                              <label className="inline-flex cursor-pointer items-center gap-1">
                                <input
                                  type="checkbox"
                                  checked={line.complimentary}
                                  onChange={(e) =>
                                    setLines((prev) =>
                                      prev.map((x) =>
                                        x.id === line.id ? { ...x, complimentary: e.target.checked } : x,
                                      ),
                                    )
                                  }
                                  className="size-3.5 accent-[#046c4b]"
                                />
                                <span>Complimentary (₹0)</span>
                              </label>
                              {line.sourceType === "custom" && line.name.trim() && (
                                <button
                                  type="button"
                                  onClick={() => handleSaveCustomToMaster(line)}
                                  className="cursor-pointer font-medium text-[#046c4b] hover:underline"
                                >
                                  + Save to master
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <Input
                              type="number"
                              min={1}
                              value={line.quantity}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((x) =>
                                    x.id === line.id ? { ...x, quantity: e.target.value } : x,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              disabled={line.complimentary}
                              value={line.complimentary ? "0" : line.unitRupees}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((x) =>
                                    x.id === line.id ? { ...x, unitRupees: e.target.value } : x,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="flex gap-1">
                              <select
                                value={line.discountFormat}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((x) =>
                                      x.id === line.id
                                        ? { ...x, discountFormat: e.target.value as BillingDiscountFormat }
                                        : x,
                                    ),
                                  )
                                }
                                className="h-9 rounded-lg border border-[#d5dddb] bg-white px-1 text-[11px]"
                              >
                                <option value="fixed">₹</option>
                                <option value="percent">%</option>
                              </select>
                              <Input
                                type="number"
                                min={0}
                                placeholder="0"
                                value={line.discountValue}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((x) =>
                                      x.id === line.id ? { ...x, discountValue: e.target.value } : x,
                                    ),
                                  )
                                }
                              />
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right font-semibold tabular-nums text-[#162123]">
                            {formatPaiseINR(calc?.netAmountPaise ?? 0)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              aria-label="Remove item"
                              onClick={() => setLines((prev) => prev.filter((x) => x.id !== line.id))}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#647175] hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Remarks & Internal Notes (Private never printed!) */}
          <section className="grid grid-cols-1 gap-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5 sm:grid-cols-2">
            <FormField label="Patient-Visible Remarks" htmlFor="inv-remarks">
              <Textarea
                id="inv-remarks"
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Shown on printed invoice footer."
              />
            </FormField>
            <FormField label="Internal Notes (Private — Never Printed)" htmlFor="inv-internal">
              <Textarea
                id="inv-internal"
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Reception / billing notes kept strictly internal."
              />
            </FormField>
          </section>
        </div>

        {/* Right 35%: Sticky Financial Summary & Payment Controls */}
        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-5 space-y-4">
            <h3 className="text-[14px] font-semibold text-[#162123]">Financial Summary</h3>

            {/* Invoice-Level Discount */}
            <div className="space-y-2 rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3">
              <span className="text-[12px] font-semibold text-[#162123]">Invoice Discount</span>
              <div className="grid grid-cols-[72px_1fr] gap-2">
                <select
                  value={invDiscountFormat}
                  onChange={(e) => setInvDiscountFormat(e.target.value as BillingDiscountFormat)}
                  className="h-9 rounded-lg border border-[#d5dddb] bg-white px-2 text-[12px]"
                >
                  <option value="percent">%</option>
                  <option value="fixed">₹</option>
                </select>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="0"
                  value={invDiscountValue}
                  onChange={(e) => setInvDiscountValue(e.target.value)}
                />
              </div>
              {Number(invDiscountValue) > 0 && (
                <>
                  <Select
                    value={invDiscountReason}
                    onChange={(e) => setInvDiscountReason(e.target.value as BillingDiscountReason)}
                    options={DISCOUNT_REASONS.map((r) => ({ value: r, label: r }))}
                  />
                  {invDiscountReason === "Other" && (
                    <Input
                      placeholder="Specify discount reason"
                      value={invDiscountCustomReason}
                      onChange={(e) => setInvDiscountCustomReason(e.target.value)}
                    />
                  )}
                  {discountPctApprox >= prefs.discountApprovalThresholdPercent && (
                    <p className="text-[11px] font-medium text-amber-700">
                      Exceeds {prefs.discountApprovalThresholdPercent}% demo approval threshold — logged for review.
                    </p>
                  )}
                </>
              )}
            </div>

            <label className="flex cursor-pointer items-center justify-between text-[12.5px] text-[#475458]">
              <span>Apply explicit round-off to ₹1</span>
              <input
                type="checkbox"
                checked={applyRoundOff}
                onChange={(e) => setApplyRoundOff(e.target.checked)}
                className="size-4 accent-[#046c4b]"
              />
            </label>

            {/* Totals Breakdown */}
            <div className="space-y-2 border-t border-[#eef1f3] pt-3 text-[13px] tabular-nums">
              <div className="flex justify-between text-[#526063]">
                <span>Subtotal</span>
                <span>{formatPaiseINR(totals.subtotalPaise, true)}</span>
              </div>
              {totals.itemDiscountsPaise > 0 && (
                <div className="flex justify-between text-[#046c4b]">
                  <span>Item Discounts</span>
                  <span>-{formatPaiseINR(totals.itemDiscountsPaise, true)}</span>
                </div>
              )}
              {totals.invoiceDiscountPaise > 0 && (
                <div className="flex justify-between text-[#046c4b]">
                  <span>Invoice Discount</span>
                  <span>-{formatPaiseINR(totals.invoiceDiscountPaise, true)}</span>
                </div>
              )}
              {prefs.tax.enabled && totals.taxPaise > 0 && (
                <div className="flex justify-between text-[#526063]">
                  <span>{prefs.tax.label}</span>
                  <span>{formatPaiseINR(totals.taxPaise, true)}</span>
                </div>
              )}
              {totals.roundOffPaise !== 0 && (
                <div className="flex justify-between text-[#526063]">
                  <span>Round-off</span>
                  <span>
                    {totals.roundOffPaise > 0 ? "+" : ""}
                    {formatPaiseINR(totals.roundOffPaise, true)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#e5e9ec] pt-2.5 text-[18px] font-bold text-[#046c4b]">
                <span>Payable Total</span>
                <span>{formatPaiseINR(totals.invoiceTotalPaise, true)}</span>
              </div>
            </div>

            {/* Separate Previous Outstanding notice */}
            {patientOpenDues.totalPaise > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900">
                <div className="flex items-center justify-between font-semibold tabular-nums">
                  <span>Previous Outstanding</span>
                  <span>{formatPaiseINR(patientOpenDues.totalPaise)}</span>
                </div>
                <p className="mt-1 text-[11px] text-amber-800">
                  Shown separately — never added as new service charges. You can collect both during payment.
                </p>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <Button
                className="w-full justify-center"
                icon={CreditCard}
                onClick={() => submitInvoice("Issued", true)}
              >
                Issue &amp; Receive Payment
              </Button>
              <Button
                variant="outline"
                className="w-full justify-center"
                icon={CheckCircle2}
                onClick={() => submitInvoice("Issued", false)}
              >
                Issue as Unpaid
              </Button>
              <Button
                variant="outline"
                className="w-full justify-center"
                icon={Printer}
                onClick={() => setShowPreview(true)}
              >
                Live Print Preview
              </Button>
            </div>
          </div>
        </aside>
      </div>

      {/* Medicine Charges Modal (Phase 7 Prescription Integration — Explicit Opt-In!) */}
      <Modal
        open={showRxModal}
        onClose={() => setShowRxModal(false)}
        title="Add Medicine Charges from Prescription"
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setShowRxModal(false)}>
              Cancel
            </Button>
            <Button size="sm" icon={Plus} onClick={handleAddSelectedMedicines}>
              Add Selected Medicines
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[12px] text-blue-900">
            Select ONLY medicines actually supplied by the clinic. Enter explicit prices where needed. Inventory is <strong>not</strong> auto-deducted in Phase 08.
          </p>
          {patientRxList.map((rx) => (
            <div key={rx.id} className="rounded-xl border border-[#e5e9ec] p-3.5 space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[#162123]">
                {rx.prescriptionNumber} · {formatBillingDate(rx.date)}
              </p>
              <div className="space-y-2">
                {rx.items.map((item) => {
                  const key = `${rx.id}::${item.id}`;
                  const alreadyAdded = lines.some((l) => l.prescriptionItemId === item.id);
                  const row = rxSelection[key] ?? { selected: false, qty: "1", unitRupees: "150" };
                  return (
                    <div
                      key={key}
                      className="grid grid-cols-1 items-center gap-2 rounded-lg border border-[#eef1f3] bg-[#fafbfb] p-2.5 sm:grid-cols-[auto_1fr_80px_110px]"
                    >
                      <input
                        type="checkbox"
                        disabled={alreadyAdded}
                        checked={alreadyAdded ? true : row.selected}
                        onChange={(e) =>
                          setRxSelection((prev) => ({
                            ...prev,
                            [key]: { ...row, selected: e.target.checked },
                          }))
                        }
                        className="size-4 accent-[#046c4b]"
                      />
                      <div>
                        <p className="text-[12.5px] font-medium text-[#162123]">
                          {item.medicineName} {item.strengthOrPotency ?? ""}
                        </p>
                        <p className="text-[11px] text-[#647175]">
                          {item.formulation}
                          {alreadyAdded ? " · Already added" : ""}
                        </p>
                      </div>
                      <Input
                        type="number"
                        min={1}
                        disabled={alreadyAdded}
                        value={row.qty}
                        onChange={(e) =>
                          setRxSelection((prev) => ({
                            ...prev,
                            [key]: { ...row, qty: e.target.value },
                          }))
                        }
                        placeholder="Qty"
                      />
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        disabled={alreadyAdded}
                        value={row.unitRupees}
                        onChange={(e) =>
                          setRxSelection((prev) => ({
                            ...prev,
                            [key]: { ...row, unitRupees: e.target.value },
                          }))
                        }
                        placeholder="Price ₹"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Live Preview Modal */}
      <Modal
        open={showPreview}
        onClose={() => setShowPreview(false)}
        title="Live Invoice Preview (DEMO)"
        size="xl"
        footer={
          <Button variant="outline" size="sm" onClick={() => setShowPreview(false)}>
            Close
          </Button>
        }
      >
        <div className="max-h-[70vh] overflow-auto rounded-xl bg-[#f1f5f4] p-4">
          <PrintableInvoiceSheet
            invoice={previewInvoiceObj}
            payments={[]}
            adjustments={[]}
            template="a4_detailed"
            opts={{ prefs, doctorName: state.doctor.name, doctorDegree: state.doctor.degree }}
          />
        </div>
      </Modal>

      {/* Confirm Patient Change */}
      <ConfirmDialog
        open={Boolean(pendingPatientSwitch)}
        onCancel={() => setPendingPatientSwitch(null)}
        onConfirm={() => {
          if (pendingPatientSwitch) {
            setPatientId(pendingPatientSwitch);
            setLines([]);
          }
          setPendingPatientSwitch(null);
        }}
        title="Change patient and clear items?"
        description="Charges from one patient are never carried onto another patient's invoice."
        confirmLabel="Change & Clear"
      />

      {/* Confirm Clear Draft */}
      <ConfirmDialog
        open={showClearConfirm}
        onCancel={() => setShowClearConfirm(false)}
        onConfirm={() => {
          setLines([]);
          setInvDiscountValue("");
          setRemarks("");
          setInternalNotes("");
          removeBillingDraft(draftKey);
          setShowClearConfirm(false);
        }}
        title="Clear current invoice draft?"
        description="This removes all unsaved line items from the editor."
        confirmLabel="Clear Draft"
      />

      {/* Immediate Payment Drawer after Issuing */}
      {issuedForPayment && (
        <PaymentCollectionDrawer
          open={true}
          onClose={() => {
            const id = issuedForPayment.id;
            setIssuedForPayment(null);
            router.push(`/admin/billing/${id}`);
          }}
          patientId={issuedForPayment.patientId}
          patientName={issuedForPayment.patientName}
          primaryInvoice={issuedForPayment}
          onSuccess={(pay, rec) => {
            notify(
              rec
                ? `Payment ${rec.id} recorded (${formatPaiseINR(pay.amountPaise)}).`
                : `Payment status recorded: ${pay.status}.`,
              pay.status === "Successful" ? "success" : "info",
            );
            const id = issuedForPayment.id;
            setIssuedForPayment(null);
            router.push(`/admin/billing/${id}`);
          }}
        />
      )}
    </div>
  );
}
