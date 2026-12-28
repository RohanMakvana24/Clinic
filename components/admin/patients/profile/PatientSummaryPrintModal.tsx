"use client";

import { Printer } from "lucide-react";
import { useEffect } from "react";
import { Button, Modal } from "@/components/admin/ui";
import { formatDate, formatINR, formatTime } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import type {
  Appointment,
  CasePaper,
  Patient,
  Prescription,
  VitalRecord,
} from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";

type PatientSummaryPrintModalProps = {
  patient: Patient;
  casePapers: CasePaper[];
  prescriptions: Prescription[];
  upcomingAppointments: Appointment[];
  latestVital: VitalRecord | null;
  totalVisits: number;
  totalPaid: number;
  outstandingBalance: number;
  onClose: () => void;
};

export function PatientSummaryPrintModal({
  patient,
  casePapers,
  prescriptions,
  upcomingAppointments,
  latestVital,
  totalVisits,
  totalPaid,
  outstandingBalance,
  onClose,
}: PatientSummaryPrintModalProps) {
  useEffect(() => {
    document.body.classList.add("admin-printing-receipt");
    return () => {
      document.body.classList.remove("admin-printing-receipt");
    };
  }, []);

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`A4 Patient Summary — ${patient.name}`}
      description="Clean printable clinical summary sheet."
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button size="sm" icon={Printer} onClick={() => window.print()}>
            Print Summary
          </Button>
        </>
      }
    >
      <div className="admin-receipt-print-area space-y-5 rounded-xl border border-[#dfe5e3] bg-white p-6 text-[12.5px] text-[#162123]">
        {/* Clinic Header */}
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#046c4b] pb-3.5">
          <div>
            <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#046c4b]">
              Aastha Homoeopathic Clinic
            </h2>
            <p className="text-[12px] font-medium text-[#475458]">
              {clinic.doctor}, {clinic.degree}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6d7a7d]">{clinic.address}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
              Patient Summary Report
            </p>
            <p className="mt-0.5 font-mono text-[15px] font-bold text-[#046c4b]">
              {patient.id}
            </p>
            <p className="text-[11px] text-[#6d7a7d] tabular-nums">
              Printed {formatDate(new Date().toISOString().slice(0, 10))}
            </p>
          </div>
        </div>

        {/* Demographics */}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg bg-[#fafbfb] p-3.5 sm:grid-cols-4">
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Patient</dt>
            <dd className="font-semibold">{patient.name}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Age / Sex</dt>
            <dd>
              {formatPatientAge(patient.age, patient.ageUnit, patient.ageIsApprox)} ·{" "}
              {patient.gender}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Blood Group</dt>
            <dd className="font-semibold">{patient.bloodGroup}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Mobile</dt>
            <dd className="font-mono">{patient.phone}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Location</dt>
            <dd>
              {patient.area}, {patient.city}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Registered</dt>
            <dd className="tabular-nums">{formatDate(patient.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Total Visits</dt>
            <dd className="font-semibold tabular-nums">{totalVisits}</dd>
          </div>
          <div>
            <dt className="text-[10.5px] uppercase text-[#6d7a7d]">Status</dt>
            <dd className="font-semibold">{patient.status}</dd>
          </div>
        </dl>

        {/* Alerts & Allergies */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[#f5d08a] bg-[#fffbeb] px-3 py-2">
            <span className="font-semibold text-[#92400e]">Allergies: </span>
            <span className="text-[#78350f]">
              {patient.allergies || "None known"}
            </span>
          </div>
          {patient.specialAlerts?.trim() ? (
            <div className="rounded-lg border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2">
              <span className="font-semibold text-[#912018]">Medical Alert: </span>
              <span className="text-[#7a271a]">{patient.specialAlerts}</span>
            </div>
          ) : (
            <div className="rounded-lg border border-[#e5e9ec] bg-white px-3 py-2">
              <span className="font-semibold text-[#475458]">Conditions: </span>
              <span className="text-[#5c696d]">
                {patient.conditions?.length
                  ? patient.conditions.join(", ")
                  : "None recorded"}
              </span>
            </div>
          )}
        </div>

        {/* Latest Vitals */}
        {latestVital && (
          <section>
            <h3 className="border-b border-[#e5e9ec] pb-1 text-[12px] font-bold uppercase tracking-wide text-[#046c4b]">
              Latest Vitals ({formatDate(latestVital.date)})
            </h3>
            <p className="mt-2 tabular-nums text-[#2c383b]">
              BP:{" "}
              {latestVital.bpSystolic && latestVital.bpDiastolic
                ? `${latestVital.bpSystolic}/${latestVital.bpDiastolic} mmHg`
                : "—"}{" "}
              · Pulse: {latestVital.pulse ? `${latestVital.pulse} bpm` : "—"} · Temp:{" "}
              {latestVital.temperatureF ? `${latestVital.temperatureF}°F` : "—"} ·
              SpO2: {latestVital.spo2 ? `${latestVital.spo2}%` : "—"} · Weight:{" "}
              {latestVital.weightKg ? `${latestVital.weightKg} kg` : "—"} · BMI:{" "}
              {latestVital.bmi ?? "—"} · Sugar:{" "}
              {latestVital.bloodSugar ? `${latestVital.bloodSugar} mg/dL` : "—"}
            </p>
          </section>
        )}

        {/* Recent Cases */}
        <section>
          <h3 className="border-b border-[#e5e9ec] pb-1 text-[12px] font-bold uppercase tracking-wide text-[#046c4b]">
            Recent Case History
          </h3>
          {casePapers.length === 0 ? (
            <p className="mt-2 text-[#6d7a7d]">No case papers recorded.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {casePapers.slice(0, 4).map((c) => (
                <li key={c.id} className="border-l-2 border-[#046c4b]/40 pl-3">
                  <p className="font-semibold">
                    {c.id} — {c.diagnosis}{" "}
                    <span className="font-normal text-[#647175]">
                      ({formatDate(c.date)})
                    </span>
                  </p>
                  <p className="text-[#475458]">
                    {c.chiefComplaint} · Plan: {c.remedyPlan}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Prescriptions */}
        <section>
          <h3 className="border-b border-[#e5e9ec] pb-1 text-[12px] font-bold uppercase tracking-wide text-[#046c4b]">
            Recent Prescriptions
          </h3>
          {prescriptions.length === 0 ? (
            <p className="mt-2 text-[#6d7a7d]">No prescriptions issued.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {prescriptions.slice(0, 4).map((rx) => (
                <li key={rx.id}>
                  <span className="font-mono font-semibold">{rx.id}</span> (
                  {formatDate(rx.date)}):{" "}
                  {rx.items
                    .map((i) => `${i.medicineName} ${i.potency}`)
                    .join(", ")}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming & Billing Footer */}
        <div className="grid grid-cols-1 gap-4 border-t border-[#e5e9ec] pt-3 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase text-[#6d7a7d]">
              Next Appointment
            </p>
            {upcomingAppointments[0] ? (
              <p className="mt-0.5 tabular-nums">
                {formatDate(upcomingAppointments[0].date)} at{" "}
                {formatTime(upcomingAppointments[0].time)} (
                {upcomingAppointments[0].type})
              </p>
            ) : (
              <p className="mt-0.5 text-[#6d7a7d]">None scheduled</p>
            )}
          </div>
          <div className="sm:text-right tabular-nums">
            <p className="text-[11px] font-bold uppercase text-[#6d7a7d]">
              Billing Summary
            </p>
            <p className="mt-0.5">
              Paid: <strong className="text-[#046c4b]">{formatINR(totalPaid)}</strong>{" "}
              · Due:{" "}
              <strong
                className={
                  outstandingBalance > 0 ? "text-[#b42318]" : "text-[#046c4b]"
                }
              >
                {formatINR(outstandingBalance)}
              </strong>
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
