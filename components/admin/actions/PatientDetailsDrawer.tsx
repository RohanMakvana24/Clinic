"use client";

import {
  Activity,
  AlertTriangle,
  CalendarPlus,
  ExternalLink,
  FileText,
  Pill,
  Printer,
  ReceiptText,
  Stethoscope,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  PatientAvatar,
  SideDrawer,
  StatusBadge,
} from "@/components/admin/ui";
import {
  formatDate,
  formatINR,
  formatRelativeTime,
  formatTime,
  toISODate,
} from "@/lib/admin-format";

type PatientDetailsDrawerProps = {
  patientId: string;
  onClose: () => void;
  onBookAppointment: (patientId: string) => void;
  onStartConsultation: (patientId: string) => void;
  onGenerateBill: (patientId: string) => void;
  onPrintPatient?: (patientId: string) => void;
};

export function PatientDetailsDrawer({
  patientId,
  onClose,
  onBookAppointment,
  onStartConsultation,
  onGenerateBill,
  onPrintPatient,
}: PatientDetailsDrawerProps) {
  const { state } = useClinicStore();
  const todayISO = toISODate(new Date());

  const patient = useMemo(
    () => state?.patients.find((p) => p.id === patientId) ?? null,
    [state, patientId],
  );

  const details = useMemo(() => {
    if (!state || !patient) return null;
    const upcomingAppointments = state.appointments
      .filter(
        (a) =>
          a.patientId === patient.id &&
          a.date >= todayISO &&
          a.status !== "Cancelled" &&
          a.status !== "Completed",
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
      .slice(0, 4);

    const casePapers = state.casePapers
      .filter((c) => c.patientId === patient.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);

    const prescriptions = state.prescriptions
      .filter((r) => r.patientId === patient.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3);

    const outstandingBalance = state.invoices
      .filter((i) => i.patientId === patient.id && i.balanceDue > 0)
      .reduce((sum, i) => sum + i.balanceDue, 0);

    const openInvoicesCount = state.invoices.filter(
      (i) => i.patientId === patient.id && i.balanceDue > 0,
    ).length;

    const recentActivity = state.activityLogs
      .filter(
        (log) =>
          log.entityId === patient.id ||
          log.details.toLowerCase().includes(patient.name.toLowerCase()) ||
          log.details.includes(patient.id),
      )
      .slice(0, 4);

    const lastConsultation = casePapers[0] ?? null;

    return {
      upcomingAppointments,
      casePapers,
      prescriptions,
      outstandingBalance,
      openInvoicesCount,
      recentActivity,
      lastConsultation,
    };
  }, [state, patient, todayISO]);

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title={patient ? patient.name : "Patient Profile"}
      description={patient ? `Patient ID ${patient.id} · ${patient.city}` : undefined}
      widthClass="max-w-[500px]"
      footer={
        patient && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <Link
              href={`/admin/patients/${patient.id}`}
              onClick={onClose}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] transition-colors hover:bg-[#f6f8fa]"
            >
              <span>View Full Profile</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
            <div className="flex items-center gap-2">
              {onPrintPatient && (
                <Button
                  size="sm"
                  icon={Printer}
                  variant="outline"
                  onClick={() => onPrintPatient(patient.id)}
                >
                  Print
                </Button>
              )}
              <Button
                size="sm"
                icon={ReceiptText}
                variant="outline"
                onClick={() => onGenerateBill(patient.id)}
              >
                Bill
              </Button>
            </div>
          </div>
        )
      }
    >
      {!patient || !details ? (
        <p className="py-10 text-center text-[13.5px] text-[#647175]">
          Patient record not found.
        </p>
      ) : (
        <div className="space-y-5">
          {/* Header summary */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-4">
            <div className="flex min-w-0 items-center gap-3">
              <PatientAvatar name={patient.name} src={patient.photoDataUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold text-[#162123]">
                  {patient.name}
                </p>
                <p className="mt-0.5 font-mono text-[12px] text-[#647175] tabular-nums">
                  {patient.id} · {patient.phone}
                </p>
                <p className="mt-0.5 text-[12px] text-[#526063]">
                  {patient.age} {patient.ageUnit === "Months" ? "mos" : "yrs"} · {patient.gender} · Blood {patient.bloodGroup}
                </p>
              </div>
            </div>
            <StatusBadge status={patient.status} />
          </div>

          {/* Primary clinical actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              size="sm"
              icon={CalendarPlus}
              onClick={() => onBookAppointment(patient.id)}
              className="w-full"
            >
              Book Appointment
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={Stethoscope}
              onClick={() => onStartConsultation(patient.id)}
              className="w-full"
            >
              Start Consultation
            </Button>
          </div>

          {/* Key metrics strip */}
          <dl className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[#eef1f3] bg-white p-3">
              <dt className="text-[11px] font-medium text-[#6d7a7d]">Last Visit</dt>
              <dd className="mt-1 text-[12.5px] font-semibold text-[#162123] tabular-nums">
                {formatDate(patient.lastVisit)}
              </dd>
            </div>
            <div className="rounded-xl border border-[#eef1f3] bg-white p-3">
              <dt className="text-[11px] font-medium text-[#6d7a7d]">Total Visits</dt>
              <dd className="mt-1 text-[14px] font-semibold text-[#162123] tabular-nums">
                {patient.totalVisits}
              </dd>
            </div>
            <div
              className={`rounded-xl border p-3 ${
                details.outstandingBalance > 0
                  ? "border-[#f2dede] bg-[#fef7f6]"
                  : "border-[#cde3d9] bg-[#edf6f2]"
              }`}
            >
              <dt className="text-[11px] font-medium text-[#5c696d]">Outstanding</dt>
              <dd
                className={`mt-1 text-[13.5px] font-semibold tabular-nums ${
                  details.outstandingBalance > 0
                    ? "text-[#b42318]"
                    : "text-[#046c4b]"
                }`}
              >
                {formatINR(details.outstandingBalance)}
              </dd>
            </div>
          </dl>

          {/* Special medical alert banner */}
          {patient.specialAlerts?.trim() && (
            <div
              role="alert"
              className="rounded-xl border border-[#f5c2c0] bg-[#fef3f2] px-4 py-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-[#b42318]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[11.5px] font-semibold text-[#912018]">
                    Special Medical Alert
                  </p>
                  <p className="mt-0.5 text-[13px] font-medium text-[#7a271a]">
                    {patient.specialAlerts}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Allergies highlight */}
          <div className="rounded-xl border border-[#f5d08a] bg-[#fffbeb] px-4 py-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-[#d97706]"
                aria-hidden="true"
              />
              <div>
                <p className="text-[11.5px] font-semibold text-[#92400e]">Allergies</p>
                <p className="mt-0.5 text-[13px] text-[#78350f]">
                  {patient.allergies || "None known"}
                </p>
                {patient.conditions && patient.conditions.length > 0 && (
                  <p className="mt-1.5 text-[12px] text-[#92400e]">
                    Conditions: <span className="font-medium">{patient.conditions.join(", ")}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Address & Notes */}
          <div className="space-y-2 border-t border-[#eef1f3] pt-4 text-[13px]">
            <div className="flex justify-between gap-4">
              <span className="text-[#6d7a7d]">Location</span>
              <span className="text-right font-medium text-[#162123]">
                {patient.area}, {patient.city}
              </span>
            </div>
            {patient.dob && (
              <div className="flex justify-between gap-4">
                <span className="text-[#6d7a7d]">Date of Birth</span>
                <span className="font-medium text-[#162123] tabular-nums">
                  {formatDate(patient.dob)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-[#6d7a7d]">Registered</span>
              <span className="font-medium text-[#162123] tabular-nums">
                {formatDate(patient.createdAt)}
              </span>
            </div>
            {patient.medicalNotes && (
              <div className="pt-2">
                <p className="text-[12px] font-medium text-[#6d7a7d]">Clinical Notes</p>
                <p className="mt-1 rounded-lg bg-[#f6f8fa] px-3 py-2 text-[12.5px] leading-[1.5] text-[#2c383b]">
                  {patient.medicalNotes}
                </p>
              </div>
            )}
          </div>

          {/* Medical History Summary */}
          <div className="border-t border-[#eef1f3] pt-4">
            <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
              <FileText className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>Medical History Summary</span>
            </h3>
            {details.casePapers.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6d7a7d]">
                No case papers recorded yet for this patient.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {details.casePapers.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[#162123]">
                        {c.diagnosis}
                      </span>
                      <span className="font-mono text-[11px] text-[#6d7a7d] tabular-nums">
                        {formatDate(c.date)}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#526063]">
                      {c.chiefComplaint}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Upcoming Appointments */}
          <div className="border-t border-[#eef1f3] pt-4">
            <h3 className="text-[13px] font-semibold text-[#162123]">
              Upcoming Appointments
            </h3>
            {details.upcomingAppointments.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6d7a7d]">
                No upcoming appointments scheduled.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {details.upcomingAppointments.map((appt) => (
                  <li
                    key={appt.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#eef1f3] px-3 py-2.5 text-[12.5px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#162123]">
                        {appt.type}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#647175] tabular-nums">
                        {formatDate(appt.date)} · {formatTime(appt.time)}
                      </p>
                    </div>
                    <StatusBadge status={appt.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent Prescriptions */}
          <div className="border-t border-[#eef1f3] pt-4">
            <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
              <Pill className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>Recent Prescriptions</span>
            </h3>
            {details.prescriptions.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6d7a7d]">
                No prescriptions issued yet.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {details.prescriptions.map((rx) => (
                  <li
                    key={rx.id}
                    className="rounded-xl border border-[#eef1f3] px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#046c4b]">
                        {rx.id}
                      </span>
                      <StatusBadge status={rx.status} />
                    </div>
                    <p className="mt-1 text-[12px] text-[#2c383b]">
                      {rx.items
                        .map((item) => `${item.medicineName} ${item.potency}`)
                        .join(", ")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* Last Consultation summary */}
          {details.lastConsultation && (
            <div className="border-t border-[#eef1f3] pt-4">
              <h3 className="text-[13px] font-semibold text-[#162123]">
                Last Consultation
              </h3>
              <div className="mt-2 rounded-xl border border-[#d6e7df] bg-[#f7fbf9] p-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#046c4b]">
                    {details.lastConsultation.diagnosis}
                  </span>
                  <span className="font-mono text-[11px] text-[#526063] tabular-nums">
                    {formatDate(details.lastConsultation.date)}
                  </span>
                </div>
                <p className="mt-1 text-[#2c383b]">
                  {details.lastConsultation.chiefComplaint}
                </p>
                {details.lastConsultation.remedyPlan && (
                  <p className="mt-1 text-[11.5px] text-[#526063]">
                    Plan: {details.lastConsultation.remedyPlan}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Recent Activity */}
          <div className="border-t border-[#eef1f3] pt-4">
            <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#162123]">
              <Activity className="size-4 text-[#046c4b]" aria-hidden="true" />
              <span>Recent Activity</span>
            </h3>
            {details.recentActivity.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[#6d7a7d]">
                No recent logged events for this patient yet.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {details.recentActivity.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-start justify-between gap-2 rounded-lg bg-[#fafbfb] px-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#162123]">{log.action}</p>
                      <p className="truncate text-[#526063]">{log.details}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#7a878a] tabular-nums">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </SideDrawer>
  );
}
