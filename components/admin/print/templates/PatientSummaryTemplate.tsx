"use client";

import { formatDate, formatINR, formatTime } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import type {
  CasePaper,
  DoctorNote,
  FollowUp,
  Invoice,
  Patient,
  PatientDocument,
  Prescription,
  VitalRecord,
} from "@/lib/admin-types";
import {
  ClinicLetterhead,
  PrintFooter,
  SignatureBlock,
} from "../PrintPrimitives";

function Section({
  title,
  mono,
  children,
}: {
  title: string;
  mono: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="print-avoid-break space-y-1.5">
      <h3
        className="border-b pb-1 text-[10px] font-bold uppercase tracking-wider"
        style={{
          borderColor: mono ? "#333333" : "#cfe0d9",
          color: mono ? "#111111" : "#046c4b",
        }}
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

export function PatientSummaryTemplate({
  patient,
  casePapers,
  prescriptions,
  vitals,
  labReports,
  followUps,
  invoices,
  doctorNotes,
  config,
}: {
  patient: Patient;
  casePapers: CasePaper[];
  prescriptions: Prescription[];
  vitals: VitalRecord[];
  labReports: PatientDocument[];
  followUps: FollowUp[];
  invoices: Invoice[];
  doctorNotes: DoctorNote[];
  config: PrintTemplateConfig;
}) {
  const sec = config.summarySections;
  const mono = config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";

  const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
  const totalPaid = invoices.reduce((s, i) => s + i.paidAmount, 0);
  const totalDue = invoices.reduce((s, i) => s + i.balanceDue, 0);

  return (
    <div
      className="space-y-4 text-[10.5px] text-[#162123]"
      style={{
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
      }}
    >
      <ClinicLetterhead
        config={config}
        docLabel="Patient Clinical Summary"
        rightSlot={
          <div className="text-right">
            <p className="text-[8px] font-bold uppercase tracking-wider text-[#647175]">
              Patient Summary
            </p>
            <p
              className="font-mono text-[13px] font-bold tabular-nums"
              style={{ color: accent }}
            >
              {patient.id}
            </p>
            <p className="text-[9px] text-[#526063] tabular-nums">
              Printed {formatDate(new Date().toISOString().slice(0, 10))}
            </p>
          </div>
        }
      />

      {sec.personalInfo && (
        <Section title="Personal Information" mono={mono}>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5 rounded border border-[#e5e9ec] bg-[#fafbfb] p-3 sm:grid-cols-4">
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">Patient</dt>
              <dd className="font-semibold">
                {[patient.title, patient.name].filter(Boolean).join(" ")}
              </dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">Age / Gender</dt>
              <dd>
                {formatPatientAge(
                  patient.age,
                  patient.ageUnit,
                  patient.ageIsApprox,
                )}{" "}
                · {patient.gender}
              </dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">Blood Group</dt>
              <dd className="font-semibold">{patient.bloodGroup}</dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">Registered</dt>
              <dd className="tabular-nums">{formatDate(patient.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">Mobile</dt>
              <dd className="font-mono tabular-nums">{patient.phone}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">Address</dt>
              <dd>
                {[patient.addressLine, patient.area, patient.city, patient.state]
                  .filter(Boolean)
                  .join(", ")}
              </dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">Status</dt>
              <dd className="font-medium">{patient.status}</dd>
            </div>
          </dl>
        </Section>
      )}

      {sec.allergies && (
        <Section title="Allergies & Clinical Alerts" mono={mono}>
          <div
            className="rounded border px-3 py-2 text-[10.5px]"
            style={{
              borderColor: mono ? "#444444" : "#f5d08a",
              backgroundColor: mono ? "#f5f5f5" : "#fffbeb",
            }}
          >
            <p>
              <strong>Allergies:</strong> {patient.allergies || "None recorded"}
            </p>
            {patient.specialAlerts && (
              <p className="mt-0.5">
                <strong>Medical Alert:</strong> {patient.specialAlerts}
              </p>
            )}
          </div>
        </Section>
      )}

      {sec.medicalHistory && (
        <Section title="Medical History" mono={mono}>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-1.5">
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">
                Chronic / Existing Conditions
              </dt>
              <dd>
                {patient.conditions && patient.conditions.length > 0
                  ? patient.conditions.join(", ")
                  : "None recorded"}
              </dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">
                Current Medications
              </dt>
              <dd>{patient.currentMedications || "None recorded"}</dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">
                Past Surgeries
              </dt>
              <dd>{patient.previousSurgeries || "None recorded"}</dd>
            </div>
            <div>
              <dt className="text-[8.5px] uppercase text-[#6d7a7d]">
                Family Medical History
              </dt>
              <dd>{patient.familyHistory || "None recorded"}</dd>
            </div>
          </dl>
        </Section>
      )}

      {sec.vitals && (
        <Section title={`Vitals History (${vitals.length})`} mono={mono}>
          {vitals.length === 0 ? (
            <p className="text-[#6d7a7d]">No vitals recorded.</p>
          ) : (
            <table className="w-full border-collapse text-left text-[9.5px]">
              <thead>
                <tr className="border-b border-[#cfd8d5] text-[#526063]">
                  <th className="py-1 pr-2">Date</th>
                  <th className="py-1 pr-2">BP</th>
                  <th className="py-1 pr-2">Pulse</th>
                  <th className="py-1 pr-2">Temp</th>
                  <th className="py-1 pr-2">Weight / BMI</th>
                  <th className="py-1">SpO₂</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f3]">
                {vitals.slice(0, 6).map((v) => (
                  <tr key={v.id}>
                    <td className="py-1 pr-2 tabular-nums">
                      {formatDate(v.date)} {formatTime(v.time)}
                    </td>
                    <td className="py-1 pr-2 tabular-nums">
                      {v.bpSystolic}/{v.bpDiastolic}
                    </td>
                    <td className="py-1 pr-2 tabular-nums">{v.pulse} bpm</td>
                    <td className="py-1 pr-2 tabular-nums">{v.temperatureF}°F</td>
                    <td className="py-1 pr-2 tabular-nums">
                      {v.weightKg} kg{v.bmi ? ` (${v.bmi})` : ""}
                    </td>
                    <td className="py-1 tabular-nums">
                      {v.spo2 ? `${v.spo2}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      )}

      {sec.consultations && (
        <Section title={`Consultation History (${casePapers.length})`} mono={mono}>
          {casePapers.length === 0 ? (
            <p className="text-[#6d7a7d]">No case records logged yet.</p>
          ) : (
            <div className="space-y-1.5">
              {casePapers.slice(0, 8).map((c) => (
                <div
                  key={c.id}
                  className="rounded border border-[#e5e9ec] px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      <span className="font-mono text-[#526063]">{c.id}</span> ·{" "}
                      {c.diagnosis}
                    </span>
                    <span className="tabular-nums text-[#647175]">
                      {formatDate(c.date)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#475458]">
                    Chief Complaint: {c.chiefComplaint}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {sec.prescriptions && (
        <Section title={`Prescriptions (${prescriptions.length})`} mono={mono}>
          {prescriptions.length === 0 ? (
            <p className="text-[#6d7a7d]">No prescriptions issued yet.</p>
          ) : (
            <div className="space-y-1.5">
              {prescriptions.slice(0, 8).map((rx) => (
                <div
                  key={rx.id}
                  className="rounded border border-[#e5e9ec] px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold">{rx.id}</span>
                    <span className="tabular-nums text-[#647175]">
                      {formatDate(rx.date)} · {rx.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#2c383b]">
                    {rx.items
                      .map((it) => `${it.medicineName} ${it.potency} (${it.dosage})`)
                      .join("; ")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {sec.labSummary && (
        <Section title={`Lab Reports Summary (${labReports.length})`} mono={mono}>
          {labReports.length === 0 ? (
            <p className="text-[#6d7a7d]">No lab reports on file.</p>
          ) : (
            <ul className="space-y-1">
              {labReports.map((rep) => (
                <li
                  key={rep.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#f0f3f4] py-1"
                >
                  <span>
                    <strong className="font-medium">{rep.name}</strong>{" "}
                    <span className="text-[#647175]">
                      ({rep.category}
                      {rep.labName ? ` · ${rep.labName}` : ""})
                    </span>
                  </span>
                  <span className="tabular-nums text-[#526063]">
                    {formatDate(rep.date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {sec.followUps && (
        <Section title={`Follow-ups (${followUps.length})`} mono={mono}>
          {followUps.length === 0 ? (
            <p className="text-[#6d7a7d]">No follow-up entries scheduled.</p>
          ) : (
            <ul className="space-y-1">
              {followUps.slice(0, 6).map((fu) => (
                <li
                  key={fu.id}
                  className="flex items-center justify-between gap-2 border-b border-[#f0f3f4] py-1"
                >
                  <span>
                    {fu.purpose}{" "}
                    <span className="text-[#647175]">({fu.status})</span>
                  </span>
                  <span className="tabular-nums text-[#526063]">
                    Due {formatDate(fu.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {sec.billingSummary && (
        <Section title="Billing Summary" mono={mono}>
          <div className="grid grid-cols-3 gap-3 rounded border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-center">
            <div>
              <p className="text-[8.5px] uppercase text-[#6d7a7d]">Total Billed</p>
              <p className="font-mono text-[12px] font-bold tabular-nums">
                {formatINR(totalBilled)}
              </p>
            </div>
            <div>
              <p className="text-[8.5px] uppercase text-[#6d7a7d]">Total Paid</p>
              <p
                className="font-mono text-[12px] font-bold tabular-nums"
                style={{ color: accent }}
              >
                {formatINR(totalPaid)}
              </p>
            </div>
            <div>
              <p className="text-[8.5px] uppercase text-[#6d7a7d]">Balance Due</p>
              <p className="font-mono text-[12px] font-bold tabular-nums">
                {formatINR(totalDue)}
              </p>
            </div>
          </div>
        </Section>
      )}

      {/* Internal notes are excluded by default unless explicitly toggled ON */}
      {sec.internalNotes && (
        <Section title={`Internal Doctor Notes (${doctorNotes.length})`} mono={mono}>
          {doctorNotes.length === 0 ? (
            <p className="text-[#6d7a7d]">No internal notes.</p>
          ) : (
            <ul className="space-y-1">
              {doctorNotes.map((n) => (
                <li
                  key={n.id}
                  className="rounded border border-[#e5e9ec] bg-[#fafbfb] px-2.5 py-1.5"
                >
                  <span className="font-semibold">{n.category}: </span>
                  {n.content}
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <div className="pt-2">
        <SignatureBlock
          labels={[`Doctor Signature (${patient.assignedDoctor || "Dr. Vijay J. Sagar"})`]}
          heightMm={config.signatureSpaceMm}
          monochrome={mono}
        />
      </div>

      <PrintFooter config={config} rightText={patient.id} />
    </div>
  );
}
