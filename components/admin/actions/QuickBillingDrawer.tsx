"use client";

import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Globe,
  Plus,
  Printer,
  ReceiptText,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  FormField,
  Input,
  SearchableSelect,
  SideDrawer,
} from "@/components/admin/ui";
import { addDaysISO, formatDate, formatINR, toISODate } from "@/lib/admin-format";
import { rupeesToPaise } from "@/lib/admin-billing";
import { clinicActions, nextSequenceId } from "@/lib/admin-store";
import type { Invoice, Payment, PaymentMethod } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";

type QuickBillingDrawerProps = {
  initialPatientId?: string;
  initialAppointmentId?: string;
  initialFee?: number;
  onClose: () => void;
  onSaved: (invoice: Invoice, payment: Payment | null) => void;
  onError?: (message: string) => void;
};

type ExtraCharge = { id: string; description: string; amount: string };

const METHODS: ReadonlyArray<{
  value: PaymentMethod;
  label: string;
  icon: typeof Banknote;
}> = [
  { value: "Cash", label: "Cash", icon: Banknote },
  { value: "UPI", label: "UPI", icon: Smartphone },
  { value: "Card", label: "Card", icon: CreditCard },
  { value: "Online", label: "Online", icon: Globe },
];

export function QuickBillingDrawer({
  initialPatientId = "",
  initialAppointmentId,
  initialFee = 500,
  onClose,
  onSaved,
  onError,
}: QuickBillingDrawerProps) {
  const { state, actions } = useClinicStore();
  const [patientId, setPatientId] = useState(initialPatientId);
  const [consultationFee, setConsultationFee] = useState(String(initialFee));
  const [extras, setExtras] = useState<ExtraCharge[]>([]);
  const [discount, setDiscount] = useState("0");
  const [paidAmount, setPaidAmount] = useState(String(initialFee));
  const [paidEditedManually, setPaidEditedManually] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [receipt, setReceipt] = useState<{
    invoice: Invoice;
    payment: Payment | null;
  } | null>(null);

  useEffect(() => {
    if (!receipt) return;
    document.body.classList.add("admin-printing-receipt");
    return () => {
      document.body.classList.remove("admin-printing-receipt");
    };
  }, [receipt]);

  const nextInvoiceId = useMemo(
    () =>
      nextSequenceId(
        "INV",
        (state?.invoices ?? []).map((i) => i.id),
      ),
    [state?.invoices],
  );

  const patientOptions = useMemo(
    () =>
      (state?.patients ?? []).map((p) => ({
        value: p.id,
        label: p.name,
        description: `${p.id} · ${p.phone}`,
      })),
    [state?.patients],
  );

  const parsedFee = Math.max(0, Number(consultationFee) || 0);
  const extrasTotal = extras.reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount) || 0),
    0,
  );
  const subtotal = parsedFee + extrasTotal;
  const parsedDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const totalAmount = Math.max(0, subtotal - parsedDiscount);
  const effectivePaid = paidEditedManually
    ? Math.min(totalAmount, Math.max(0, Number(paidAmount) || 0))
    : totalAmount;
  const balanceDue = Math.max(0, totalAmount - effectivePaid);
  const previewStatus =
    balanceDue === 0 ? "Paid" : effectivePaid > 0 ? "Partial" : "Pending";

  const isDirty =
    !receipt &&
    Boolean(
      patientId !== initialPatientId ||
        extras.length > 0 ||
        Number(discount) > 0 ||
        Number(consultationFee) !== initialFee,
    );

  const handleRequestClose = () => {
    if (isDirty) setConfirmDiscard(true);
    else onClose();
  };

  const handleAddExtra = () => {
    setExtras((prev) => [
      ...prev,
      { id: `${Date.now()}-${prev.length}`, description: "Homeopathic Medicines", amount: "200" },
    ]);
  };

  const handleSubmit = () => {
    const nextErrors: Record<string, string> = {};
    if (!patientId) nextErrors.patientId = "Select a patient to bill.";
    if (totalAmount <= 0) nextErrors.fee = "Total bill amount must be greater than ₹0.";
    if (paidEditedManually && Number(paidAmount) > totalAmount) {
      nextErrors.paid = "Paid amount cannot exceed total bill.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      onError?.("Please review the billing details.");
      return;
    }

    const patient = state?.patients.find((p) => p.id === patientId);
    if (!patient) return;

    const lineItems = [
      {
        description: "Consultation Fee",
        quantity: 1,
        unitPrice: parsedFee,
        amount: parsedFee,
      },
      ...extras
        .filter((item) => item.description.trim() && (Number(item.amount) || 0) > 0)
        .map((item) => {
          const amt = Math.max(0, Number(item.amount) || 0);
          return {
            description: item.description.trim(),
            quantity: 1,
            unitPrice: amt,
            amount: amt,
          };
        }),
    ];

    const todayISO = toISODate(new Date());
    const p8Res = clinicActions.saveBillingInvoice({
      lifecycle: "Issued",
      category: "Consultation",
      patientId: patient.id,
      appointmentId: initialAppointmentId,
      date: todayISO,
      dueDate: balanceDue > 0 ? addDaysISO(new Date(), 7) : todayISO,
      items: lineItems.map((li, idx) => ({
        id: `qb-item-${Date.now()}-${idx}`,
        sortOrder: idx,
        sourceType: "custom" as const,
        name: li.description,
        description: li.description,
        category: idx === 0 ? ("New Consultation" as const) : ("Medicine Charges" as const),
        quantity: li.quantity,
        unitPricePaise: rupeesToPaise(li.unitPrice),
      })),
      invoiceDiscount:
        parsedDiscount > 0
          ? {
              id: `qb-disc-${Date.now()}`,
              scope: "invoice",
              format: "fixed",
              value: rupeesToPaise(parsedDiscount),
              reason: "Doctor approved",
            }
          : undefined,
    });

    if (!p8Res.ok) {
      onError?.(p8Res.error);
      return;
    }

    const mappedMethod =
      method === "Card" ? ("Debit Card" as const) : method === "Online" ? ("UPI" as const) : method;
    let createdPayment: Payment | null = null;
    if (effectivePaid > 0) {
      const payRes = clinicActions.recordBillingPayment({
        patientId: patient.id,
        date: todayISO,
        components: [
          {
            method: mappedMethod,
            amountPaise: rupeesToPaise(effectivePaid),
            reference: `${method.toUpperCase()}-${String(Date.now()).slice(-6)}`,
          },
        ],
        allocations: [
          {
            invoiceId: p8Res.invoice.id,
            invoiceNumber: p8Res.invoice.invoiceNumber,
            amountPaise: rupeesToPaise(effectivePaid),
          },
        ],
        status: "Successful",
      });
      if (payRes.ok) {
        createdPayment = {
          id: payRes.payment.id,
          invoiceId: p8Res.invoice.id,
          patientId: patient.id,
          patientName: patient.name,
          date: todayISO,
          amount: effectivePaid,
          method,
          reference: payRes.payment.reference,
          status: "Success",
        };
      }
    }

    const finalInvoice: Invoice = {
      id: p8Res.invoice.invoiceNumber,
      patientId: patient.id,
      patientName: patient.name,
      appointmentId: initialAppointmentId,
      date: todayISO,
      dueDate: p8Res.invoice.dueDate ?? todayISO,
      lineItems,
      subtotal,
      discount: parsedDiscount,
      totalAmount,
      paidAmount: effectivePaid,
      balanceDue,
      status: previewStatus,
    };

    setReceipt({ invoice: finalInvoice, payment: createdPayment });
    onSaved(finalInvoice, createdPayment);
  };

  if (receipt) {
    return (
      <SideDrawer
        open={true}
        onClose={onClose}
        title={`Receipt ${receipt.invoice.id}`}
        description="Invoice and payment saved to centralized clinic records."
        widthClass="max-w-[500px]"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={onClose}>
              Done
            </Button>
            <Button
              size="sm"
              icon={Printer}
              onClick={() => window.print()}
            >
              Print Receipt
            </Button>
          </>
        }
      >
        <div className="admin-receipt-print-area space-y-5 rounded-xl border border-[#dfe5e3] bg-white p-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#eef1f3] pb-4">
            <div>
              <p className="text-[16px] font-semibold text-[#046c4b]">
                Aastha Homoeopathic Clinic
              </p>
              <p className="mt-0.5 text-[12px] text-[#526063]">
                {clinic.doctor}, {clinic.degree}
              </p>
              <p className="mt-0.5 max-w-[240px] text-[11px] leading-[1.4] text-[#6d7a7d]">
                {clinic.address}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#edf6f2] px-2 py-0.5 text-[11px] font-semibold text-[#046c4b]">
                <CheckCircle2 className="size-3" aria-hidden="true" />
                {receipt.invoice.status}
              </span>
              <p className="mt-1.5 font-mono text-[12.5px] font-semibold text-[#162123]">
                {receipt.invoice.id}
              </p>
              <p className="text-[11px] text-[#6d7a7d] tabular-nums">
                {formatDate(receipt.invoice.date)}
              </p>
            </div>
          </div>

          <div className="flex justify-between gap-4 text-[12.5px]">
            <div>
              <p className="text-[11px] text-[#6d7a7d]">Billed To</p>
              <p className="mt-0.5 font-semibold text-[#162123]">
                {receipt.invoice.patientName}
              </p>
              <p className="font-mono text-[11.5px] text-[#647175]">
                {receipt.invoice.patientId}
              </p>
            </div>
            {receipt.payment && (
              <div className="text-right">
                <p className="text-[11px] text-[#6d7a7d]">Payment Ref</p>
                <p className="mt-0.5 font-mono text-[12px] font-medium text-[#162123]">
                  {receipt.payment.reference}
                </p>
                <p className="text-[11.5px] text-[#526063]">
                  {receipt.payment.method}
                </p>
              </div>
            )}
          </div>

          <table className="w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="border-y border-[#eef1f3] text-left text-[11px] font-semibold text-[#647175]">
                <th className="py-2">Description</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3f5f4]">
              {receipt.invoice.lineItems.map((line, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 text-[#2c383b]">{line.description}</td>
                  <td className="py-2.5 text-right font-medium text-[#162123] tabular-nums">
                    {formatINR(line.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="space-y-1.5 border-t border-[#eef1f3] pt-3 text-[13px] tabular-nums">
            <div className="flex justify-between text-[#526063]">
              <span>Subtotal</span>
              <span>{formatINR(receipt.invoice.subtotal)}</span>
            </div>
            {receipt.invoice.discount > 0 && (
              <div className="flex justify-between text-[#046c4b]">
                <span>Discount</span>
                <span>-{formatINR(receipt.invoice.discount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#eef1f3] pt-2 text-[14.5px] font-semibold text-[#162123]">
              <span>Total</span>
              <span>{formatINR(receipt.invoice.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[#046c4b]">
              <span>Paid</span>
              <span className="font-semibold">
                {formatINR(receipt.invoice.paidAmount)}
              </span>
            </div>
            {receipt.invoice.balanceDue > 0 && (
              <div className="flex justify-between text-[#b42318]">
                <span>Remaining Balance</span>
                <span className="font-semibold">
                  {formatINR(receipt.invoice.balanceDue)}
                </span>
              </div>
            )}
          </div>

          <p className="border-t border-dashed border-[#dce3e1] pt-3 text-center text-[11px] text-[#7a878a]">
            Demo receipt generated for preview · Wishing you good health
          </p>
        </div>
      </SideDrawer>
    );
  }

  return (
    <>
      <SideDrawer
        open={true}
        onClose={handleRequestClose}
        title="Generate Bill"
        description="Create an invoice, record a demo payment, and preview a printable receipt."
        widthClass="max-w-[520px]"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={handleRequestClose}>
              Cancel
            </Button>
            <Button size="sm" icon={ReceiptText} onClick={handleSubmit}>
              Save &amp; Preview Receipt
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-[#cde3d9] bg-[#edf6f2] px-4 py-2.5">
            <span className="text-[12.5px] font-medium text-[#1b4a3a]">
              Invoice Number
            </span>
            <span className="font-mono text-[13.5px] font-semibold text-[#046c4b] tabular-nums">
              {nextInvoiceId}
            </span>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="qb-patient"
              className="text-[13px] font-medium text-[#162123]"
            >
              Patient <span className="text-[#b42318]">*</span>
            </label>
            <SearchableSelect
              id="qb-patient"
              value={patientId}
              onChange={(val) => {
                setPatientId(val);
                if (errors.patientId) setErrors((prev) => ({ ...prev, patientId: "" }));
              }}
              options={patientOptions}
              placeholder="Select patient…"
              invalid={Boolean(errors.patientId)}
            />
            {errors.patientId && (
              <p role="alert" className="text-[12px] text-[#b42318]">
                {errors.patientId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <FormField
              label="Consultation Fee (₹)"
              htmlFor="qb-fee"
              required
              error={errors.fee}
            >
              <Input
                id="qb-fee"
                type="number"
                min={0}
                value={consultationFee}
                onChange={(e) => {
                  setConsultationFee(e.target.value);
                  if (errors.fee) setErrors((prev) => ({ ...prev, fee: "" }));
                }}
              />
            </FormField>

            <FormField label="Discount (₹)" htmlFor="qb-discount">
              <Input
                id="qb-discount"
                type="number"
                min={0}
                max={subtotal}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </FormField>
          </div>

          {/* Additional charges */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#162123]">
                Additional Charges
              </span>
              <button
                type="button"
                onClick={handleAddExtra}
                className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-[#046c4b] hover:underline"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Add item</span>
              </button>
            </div>
            {extras.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#dce3e1] px-3 py-2.5 text-[12px] text-[#6d7a7d]">
                No extra charges added (e.g. remedies, drops, tonic).
              </p>
            ) : (
              <div className="space-y-2">
                {extras.map((item) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <Input
                      placeholder="Item description"
                      value={item.description}
                      onChange={(e) =>
                        setExtras((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, description: e.target.value }
                              : x,
                          ),
                        )
                      }
                      className="flex-1"
                    />
                    <Input
                      type="number"
                      min={0}
                      placeholder="₹"
                      value={item.amount}
                      onChange={(e) =>
                        setExtras((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, amount: e.target.value } : x,
                          ),
                        )
                      }
                      className="w-[96px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExtras((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      aria-label="Remove charge"
                      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[#647175] hover:bg-[#fef2f2] hover:text-[#b42318]"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment method */}
          <div className="space-y-1.5">
            <span className="block text-[13px] font-medium text-[#162123]">
              Payment Method
            </span>
            <div className="grid grid-cols-4 gap-2">
              {METHODS.map((m) => {
                const Icon = m.icon;
                const active = method === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMethod(m.value)}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-[12px] font-medium transition-colors ${
                      active
                        ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                        : "border-[#dce3e1] bg-white text-[#475458] hover:border-[#b9d4c9]"
                    }`}
                  >
                    <Icon className="size-4" strokeWidth={1.85} aria-hidden="true" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paid amount */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="qb-paid" className="text-[13px] font-medium text-[#162123]">
                Paid Amount (₹)
              </label>
              <button
                type="button"
                onClick={() => {
                  setPaidEditedManually(true);
                  setPaidAmount(String(totalAmount));
                }}
                className="cursor-pointer text-[11.5px] font-semibold text-[#046c4b] hover:underline"
              >
                Mark Full ({formatINR(totalAmount)})
              </button>
            </div>
            <Input
              id="qb-paid"
              type="number"
              min={0}
              max={totalAmount}
              value={paidEditedManually ? paidAmount : String(totalAmount)}
              onChange={(e) => {
                setPaidEditedManually(true);
                setPaidAmount(e.target.value);
                if (errors.paid) setErrors((prev) => ({ ...prev, paid: "" }));
              }}
              invalid={Boolean(errors.paid)}
            />
            {errors.paid && (
              <p role="alert" className="text-[12px] text-[#b42318]">
                {errors.paid}
              </p>
            )}
          </div>

          {/* Live totals card */}
          <div className="space-y-2 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4 text-[13px] tabular-nums">
            <div className="flex justify-between text-[#526063]">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {parsedDiscount > 0 && (
              <div className="flex justify-between text-[#046c4b]">
                <span>Discount</span>
                <span>-{formatINR(parsedDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#e5e9ec] pt-2 text-[15px] font-semibold text-[#162123]">
              <span>Total Payable</span>
              <span>{formatINR(totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#526063]">Remaining Balance</span>
              <span
                className={`font-semibold ${
                  balanceDue > 0 ? "text-[#b42318]" : "text-[#046c4b]"
                }`}
              >
                {formatINR(balanceDue)} ({previewStatus})
              </span>
            </div>
          </div>
        </div>
      </SideDrawer>

      <ConfirmDialog
        open={confirmDiscard}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        title="Discard draft invoice?"
        description="Your invoice line items and payment details haven't been saved yet."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
      />
    </>
  );
}
