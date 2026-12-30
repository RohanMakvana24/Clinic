import { useState, type FormEvent } from "react";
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
import { clinicDay, paise } from "@/lib/admin-pharmacy";
import { useAdminActions } from "../actions/AdminActionsProvider";
import { issueFee } from "./Bills";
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
      <p>
        {p.age} years · {p.gender} · {p.id}
      </p>
      <b className="text-amber-900">
        Allergies · {p.allergies || "Not recorded"}
      </b>
      <details className="mt-3">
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
}: Props & { token: QueueToken }) {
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
      i.lifecycleStatus !== "Cancelled" &&
      ((!!visit && i.visitId === visit.id) ||
        (!!appt && i.appointmentId === appt.id)),
  );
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
      const amount = existingBill ? 0 : paise(value("fee"));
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
            simpleFee: value("fee"),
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
            actions.finalizeDigitalRx(rx);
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
        if (amount)
          issueFee(p.id, amount, "Consultation", {
            appointmentId: t.appointmentId,
            caseId: v.caseId,
            visitId: v.id,
            prescriptionId: rxId || undefined,
          });
      });
      notify(
        finish
          ? amount
            ? "Visit completed. Payment is ready in Billing."
            : "Visit completed."
          : "Draft saved.",
      );
      if (finish)
        router.push(
          print ? "/admin/prescriptions/" + rxId + "/print" : "/admin/queue",
        );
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
    <form onSubmit={submit}>
      <section>
        <h2>
          #{t.tokenNumber} · {p.name}
        </h2>
        <History state={s} patient={p} />
      </section>
      <section>
        <h2>Visit notes</h2>
        <div className="ph-fields">
          <label>
            Current problem
            <textarea
              name="complaint"
              defaultValue={
                visit?.chiefComplaints[0]?.complaint ?? appt?.reason
              }
            />
          </label>
          <label>
            Diagnosis
            <textarea
              name="diagnosis"
              defaultValue={visit?.clinicalAssessment.provisionalDiagnosis}
            />
          </label>
          <label className="col-span-full">
            Private doctor notes
            <textarea name="notes" defaultValue={visit?.internalNotes.text} />
          </label>
        </div>
      </section>
      <section>
        <header>
          <h2>Prescription</h2>
          <button type="button" onClick={() => set([...items, blank()])}>
            + Add medicine
          </button>
        </header>
        {items.map((i, index) => (
          <div className="ph-fields border-t border-slate-100 pt-3" key={i.id}>
            <label>
              Medicine {index + 1}
              <input
                list="medicine-names"
                value={i.medicineName}
                onChange={(e) =>
                  update(i.id, {
                    medicineName: e.target.value,
                    medicineId: s.medicineCatalog?.find(
                      (m) => m.name === e.target.value,
                    )?.id,
                  })
                }
              />
            </label>
            <label>
              Strength / potency
              <input
                value={i.strengthOrPotency}
                onChange={(e) =>
                  update(i.id, { strengthOrPotency: e.target.value })
                }
              />
            </label>
            <label>
              Dosage with unit
              <input
                value={i.dosageAmount}
                onChange={(e) => update(i.id, { dosageAmount: e.target.value })}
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
              Timing & instructions
              <input
                value={i.customInstructions}
                onChange={(e) =>
                  update(i.id, { customInstructions: e.target.value })
                }
              />
            </label>
            <div className="self-end">
              <button
                type="button"
                onClick={() => set(items.filter((m) => m.id !== i.id))}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <datalist id="medicine-names">
          {s.medicineCatalog
            ?.filter((m) => !m.archived)
            .map((m) => (
              <option value={m.name} key={m.id} />
            ))}
        </datalist>
      </section>
      <section>
        <div className="ph-fields">
          <label>
            Follow-up date
            <input
              type="date"
              min={today}
              name="follow"
              defaultValue={visit?.followUpPlan.date}
            />
          </label>
          {existingBill ? (
            <p>Already billed · {existingBill.invoiceNumber}</p>
          ) : (
            <label>
              Consultation fee (₹)
              <input
                required
                name="fee"
                type="number"
                min="0"
                step=".01"
                defaultValue={
                  visit?.additionalFieldValues?.simpleFee ??
                  appt?.fee ??
                  (rate?.defaultChargePaise ?? 0) / 100
                }
              />
            </label>
          )}
        </div>
        {!existingBill && (
          <small>
            Completing the visit sends the fee to Billing for collection. Enter
            zero for a free visit.
          </small>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button value="draft" disabled={busy}>
            Save draft
          </button>
          <button value="print" disabled={busy}>
            Complete & print
          </button>
          <button className="primary" value="finish" disabled={busy}>
            Complete consultation
          </button>
        </footer>
      </section>
    </form>
  );
}
