import Link from "next/link";
import type { ReactNode } from "react";
import type { ClinicStoreState, Patient } from "@/lib/admin-types";
import { money } from "@/lib/admin-pharmacy";
import { Dialog } from "../pharmacy/Controls";

const date = (value?: string) =>
  value
    ? new Date(value + "T00:00:00Z").toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
export function PatientList({
  patients,
  search,
  view,
  open,
  create,
  hasQuery,
}: {
  patients: Patient[];
  search: ReactNode;
  view: (id: string) => void;
  open: (p: Patient) => void;
  create: () => void;
  hasQuery: boolean;
}) {
  return (
    <section className="patient-list">
      <header>
        <div>
          <h2>Patient directory</h2>
          <small>
            {patients.length} {hasQuery ? "matching" : "active"}{" "}
            {patients.length === 1 ? "patient" : "patients"}
          </small>
        </div>
        {search}
      </header>
      {patients.length ? (
        <div className="patient-grid">
          <div className="patient-grid-head" aria-hidden="true">
            <span>Patient</span>
            <span>Contact</span>
            <span>Last visit</span>
            <span>Actions</span>
          </div>
          {patients.map((p) => (
            <div className="patient-grid-row" key={p.id}>
              <div className="patient-identity">
                <span className="patient-avatar" aria-hidden="true">
                  {initials(p.name)}
                </span>
                <div>
                  <b>{p.name}</b>
                  <small>
                    {p.id} · {p.age} {p.ageUnit?.toLowerCase() ?? "years"} ·{" "}
                    {p.gender}
                  </small>
                </div>
              </div>
              <div>
                <b>{p.phone || "—"}</b>
                <small>{[p.area, p.city].filter(Boolean).join(", ")}</small>
              </div>
              <div>{p.totalVisits ? date(p.lastVisit) : "—"}</div>
              <div className="ph-actions">
                <button
                  onClick={() => view(p.id)}
                  aria-label={"View patient " + p.name}
                >
                  View
                </button>
                <button className="primary" onClick={() => open(p)}>
                  Open case
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="patient-empty">
          <h3>{hasQuery ? "No matching patients" : "No patients yet"}</h3>
          <p>
            {hasQuery
              ? "Try a name, mobile number, patient ID or case number."
              : "Create a case to add the first patient to the directory."}
          </p>
          {!hasQuery && (
            <button className="primary" onClick={create}>
              New case
            </button>
          )}
        </div>
      )}
    </section>
  );
}
export function PatientRecord({
  state: s,
  p,
  nurse,
  close,
  open,
  bill,
  print,
}: {
  state: ClinicStoreState;
  p: Patient;
  nurse: boolean;
  close: () => void;
  open: () => void;
  bill: () => void;
  print: (id: string) => void;
}) {
  const visits = (s.consultationVisits ?? [])
    .filter((v) => v.patientId === p.id)
    .sort(
      (a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time),
    );
  const rx = (s.digitalPrescriptions ?? []).filter(
    (r) => r.patientId === p.id && ["Finalized", "Revised"].includes(r.status),
  );
  const due = (s.billingInvoices ?? [])
    .filter(
      (i) =>
        i.patientId === p.id &&
        ["Issued", "Adjusted"].includes(i.lifecycleStatus),
    )
    .reduce((n, i) => n + i.balanceDuePaise, 0);
  const follow = s.followUps
    .filter(
      (f) =>
        f.patientId === p.id && !["Completed", "Cancelled"].includes(f.status),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const details = [
    ["Mobile", p.phone],
    ["Email", p.email],
    [
      "Address",
      [
        ...new Set([p.addressLine, p.area, p.city, p.pinCode].filter(Boolean)),
      ].join(", "),
    ],
    ["Registered", date(p.createdAt)],
  ];
  return (
    <Dialog title="Patient profile" close={close}>
      <div className="patient-profile">
        <div className="patient-identity">
          <span className="patient-avatar" aria-hidden="true">
            {initials(p.name)}
          </span>
          <div>
            <h3>{p.name}</h3>
            <small>
              {p.id} · {p.age} {p.ageUnit?.toLowerCase() ?? "years"} ·{" "}
              {p.gender} · {p.status}
            </small>
          </div>
        </div>
        <div className="patient-summary">
          <div>
            <small>Recorded visits</small>
            <b>{visits.length}</b>
          </div>
          <div>
            <small>Next follow-up</small>
            <b>{date(follow?.dueDate)}</b>
          </div>
          <div>
            <small>Outstanding</small>
            <b>{money(due)}</b>
          </div>
        </div>
        <dl className="patient-contact">
          {details
            .filter(([, v]) => v)
            .map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
        {!nurse && (
          <p className="patient-allergies">
            <strong>Allergies</strong> · {p.allergies || "Not recorded"}
            {p.bloodGroup !== "Unknown" && " · Blood group " + p.bloodGroup}
          </p>
        )}
        <h3>Visit history</h3>
        {!visits.length && <p>No visits recorded yet.</p>}
        {visits.map((v) => (
          <div className="patient-visit" key={v.id}>
            <div>
              <b>{date(v.date)}</b>
              <small>
                {v.caseNumber} · Visit {v.visitNumber} · {v.status}
              </small>
              {!nurse &&
                (v.chiefComplaints[0]?.complaint ||
                  v.clinicalAssessment.provisionalDiagnosis) && (
                  <p>
                    {[
                      v.chiefComplaints[0]?.complaint,
                      v.clinicalAssessment.provisionalDiagnosis,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
            </div>
            <div className="ph-actions">
              <button onClick={() => print(v.id)}>Case paper</button>
              {!nurse &&
                rx
                  .filter((r) => r.visitId === v.id)
                  .map((r) => (
                    <Link
                      key={r.id}
                      href={"/admin/prescriptions/" + r.id + "/print"}
                    >
                      Prescription
                    </Link>
                  ))}
            </div>
          </div>
        ))}
      </div>
      <footer>
        <button onClick={bill}>Create bill</button>
        <button className="primary" onClick={open}>
          Open case
        </button>
      </footer>
    </Dialog>
  );
}
