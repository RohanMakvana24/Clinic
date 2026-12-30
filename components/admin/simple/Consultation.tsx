import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  Patient,
  QueueToken,
  ClinicStoreState as Store,
} from "@/lib/admin-types";
import type { RxLineItem } from "@/lib/admin-rx-types";
import { clinicActions as actions, saveVisitTogether } from "@/lib/admin-store";
import {
  createEmptyDigitalRx,
  createEmptyRxItem,
  formatRxNumber,
} from "@/lib/admin-rx";
import { getKolkataHHMM } from "@/lib/admin-queue";
import {
  calculateInvoiceTotalsPaise,
  DEFAULT_BILLING_PREFERENCES,
} from "@/lib/admin-billing";
import type { BillingInvoice } from "@/lib/admin-billing-types";
import { medicineList } from "./Medicines";
import { MedicineSearch } from "./MedicineSearch";
import { updateClinicStore } from "@/lib/admin-store";
import {
  clinicDay,
  paise,
  money,
  supplyVisitMedicines,
} from "@/lib/admin-pharmacy";
import { useAdminActions } from "../actions/AdminActionsProvider";

type Props = { state: Store; patient: Patient };
export function History({ state: s, patient: p }: Props) {
  const visits = (s.consultationVisits ?? []).filter(
    (v) => v.patientId === p.id && ["Completed", "Amended"].includes(v.status),
  );
  const rx = (s.digitalPrescriptions ?? []).filter(
    (r) => r.patientId === p.id && ["Finalized", "Revised"].includes(r.status),
  );
  return (
    <>
      <span>
        {p.age} {p.ageUnit ?? "years"} · {p.gender} · {p.id}
      </span>{" "}
      <b className="text-amber-900">
        Allergies · {p.allergies || "Not recorded"}
      </b>
      <details className="mt-1">
        <summary className="cursor-pointer font-semibold">
          Previous visits ({visits.length}) & prescriptions ({rx.length})
        </summary>
        {visits.map((v) => (
          <p key={v.id}>
            {v.date} · {v.chiefComplaints.map((c) => c.complaint).join(", ")} ·{" "}
            {v.clinicalAssessment.provisionalDiagnosis ||
              v.clinicalAssessment.summary}
            <br />
            {v.internalNotes.text}
          </p>
        ))}
        {rx.map((r) => (
          <div key={r.id} className="daily-row">
            <span>
              {r.date} · {r.items.map((i) => i.medicineName).join(", ")}
            </span>
            <Link href={"/admin/prescriptions/" + r.id + "/print"}>
              View Rx
            </Link>
          </div>
        ))}
      </details>
    </>
  );
}
const blank = () =>
  createEmptyRxItem({
    timingMode: "custom",
    dosageUnit: "",
    route: "",
    formulation: "Other",
  });
export function Consultation({
  state: s,
  patient: p,
  token: t,
  onBill,
}: Props & { token: QueueToken; onBill: (ids: string[], rx: string) => void }) {
  const { notify } = useAdminActions(),
    router = useRouter();
  const today = clinicDay();
  const visit = s.consultationVisits?.find(
    (v) =>
      v.patientId === p.id &&
      (v.status === "Draft" || v.status === "In Progress") &&
      (v.queueTokenId === t.id ||
        (!!t.appointmentId && v.appointmentId === t.appointmentId)),
  );
  const draft = s.digitalPrescriptions?.find(
    (r) => r.visitId === visit?.id && !!visit && r.status === "Draft",
  );
  const appt = s.appointments.find((a) => a.id === t.appointmentId);
  const rate = s.billingServices?.find(
    (x) =>
      x.status === "Active" &&
      (t.visitType === "Follow-up"
        ? x.isDefaultFollowUp
        : x.isDefaultNewConsultation),
  );
  const [items, set] = useState(() => draft?.items ?? [blank()]);
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const existingBill = s.billingInvoices?.find(
    (i) =>
      i.patientId === p.id &&
      !["Cancelled", "Draft"].includes(i.lifecycleStatus) &&
      ((!!visit && i.visitId === visit.id) ||
        (!!appt && !i.visitId && i.appointmentId === appt.id)),
  );
  const freeVisit =
    !existingBill && visit?.additionalFieldValues?.simpleFee === "0";
  const [fee, setFee] = useState(
    String(
      visit?.additionalFieldValues?.simpleFee ??
        appt?.fee ??
        (rate?.defaultChargePaise ?? 0) / 100,
    ),
  );
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      items.map((i) => [
        i.id,
        visit?.additionalFieldValues?.["price_" + i.id] ?? "",
      ]),
    ),
  );
  const options = useMemo(() => medicineList(s), [s]);
  const [selected, select] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      items.map((i) => [
        i.id,
        visit?.additionalFieldValues?.["stock_" + i.id] ?? "",
      ]),
    ),
  );
  function give(id: string, qty: string, price: number) {
    update(id, { quantity: qty });
    setPrices((old) => ({
      ...old,
      [id]: qty ? String(Math.round(+qty * price) / 100) : "",
    }));
  }
  const prefs = s.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
  const consultation =
    existingBill || freeVisit ? 0 : Math.round(Number(fee) * 100);
  const charges = items.flatMap((item, index) => {
    const price = Math.round(Number(prices[item.id] || 0) * 100);
    return price > 0
      ? [
          {
            id: item.id,
            sortOrder: index + 1,
            sourceType: "medicine" as const,
            category: "Medicine Charges" as const,
            name: item.medicineName.trim(),
            medicineName: item.medicineName.trim(),
            potencyOrStrength: item.strengthOrPotency,
            description: "",
            quantity: 1,
            unitPricePaise: price,
            prescriptionItemId: item.id,
          },
        ]
      : [];
  });
  const billItems =
    consultation > 0
      ? [
          {
            id: "consultation",
            sortOrder: 0,
            sourceType: "custom" as const,
            category: "General Consultation" as const,
            name: "Consultation",
            description: "",
            quantity: 1,
            unitPricePaise: consultation,
          },
          ...charges,
        ]
      : charges;
  const total = calculateInvoiceTotalsPaise({
    items: billItems,
    taxConfig: prefs.tax,
    applyRoundOff: false,
  });
  const due = (existingBill?.balanceDuePaise ?? 0) + total.invoiceTotalPaise;
  const [payment, setPayment] = useState("Pending");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const value = (k: string) => String(data.get(k) ?? "").trim();
    const mode = (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
      "value",
    );
    const finish = mode !== "draft",
      print = mode === "print";
    const complaint = value("complaint"),
      diagnosis = value("diagnosis"),
      date = value("follow");
    const lines = items.filter(
      (i) =>
        i.medicineName.trim() ||
        i.customInstructions?.trim() ||
        i.strengthOrPotency?.trim() ||
        i.dosageAmount?.trim() ||
        i.durationValue?.trim(),
    );
    if (finish && !complaint)
      return fail("Enter the patient’s current problem.");
    if (
      finish &&
      lines.some(
        (i) =>
          !i.medicineName.trim() ||
          !i.customInstructions?.trim() ||
          !i.dosageAmount?.trim(),
      )
    )
      return fail("Enter a name, dosage and instructions for every medicine.");
    if (print && !lines.length)
      return fail("Add a medicine before printing a prescription.");
    lock(true);
    fail("");
    let rxId = "";
    try {
      if (!existingBill && !freeVisit) paise(fee);
      for (const item of items) {
        if (finish && selected[item.id] && item.quantity) {
          const option = options.find((o) => o.v?.sku === selected[item.id]);
          if (!option || Number(item.quantity) > option.qty)
            throw Error(
              "Insufficient stock for " +
                item.medicineName +
                ". Check Give qty.",
            );
        }
        if (
          finish &&
          selected[item.id] &&
          !options.some((o) => o.v?.sku === selected[item.id])
        )
          throw Error("Choose an active medicine again.");

        if (
          prices[item.id] &&
          paise(prices[item.id]) > 0 &&
          !item.medicineName.trim()
        )
          throw Error("Enter a medicine name for each charge.");
      }
      const invoices: BillingInvoice[] = existingBill ? [existingBill] : [];

      saveVisitTogether((current) => {
        if (
          !current.queueTokens.some(
            (x) => x.id === t.id && x.status === "In Consultation",
          )
        )
          throw Error("This token has changed. Refresh the queue.");
        // Older demo records can share an appointment reference with a closed visit.
        const openVisit = current.consultationVisits?.find(
          (v) =>
            v.patientId === p.id &&
            (v.status === "Draft" || v.status === "In Progress") &&
            (v.queueTokenId === t.id ||
              (!!t.appointmentId && v.appointmentId === t.appointmentId)),
        );
        if (openVisit?.id !== visit?.id)
          throw Error("This visit changed. Reopen Consultation.");
        const v =
          openVisit ??
          actions.createClinicalCaseWithVisit({
            allowDuplicateContext: true,
            patientId: p.id,
            appointmentId: t.appointmentId,
            queueTokenId: t.id,
            mode: "Quick OPD Case",
            category: "General",
            date: today,
            time: getKolkataHHMM(),
            visitType:
              t.visitType === "Follow-up" ? "Follow-up" : "New Consultation",
          }).visit;
        if (
          ["Completed", "Amended"].includes(v.status) ||
          (visit && v.revision !== visit.revision)
        )
          throw Error("This visit was updated. Reopen Consultation.");
        const updated = {
          ...v,
          chiefComplaints: [
            {
              ...(v.chiefComplaints[0] ?? {
                id: "main",
                duration: "",
                durationUnit: "Days" as const,
              }),
              complaint,
            },
            ...v.chiefComplaints.slice(1),
          ],
          clinicalAssessment: {
            ...v.clinicalAssessment,
            provisionalDiagnosis: diagnosis,
          },
          internalNotes: { ...v.internalNotes, text: value("notes") },
          additionalFieldValues: {
            ...v.additionalFieldValues,
            ...Object.fromEntries(
              items.map((i) => ["price_" + i.id, prices[i.id] ?? ""]),
            ),
            ...Object.fromEntries(
              items.map((i) => ["stock_" + i.id, selected[i.id] ?? ""]),
            ),
            simpleFee: freeVisit ? "0" : value("fee"),
          },
          followUpPlan: {
            ...v.followUpPlan,
            option: date ? ("custom" as const) : ("none" as const),
            date: date || undefined,
            bookAppointment: false,
          },
        };
        if (lines.length || draft) {
          rxId =
            draft?.id ??
            formatRxNumber(
              (current.digitalPrescriptions ?? []).map(
                (r) => r.prescriptionNumber,
              ),
              Number(today.slice(0, 4)),
            );
          const rx = {
            ...(draft ??
              createEmptyDigitalRx({
                id: rxId,
                prescriptionNumber: rxId,
                patientId: p.id,
                patientName: p.name,
                assignedDoctor: s.doctor.name,
                date: today,
                time: getKolkataHHMM(),
                nowIso: new Date().toISOString(),
                caseId: v.caseId,
                caseNumber: v.caseNumber,
                visitId: v.id,
                visitNumber: v.visitNumber,
                queueTokenId: t.id,
                appointmentId: t.appointmentId,
              })),
            items: lines,
            followUpPlan: {
              mode: date ? ("date" as const) : ("none" as const),
              date: date || undefined,
              bookAppointment: false,
            },
          };
          if (finish && lines.length) {
            const finalized = actions.finalizeDigitalRx(rx).prescription;
            if (lines.some((line) => line.quantity && selected[line.id])) {
              updateClinicStore((state) => {
                const next = structuredClone(state);
                supplyVisitMedicines(
                  next,
                  finalized.id,
                  selected,
                  new Date(),
                  s.doctor.name,
                );
                return next;
              });
            }
            updated.prescriptionIds = [
              ...new Set([...(v.prescriptionIds ?? []), rxId]),
            ];
          } else {
            actions.saveDigitalRxDraft(rx);
            rxId = "";
          }
        }
        if (!finish) {
          actions.saveConsultationVisit(updated, "In Progress");
          return;
        }
        actions.completeConsultationVisit(updated);
        if (billItems.length) {
          const result = actions.saveBillingInvoice({
            patientId: p.id,
            date: today,
            visitId: v.id,
            caseId: v.caseId,
            appointmentId: t.appointmentId,
            prescriptionId: rxId || undefined,
            lifecycle: "Issued",
            applyRoundOff: false,
            category: charges.length
              ? consultation
                ? "Combined Bill"
                : "Medicines"
              : "Consultation",
            items: billItems.map((line) => ({
              ...line,
              id: crypto.randomUUID(),
              prescriptionId: line.sourceType === "medicine" ? rxId : undefined,
            })),
          });
          if (!result.ok) throw Error(result.error);
          invoices.push(result.invoice);
        }
        const allocations = invoices
          .filter((i) => i.balanceDuePaise > 0)
          .map((i) => ({
            invoiceId: i.id,
            invoiceNumber: i.invoiceNumber,
            amountPaise: i.balanceDuePaise,
          }));
        if (allocations.reduce((sum, a) => sum + a.amountPaise, 0) !== due)
          throw Error("Balance changed. Reopen the visit.");
        if (due > 0 && (payment === "Cash" || payment === "UPI")) {
          const result = actions.recordBillingPayment({
            date: today,
            patientId: p.id,
            status: "Successful",
            components: [
              {
                method: payment,
                amountPaise: due,
                tenderedPaise: payment === "Cash" ? due : undefined,
              },
            ],
            allocations,
          });
          if (!result.ok) throw Error(result.error);
        }
      });
      notify(finish ? "Visit completed." : "Draft saved.");
      if (!finish) return;
      if (print) router.push("/admin/prescriptions/" + rxId + "/print");
      else if (invoices.length)
        onBill(
          invoices.map((i) => i.id),
          rxId,
        );
      else router.push("/admin/queue");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  function update(id: string, fields: Partial<RxLineItem>) {
    set((old) => old.map((i) => (i.id === id ? { ...i, ...fields } : i)));
  }
  return (
    <form className="short-visit" onSubmit={submit}>
      <section>
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2>
            #{t.tokenNumber} · {p.name}
          </h2>
          {visit && (
            <span>
              {visit.caseNumber} · Visit #{visit.visitNumber}
            </span>
          )}
          <span className="text-slate-600">
            {p.phone} · {p.area}
          </span>
        </div>
        <History state={s} patient={p} />
      </section>
      <section>
        <div className="visit-fields">
          <label>
            Current problem
            <textarea
              rows={1}
              name="complaint"
              defaultValue={
                visit?.chiefComplaints[0]?.complaint ?? appt?.reason
              }
            />
          </label>
          <label>
            Diagnosis
            <textarea
              rows={1}
              name="diagnosis"
              defaultValue={visit?.clinicalAssessment.provisionalDiagnosis}
            />
          </label>
          <label>
            Follow-up date
            <input
              type="date"
              min={today}
              name="follow"
              defaultValue={visit?.followUpPlan.date}
            />
          </label>
        </div>
        <details className="mt-2" open={Boolean(visit?.internalNotes.text)}>
          <summary className="cursor-pointer text-sm font-medium">
            Private doctor notes
          </summary>
          <textarea
            aria-label="Private doctor notes"
            name="notes"
            defaultValue={visit?.internalNotes.text}
          />
        </details>
      </section>
      <section>
        <header>
          <h2>Prescription</h2>
          <Link target="_blank" href="/admin/medicines">
            Manage medicines ↗
          </Link>
          <button type="button" onClick={() => set([...items, blank()])}>
            + Add medicine
          </button>
        </header>
        {items.some((i) => selected[i.id]) && (
          <small>
            Enter Give qty only for medicines handed out at the clinic. Stock
            updates when you finish the visit.
          </small>
        )}
        {items.map((i, index) => {
          const choice = options.find((o) => o.v && o.v.sku === selected[i.id]);
          const stock = choice?.v;
          return (
            <div
              className={"visit-medicine" + (stock ? " visit-stock" : "")}
              key={i.id}
            >
              <MedicineSearch
                item={i}
                s={s}
                options={options}
                index={index}
                choose={({ m, v }) => {
                  select({ ...selected, [i.id]: v?.sku ?? "" });
                  update(i.id, {
                    medicineName: m.name,
                    medicineId: m.id,
                    category: m.category,
                    formulation: v?.form ?? m.formulation,
                    strengthOrPotency:
                      v?.potency ??
                      (m.potencies.length === 1 ? m.potencies[0] : ""),
                    quantity: "",
                    quantityUnit: v?.unit ?? "",
                  });
                  setPrices({ ...prices, [i.id]: "" });
                }}
                edit={(name) => {
                  if (i.medicineId || selected[i.id]) {
                    select({ ...selected, [i.id]: "" });
                    setPrices({ ...prices, [i.id]: "" });
                  }
                  update(i.id, {
                    medicineName: name,
                    medicineId: undefined,
                    ...(i.medicineId
                      ? {
                          strengthOrPotency: "",
                          formulation: "Other",
                          quantity: "",
                          quantityUnit: "",
                        }
                      : {}),
                  });
                }}
              />
              <label>
                Strength
                <input
                  readOnly={!!stock}
                  value={i.strengthOrPotency}
                  onChange={(e) =>
                    update(i.id, { strengthOrPotency: e.target.value })
                  }
                />
              </label>
              <label>
                Dose + unit
                <input
                  value={i.dosageAmount}
                  onChange={(e) =>
                    update(i.id, { dosageAmount: e.target.value })
                  }
                />
              </label>
              <label>
                Duration
                <input
                  value={i.durationValue}
                  onChange={(e) =>
                    update(i.id, {
                      durationValue: e.target.value,
                      durationUnit: "Custom",
                    })
                  }
                />
              </label>
              <label>
                Timing / instructions
                <input
                  value={i.customInstructions}
                  onChange={(e) =>
                    update(i.id, { customInstructions: e.target.value })
                  }
                />
              </label>
              {stock && choice && (
                <label>
                  Give qty · {stock.unit}
                  <input
                    type="number"
                    step=".001"
                    min="0.001"
                    placeholder="Rx only"
                    value={i.quantity ?? ""}
                    onChange={(e) => give(i.id, e.target.value, stock.price)}
                  />
                  <small
                    className={
                      choice.qty <= stock.min
                        ? "text-amber-800"
                        : "text-emerald-800"
                    }
                  >
                    Stock {choice.qty} · {money(stock.price)} each
                  </small>
                </label>
              )}
              <label>
                Charge (₹)
                <span className="sr-only"> · Medicine {index + 1}</span>
                <input
                  type="number"
                  min="0"
                  step=".01"
                  placeholder="0"
                  value={prices[i.id] ?? ""}
                  onChange={(e) =>
                    setPrices({ ...prices, [i.id]: e.target.value })
                  }
                />
              </label>
              <div className="self-end">
                <button
                  type="button"
                  aria-label={"Remove medicine " + (index + 1)}
                  title="Remove medicine"
                  onClick={() => set(items.filter((m) => m.id !== i.id))}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            </div>
          );
        })}
      </section>
      <section>
        <div className="visit-total">
          {freeVisit ? (
            <p>No charge · ₹0</p>
          ) : existingBill ? (
            <p>
              <span title={existingBill.invoiceNumber}>
                Case fee · ₹{existingBill.netInvoiceValuePaise / 100} ·{" "}
                {existingBill.balanceDuePaise ? "Pending" : "Paid"}
              </span>
            </p>
          ) : (
            <label>
              Consultation fee (₹)
              <input
                required
                name="fee"
                type="number"
                min="0"
                step=".01"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
              />
            </label>
          )}
          <span>
            Medicines{" "}
            <b>
              {money(charges.reduce((sum, i) => sum + i.unitPricePaise, 0))}
            </b>
          </span>
          {total.taxPaise > 0 && <span>Tax {money(total.taxPaise)}</span>}
          {!!existingBill?.balanceDuePaise && (
            <span>Case due {money(existingBill.balanceDuePaise)}</span>
          )}
          <strong className="text-lg">Due now {money(due)}</strong>
          {due > 0 && (
            <label>
              Payment status
              <select
                value={payment}
                onChange={(e) => setPayment(e.target.value)}
              >
                <option value="Pending">Pending · Collect later</option>
                {prefs.enabledPaymentMethods
                  .filter((m) => m === "Cash" || m === "UPI")
                  .map((m) => (
                    <option key={m} value={m}>
                      Paid · {m}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button value="draft" disabled={busy}>
            Save draft
          </button>
          <button value="print" disabled={busy}>
            Save & print
          </button>
          <button className="primary" value="finish" disabled={busy}>
            Save visit
          </button>
        </footer>
      </section>
    </form>
  );
}
