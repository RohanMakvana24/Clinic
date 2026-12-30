import { useState, type FormEvent } from "react";
import type {
  ClinicStoreState as Store,
  Patient,
  Appointment,
} from "@/lib/admin-types";
import { clinicActions as actions, saveVisitTogether } from "@/lib/admin-store";
import { getKolkataHHMM, getKolkataDateISO } from "@/lib/admin-queue";
import { getSessionFromTime } from "@/lib/admin-appointments";
import { maskIndianMobile } from "@/lib/admin-patient-draft";
import { money, paise } from "@/lib/admin-pharmacy";
import { Dialog, Paper } from "../pharmacy/Controls";
import { caseTerms } from "@/lib/simple-clinic";
import { ClinicLogoMark } from "../print/PrintPrimitives";
import styles from "./CaseSlip.module.css";
import { issueFee } from "./Bills";

export type Intake = {
  preferredCase?: string;
  patient?: Patient;
  appointment?: Appointment;
};
export function CaseEntry({
  state: s,
  entry: { patient: p, appointment: a, preferredCase },
  close,
  direct,
  saved,
}: {
  state: Store;
  entry: Intake;
  close: () => void;
  direct: boolean;
  saved: (id: string) => void;
}) {
  const cases = (s.clinicalCases ?? []).filter(
    (c) => c.patientId === p?.id && !["Archived", "Closed"].includes(c.status),
  );
  const [caseId, choose] = useState(
    cases.find(
      (c) => c.caseNumber.toLowerCase() === preferredCase?.toLowerCase(),
    )?.id ??
      (a?.type === "New Consultation" || cases.length > 1
        ? ""
        : (cases[0]?.id ?? "")),
  );
  const [error, fail] = useState("");
  const rate = s.billingServices?.find(
    (x) => x.status === "Active" && x.isDefaultNewConsultation,
  );
  const today = getKolkataDateISO();
  const selected = cases.find((c) => c.id === caseId);
  const full = rate?.defaultChargePaise ?? 0;
  const terms = caseTerms(
    selected?.firstConsultationDate,
    today,
    s.caseValidityDays ?? 7,
    full,
  );
  const due =
    s.billingInvoices?.reduce(
      (sum, i) =>
        i.patientId === p?.id &&
        !["Draft", "Cancelled"].includes(i.lifecycleStatus)
          ? sum + i.balanceDuePaise
          : sum,
      0,
    ) ?? 0;
  const [custom, setCustom] = useState<string>();
  const fee =
    custom ?? (caseId ? String(terms.fee / 100) : String(a?.fee ?? full / 100));
  const free = Number(fee) === 0;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const read = (key: string) => String(data.get(key) ?? "").trim();
    try {
      if (!read("fee")) throw Error("Enter the case fee.");
      const amount = paise(read("fee")),
        method = read("payment");
      const name = read("name"),
        phone = maskIndianMobile(read("phone")),
        area = read("area");
      if (!p && (!name || !area)) throw Error("Enter a name and address.");
      let id = "";
      saveVisitTogether((current) => {
        if (getKolkataDateISO() !== today)
          throw Error("The clinic date changed. Reopen the form.");
        if (
          !p &&
          current.patients.some(
            (x) =>
              x.name.toLowerCase() === name.toLowerCase() && x.phone === phone,
          )
        )
          throw Error(
            "Matching patient found. Search Patients and open their case.",
          );
        const patient =
          p ??
          actions.createPatient({
            name,
            phone,
            age: Number(read("age")),
            gender: read("gender") as Patient["gender"],
            area,
            city: "Rajkot",
            status: "Active",
            allergies: "",
            bloodGroup: "Unknown",
            createdAt: today,
          });
        if (
          p &&
          !current.patients.some((x) => x.id === p.id && x.status === "Active")
        )
          throw Error("Patient no longer active.");
        if (
          a &&
          !current.appointments.some(
            (x) =>
              x.id === a.id &&
              x.patientId === patient.id &&
              x.date === today &&
              ["Scheduled", "Confirmed", "Checked In"].includes(x.status),
          )
        )
          throw Error("Check the appointment status before continuing.");
        if (
          a &&
          current.billingInvoices?.some(
            (i) =>
              i.appointmentId === a.id && i.lifecycleStatus !== "Cancelled",
          )
        )
          throw Error(
            "Appointment already billed. Check Billing before proceeding.",
          );
        if (current.caseValidityDays !== s.caseValidityDays)
          throw Error("Case validity changed. Reopen the form.");
        if (
          direct &&
          current.queueTokens.some(
            (t) => t.status === "In Consultation" && t.dateISO === today,
          )
        )
          throw Error("Finish the open consultation first.");
        const time = getKolkataHHMM();
        const token = actions.createQueueToken({
          patientId: patient.id,
          patientName: patient.name,
          appointmentId: a?.id,
          checkedInAt: time,
          session: getSessionFromTime(time),
          priority: caseId ? "Follow-up" : "Normal",
          visitType: caseId ? "Follow-up" : "New Consultation",
          status: direct ? "In Consultation" : "Waiting",
        });
        if (current.queueTokens.some((t) => t.id === token.id))
          throw Error("Already checked in. Open Live Queue.");

        const links = { queueTokenId: token.id, appointmentId: a?.id };
        if (
          caseId &&
          !current.clinicalCases?.some(
            (c) =>
              c.id === caseId &&
              c.patientId === patient.id &&
              !["Archived", "Closed"].includes(c.status),
          )
        )
          throw Error("Choose an active case.");
        const visit = caseId
          ? actions.startFollowUpVisit({ ...links, caseId, time })
          : actions.createClinicalCaseWithVisit({
              ...links,
              patientId: patient.id,
              mode: "Quick OPD Case",
              category: "General",
              date: today,
              time,
            }).visit;
        if (visit.queueTokenId !== token.id)
          throw Error("This appointment already has a case.");
        id = visit.id;
        if (amount === 0) {
          actions.saveConsultationVisit({
            ...visit,
            additionalFieldValues: {
              ...visit.additionalFieldValues,
              simpleFee: "0",
            },
          });
          return;
        }
        const invoice = issueFee(
          patient.id,
          amount,
          caseId ? "Follow-up" : "New case",
          { visitId: id, caseId: visit.caseId, appointmentId: a?.id },
        );
        if (method === "Cash" || method === "UPI") {
          const result = actions.recordBillingPayment({
            patientId: patient.id,
            date: today,
            status: "Successful",
            components: [
              {
                method,
                amountPaise: amount,
                tenderedPaise: method === "Cash" ? amount : undefined,
              },
            ],
            allocations: [
              {
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoiceNumber,
                amountPaise: amount,
              },
            ],
          });
          if (!result.ok) throw Error(result.error);
        }
      });
      saved(id);
    } catch (err) {
      fail((err as Error).message);
    }
  }
  return (
    <Dialog title={p ? "Open case" : "New patient & case"} close={close}>
      <form onSubmit={submit}>
        <p>
          {today} · {a ? "Appointment" : "Walk-in"}
        </p>
        {p && (
          <p>
            <b>
              {p.name} · {p.id}
            </b>
            <br />
            {p.age} {p.ageUnit ?? "years"} · {p.gender} · {p.phone} · {p.area}
          </p>
        )}
        <div className="ph-fields">
          {!p && (
            <>
              <label>
                Patient name
                <input
                  name="name"
                  autoComplete="off"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Mobile number
                <input
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  placeholder="10 digits"
                  required
                />
              </label>
              <label>
                Age (years)
                <input name="age" type="number" min="0" max="120" required />
              </label>
              <label>
                Gender
                <select name="gender" required defaultValue="">
                  <option value="">Select</option>
                  <option>Female</option>
                  <option>Male</option>
                  <option>Other</option>
                </select>
              </label>
              <label className="col-span-full">
                Address
                <input name="area" required maxLength={200} />
              </label>
            </>
          )}
          {p && (
            <label className="col-span-full">
              Case
              <select
                value={caseId}
                onChange={(e) => {
                  choose(e.target.value);
                  setCustom(undefined);
                }}
              >
                <option value="">New case</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    Follow-up · {c.caseNumber} · {c.latestConsultationDate}
                  </option>
                ))}
              </select>
            </label>
          )}
          {p && (
            <div className="col-span-full rounded-lg bg-emerald-50 p-3">
              {selected && (
                <p>
                  <b>
                    {terms.valid ? "Valid · Half fee" : "Expired · Full fee"}
                  </b>{" "}
                  · Valid through {terms.through}
                </p>
              )}
              <p>
                Previous dues {money(due)} · Today{" "}
                {money(Math.round(Number(fee) * 100) || 0)}
              </p>
            </div>
          )}
          <label>
            Case fee (₹)
            <input
              name="fee"
              required
              type="number"
              min="0"
              step=".01"
              value={fee}
              onChange={(e) => setCustom(e.target.value)}
            />
          </label>
          {!free && (
            <label key={caseId}>
              Payment
              <select name="payment" required defaultValue="">
                <option value="">Select</option>
                <option>Cash</option>
                <option>UPI</option>
                <option>Pending</option>
              </select>
            </label>
          )}
        </div>
        {error && (
          <p className="text-red-700" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary">
            {direct ? "Open consultation" : "Save & print case paper"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}

export function CasePrint({
  state: s,
  id,
  close,
}: {
  state: Store;
  id: string;
  close: () => void;
}) {
  const v = s.consultationVisits?.find((x) => x.id === id);
  const p = s.patients.find((x) => x.id === v?.patientId);

  const bill = s.billingInvoices?.find(
    (i) => i.visitId === id && i.lifecycleStatus !== "Cancelled",
  );
  const methods = s.billingPayments
    ?.filter(
      (x) =>
        x.status === "Successful" &&
        x.allocations.some((a) => a.invoiceId === bill?.id),
    )
    .flatMap((x) => x.components.map((c) => c.method));
  if (!p || !v) return null;
  const clinicalCase = s.clinicalCases?.find((c) => c.id === v.caseId);
  const { through } = caseTerms(
    clinicalCase?.firstConsultationDate,
    v.date,
    s.caseValidityDays ?? 7,
    0,
  );
  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const free = !bill && v.additionalFieldValues?.simpleFee === "0";
  const paidBy = [...new Set(methods)].join(" + ");
  const fields = [
    ["Patient ID", p.id],
    [
      "Age / Gender",
      [p.age + " " + (p.ageUnit ?? "years"), p.gender].join(" · "),
    ],
    ["Mobile", p.phone],
    ["Address", [p.area, p.city].filter(Boolean).join(", ")],
  ];
  return (
    <Paper
      title="Case paper"
      close={close}
      letterhead={
        <div className={styles.header}>
          <ClinicLogoMark size={42} />
          <div>
            <b>{s.doctor.clinicName || "Aastha Clinic"}</b>
            <div>
              {s.doctor.name} · {s.doctor.degree}
            </div>
          </div>
          <span>Case paper</span>
        </div>
      }
    >
      <div className={styles.slip}>
        <div className={styles.row}>
          <div>
            <small>Case number</small>
            <b>{v.caseNumber}</b>
          </div>
          <div>
            <small>Visit date</small>
            <b>{formatDate(v.date)}</b>
          </div>
        </div>
        <div className={styles.patient}>
          <small>Patient name</small>
          <b>{p.name}</b>
          <dl>
            {fields.map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={styles.row}>
          <div>
            <small>Visit {v.visitNumber}</small>
            <b>{v.visitType}</b>
          </div>
          {through && (
            <div>
              <small>Case valid through</small>
              <b>{formatDate(through)}</b>
            </div>
          )}
        </div>
        {(bill || free) && (
          <div className={styles.fee}>
            <div>
              <small>{bill?.invoiceNumber ?? "Case fee"}</small>
              <b>
                {free
                  ? "No charge"
                  : [
                      paidBy,
                      bill?.balanceDuePaise
                        ? "Pending " + money(bill.balanceDuePaise)
                        : "Paid",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
              </b>
            </div>
            <strong>{money(bill?.netInvoiceValuePaise ?? 0)}</strong>
          </div>
        )}
        <div className={styles.note}>
          Please bring this slip on your next visit.
        </div>
      </div>
    </Paper>
  );
}
