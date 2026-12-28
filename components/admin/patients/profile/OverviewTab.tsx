"use client";

import {
  Activity,
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  FileText,
  Globe,
  HeartPulse,
  MapPin,
  Pencil,
  Phone,
  Pill,
  ShieldAlert,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { PatientAvatar, StatusBadge } from "@/components/admin/ui";
import {
  formatDate,
  formatRelativeTime,
  formatTime,
  toISODate,
} from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import type {
  ActivityLog,
  Appointment,
  CasePaper,
  Patient,
  VitalRecord,
} from "@/lib/admin-types";

export type ProfileTabId =
  | "overview"
  | "timeline"
  | "cases"
  | "prescriptions"
  | "appointments"
  | "vitals"
  | "labs"
  | "billing"
  | "followups"
  | "documents"
  | "notes";

type OverviewTabProps = {
  patient: Patient;
  familyMembers: Patient[];
  latestCase: CasePaper | null;
  latestVital: VitalRecord | null;
  upcomingAppointment: Appointment | null;
  recentActivity: ActivityLog[];
  onSwitchTab: (tab: ProfileTabId) => void;
};

function CardHeader({
  icon: Icon,
  title,
  action,
}: {
  icon: typeof User;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-[#eef1f3] px-5 py-3.5">
      <h3 className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em] text-[#162123]">
        <span className="grid size-7 place-items-center rounded-lg bg-[#edf6f2] text-[#046c4b]">
          <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
        </span>
        <span>{title}</span>
      </h3>
      {action}
    </div>
  );
}

function ViewAllButton({ onClick, label = "View All" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-0.5 text-[12px] font-semibold text-[#046c4b] transition-colors hover:text-[#03553b]"
    >
      <span>{label}</span>
      <ChevronRight className="size-3.5" aria-hidden="true" />
    </button>
  );
}

export function OverviewTab({
  patient,
  familyMembers,
  latestCase,
  latestVital,
  upcomingAppointment,
  recentActivity,
  onSwitchTab,
}: OverviewTabProps) {
  const todayISO = toISODate(new Date());
  const fullAddress = [
    patient.addressLine,
    patient.area,
    patient.city,
    patient.district && patient.district !== patient.city ? patient.district : "",
    patient.state,
    patient.pinCode ? `- ${patient.pinCode}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const hasAllergy =
    patient.allergies &&
    patient.allergies.trim().toLowerCase() !== "none known" &&
    patient.allergies.trim().toLowerCase() !== "none";

  const bmiValue =
    latestVital?.bmi ??
    patient.bmi ??
    (latestVital?.heightCm && latestVital?.weightKg
      ? Math.round(
          (latestVital.weightKg /
            ((latestVital.heightCm / 100) * (latestVital.heightCm / 100))) *
            10,
        ) / 10
      : undefined);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* LEFT COLUMN */}
      <div className="space-y-5">
        {/* Personal Information */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader
            icon={User}
            title="Personal Information"
            action={
              <Link
                href={`/admin/patients/${patient.id}/edit`}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-[#046c4b] transition-colors hover:bg-[#edf6f2]"
              >
                <Pencil className="size-3" aria-hidden="true" />
                <span>Edit</span>
              </Link>
            }
          />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 p-5 text-[13px]">
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Full Name</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {[patient.title, patient.name].filter(Boolean).join(" ")}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Age / Gender</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {formatPatientAge(patient.age, patient.ageUnit, patient.ageIsApprox)} ·{" "}
                {patient.gender}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Date of Birth</dt>
              <dd className="mt-0.5 font-medium text-[#162123] tabular-nums">
                {patient.dob ? formatDate(patient.dob) : "Not recorded"}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Blood Group</dt>
              <dd className="mt-0.5 font-semibold text-[#162123]">
                {patient.bloodGroup}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Marital Status</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {patient.maritalStatus || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Occupation</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {patient.occupation || "—"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Contact & Address */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader icon={Phone} title="Contact & Address" />
          <dl className="space-y-3 p-5 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-[#6d7a7d]">Primary Mobile</dt>
              <dd className="font-mono font-medium text-[#162123] tabular-nums">
                {patient.phone}
              </dd>
            </div>
            {patient.alternatePhone && (
              <div className="flex justify-between gap-4">
                <dt className="text-[#6d7a7d]">Alternate Mobile</dt>
                <dd className="font-mono font-medium text-[#162123] tabular-nums">
                  {patient.alternatePhone}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-[#6d7a7d]">Email</dt>
              <dd className="truncate font-medium text-[#162123]">
                {patient.email || "—"}
              </dd>
            </div>
            <div className="border-t border-[#f0f3f4] pt-3">
              <dt className="flex items-center gap-1.5 text-[11.5px] text-[#6d7a7d]">
                <MapPin className="size-3.5 text-[#7a878a]" aria-hidden="true" />
                <span>Residential Address</span>
              </dt>
              <dd className="mt-1 leading-[1.5] text-[#2c383b]">
                {fullAddress || `${patient.area}, ${patient.city}`}
              </dd>
            </div>
          </dl>
        </section>

        {/* Emergency Contact & Family */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader icon={Users} title="Emergency Contact & Family" />
          <div className="space-y-4 p-5 text-[13px]">
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-[11.5px] text-[#6d7a7d]">Guardian</dt>
                <dd className="mt-0.5 font-medium text-[#162123]">
                  {patient.guardianName || "—"}
                  {patient.guardianRelation ? (
                    <span className="text-[#647175]"> ({patient.guardianRelation})</span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#6d7a7d]">Emergency Contact</dt>
                <dd className="mt-0.5 font-medium text-[#162123]">
                  {patient.emergencyName || "—"}
                  {patient.emergencyPhone && (
                    <span className="block font-mono text-[12px] text-[#5c696d]">
                      {patient.emergencyPhone}
                    </span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="border-t border-[#f0f3f4] pt-3.5">
              <p className="text-[11.5px] font-medium text-[#6d7a7d]">
                Linked Family Members
              </p>
              {familyMembers.length === 0 ? (
                <p className="mt-1.5 text-[12.5px] text-[#7a878a]">
                  No family members linked yet. Link profiles from Edit Patient.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {familyMembers.map((member) => (
                    <li key={member.id}>
                      <Link
                        href={`/admin/patients/${member.id}`}
                        className="flex items-center justify-between gap-2.5 rounded-lg border border-[#eef1f3] bg-[#fafbfb] px-3 py-2 transition-colors hover:border-[#b9d4c9] hover:bg-[#edf6f2]/60"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PatientAvatar
                            name={member.name}
                            src={member.photoDataUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#162123]">
                              {member.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#647175]">
                              {member.id} · {member.age}y · {member.gender}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-[#7a878a]" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Referral & Language */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader icon={Globe} title="Referral & Preferences" />
          <dl className="grid grid-cols-2 gap-3.5 p-5 text-[13px]">
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Referral Source</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {patient.referralSource || "Walk-in"}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Referred By</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {patient.referredBy || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Preferred Language</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {patient.preferredLanguage || "Gujarati"}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] text-[#6d7a7d]">Patient Type</dt>
              <dd className="mt-0.5 font-medium text-[#162123]">
                {patient.patientType || "Standard"}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* RIGHT COLUMN */}
      <div className="space-y-5">
        {/* Latest Consultation Summary */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader
            icon={FileText}
            title="Latest Consultation Summary"
            action={<ViewAllButton onClick={() => onSwitchTab("cases")} />}
          />
          <div className="p-5">
            {!latestCase ? (
              <p className="text-[13px] text-[#6d7a7d]">
                No case paper recorded for this patient yet.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] font-semibold text-[#046c4b]">
                      {latestCase.id}
                    </span>
                    <StatusBadge status={latestCase.status} />
                  </div>
                  <span className="text-[12px] text-[#647175] tabular-nums">
                    {formatDate(latestCase.date)}
                  </span>
                </div>
                <div>
                  <p className="text-[14.5px] font-semibold text-[#162123]">
                    {latestCase.diagnosis}
                  </p>
                  <p className="mt-1 text-[13px] text-[#475458]">
                    {latestCase.chiefComplaint}
                  </p>
                </div>
                {latestCase.remedyPlan && (
                  <div className="rounded-lg bg-[#f6f8fa] px-3 py-2 text-[12.5px] text-[#2c383b]">
                    <span className="font-semibold text-[#162123]">Plan: </span>
                    {latestCase.remedyPlan}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Medical Conditions, Allergies & Current Medications */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader
            icon={Pill}
            title="Conditions, Allergies & Medications"
            action={
              <Link
                href={`/admin/patients/${patient.id}/edit`}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] font-semibold text-[#046c4b] hover:bg-[#edf6f2]"
              >
                <Pencil className="size-3" aria-hidden="true" />
                <span>Edit</span>
              </Link>
            }
          />
          <div className="space-y-4 p-5 text-[13px]">
            {patient.specialAlerts?.trim() && (
              <div className="flex items-start gap-2 rounded-xl border border-[#f5c2c0] bg-[#fef3f2] p-3 text-[#7a271a]">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#b42318]" aria-hidden="true" />
                <div>
                  <p className="text-[11.5px] font-semibold text-[#912018]">
                    Medical Alert
                  </p>
                  <p className="mt-0.5 font-medium">{patient.specialAlerts}</p>
                </div>
              </div>
            )}

            <div
              className={`flex items-start gap-2 rounded-xl border p-3 ${
                hasAllergy
                  ? "border-[#f5d08a] bg-[#fffbeb] text-[#78350f]"
                  : "border-[#e5e9ec] bg-[#fafbfb] text-[#475458]"
              }`}
            >
              <AlertTriangle
                className={`mt-0.5 size-4 shrink-0 ${
                  hasAllergy ? "text-[#d97706]" : "text-[#8a9799]"
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-[11.5px] font-semibold">Known Allergies</p>
                <p className="mt-0.5">{patient.allergies || "None known"}</p>
              </div>
            </div>

            <div>
              <p className="text-[11.5px] font-medium text-[#6d7a7d]">
                Medical Conditions
              </p>
              {patient.conditions && patient.conditions.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {patient.conditions.map((cond) => (
                    <span
                      key={cond}
                      className="rounded-md border border-[#cde3d9] bg-[#edf6f2] px-2.5 py-0.5 text-[12px] font-medium text-[#046c4b]"
                    >
                      {cond}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[12.5px] text-[#7a878a]">
                  No chronic conditions listed.
                </p>
              )}
            </div>

            <div className="border-t border-[#f0f3f4] pt-3">
              <p className="text-[11.5px] font-medium text-[#6d7a7d]">
                Current Medications
              </p>
              <p className="mt-1 leading-[1.5] text-[#2c383b]">
                {patient.currentMedications?.trim() || "None recorded."}
              </p>
            </div>
          </div>
        </section>

        {/* Latest Recorded Vitals */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader
            icon={HeartPulse}
            title="Latest Recorded Vitals"
            action={<ViewAllButton onClick={() => onSwitchTab("vitals")} />}
          />
          <div className="p-5">
            {!latestVital ? (
              <p className="text-[13px] text-[#6d7a7d]">
                No vitals recorded yet. Add measurements from the Vitals tab.
              </p>
            ) : (
              <div>
                <p className="mb-3 text-[11.5px] text-[#6d7a7d] tabular-nums">
                  Recorded on {formatDate(latestVital.date)} at{" "}
                  {formatTime(latestVital.time)}
                </p>
                <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    {
                      label: "BP",
                      value:
                        latestVital.bpSystolic && latestVital.bpDiastolic
                          ? `${latestVital.bpSystolic}/${latestVital.bpDiastolic}`
                          : "—",
                      unit: "mmHg",
                    },
                    {
                      label: "Pulse",
                      value: latestVital.pulse ?? "—",
                      unit: "bpm",
                    },
                    {
                      label: "Temp",
                      value: latestVital.temperatureF ?? "—",
                      unit: "°F",
                    },
                    {
                      label: "SpO2",
                      value: latestVital.spo2 ?? "—",
                      unit: "%",
                    },
                    {
                      label: "Weight",
                      value: latestVital.weightKg ?? "—",
                      unit: "kg",
                    },
                    {
                      label: "BMI",
                      value: bmiValue ?? "—",
                      unit: "kg/m²",
                    },
                    {
                      label: "Sugar",
                      value: latestVital.bloodSugar ?? "—",
                      unit: "mg/dL",
                    },
                    {
                      label: "Height",
                      value: latestVital.heightCm ?? "—",
                      unit: "cm",
                    },
                  ].map((v) => (
                    <div
                      key={v.label}
                      className="rounded-lg border border-[#eef1f3] bg-[#fafbfb] px-2.5 py-2"
                    >
                      <dt className="text-[10.5px] font-medium text-[#6d7a7d]">
                        {v.label}
                      </dt>
                      <dd className="mt-0.5 text-[14px] font-semibold text-[#162123] tabular-nums">
                        {v.value}
                        <span className="ml-0.5 text-[10px] font-normal text-[#7a878a]">
                          {v.unit}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>

        {/* Upcoming Appointment */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader
            icon={CalendarDays}
            title="Upcoming Appointment"
            action={<ViewAllButton onClick={() => onSwitchTab("appointments")} />}
          />
          <div className="p-5">
            {!upcomingAppointment ? (
              <p className="text-[13px] text-[#6d7a7d]">
                No upcoming appointment scheduled.
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cde3d9] bg-[#f7fbf9] p-3.5">
                <div className="min-w-0">
                  <p className="font-semibold text-[#162123]">
                    {upcomingAppointment.type}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#475458] tabular-nums">
                    {upcomingAppointment.date === todayISO
                      ? "Today"
                      : formatDate(upcomingAppointment.date)}{" "}
                    · {formatTime(upcomingAppointment.time)}
                    {upcomingAppointment.mode ? ` · ${upcomingAppointment.mode}` : ""}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-[#647175]">
                    {upcomingAppointment.reason}
                  </p>
                </div>
                <StatusBadge status={upcomingAppointment.status} />
              </div>
            )}
          </div>
        </section>

        {/* Recent Clinical Activity */}
        <section className="rounded-[14px] border border-[#e5e9ec] bg-white">
          <CardHeader icon={Activity} title="Recent Clinical Activity" />
          <div className="p-5">
            {recentActivity.length === 0 ? (
              <p className="text-[13px] text-[#6d7a7d]">
                No recent activity recorded for this patient.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {recentActivity.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-start justify-between gap-3 border-b border-[#f3f5f4] pb-2.5 text-[12.5px] last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#162123]">{log.action}</p>
                      <p className="mt-0.5 text-[#5c696d]">{log.details}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#7a878a] tabular-nums">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
