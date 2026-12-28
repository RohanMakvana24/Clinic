"use client";

import {
  AlertTriangle,
  CalendarDays,
  Droplets,
  MapPin,
  Phone,
  ShieldAlert,
  Stethoscope,
} from "lucide-react";
import { PatientAvatar, StatusBadge } from "@/components/admin/ui";
import { formatDate, formatINR } from "@/lib/admin-format";
import {
  calcBMI,
  formatPatientAge,
  isMaskedPhone,
  type PatientFormValues,
} from "@/lib/admin-patient-draft";

type PatientSummaryPanelProps = {
  patientId: string;
  mode: "create" | "edit";
  values: PatientFormValues;
  draftStatus?: string | null;
  totalVisits?: number;
};

export function PatientSummaryPanel({
  patientId,
  mode,
  values,
  draftStatus,
  totalVisits,
}: PatientSummaryPanelProps) {
  const fullName = [values.title, values.name.trim()].filter(Boolean).join(" ");
  const ageText = formatPatientAge(values.age, values.ageUnit, values.ageIsApprox);
  const bmi = calcBMI(values.heightCm, values.weightKg);
  const phoneDisplay = values.phone.trim()
    ? isMaskedPhone(values.phone)
      ? values.phone
      : `+91 ${values.phone.replace(/\D/g, "").slice(-10)}`
    : "Not entered";
  const locationParts = [values.area.trim(), values.city.trim()].filter(Boolean);
  const locationText =
    locationParts.length > 0 ? locationParts.join(", ") : "Rajkot, Gujarat";
  const parsedFee = Number(values.initialFee);

  return (
    <aside
      aria-label="Live patient summary"
      className="space-y-4 lg:sticky lg:top-[88px]"
    >
      <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        {/* Top strip */}
        <div className="flex items-center justify-between border-b border-[#eef1f3] bg-[#fafbfb] px-4 py-3">
          <span className="text-[12px] font-semibold tracking-[0.01em] text-[#475458]">
            Patient Summary
          </span>
          <span className="font-mono text-[11.5px] font-semibold text-[#046c4b] tabular-nums">
            {patientId}
          </span>
        </div>

        <div className="space-y-4 p-4">
          {/* Identity */}
          <div className="flex items-start gap-3">
            <PatientAvatar
              name={values.name.trim() || "?"}
              src={values.photoDataUrl || undefined}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15.5px] font-semibold text-[#162123]">
                {fullName || "New Patient"}
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#5c696d]">
                {ageText} · {values.gender}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <StatusBadge status={values.status} />
                {values.patientType && (
                  <span className="rounded-md border border-[#e2e8e6] bg-[#f4f7f6] px-1.5 py-0.5 text-[11px] font-medium text-[#475458]">
                    {values.patientType}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Alerts / Allergies */}
          {values.specialAlerts.trim() && (
            <div className="rounded-xl border border-[#f5c2c0] bg-[#fef3f2] p-3">
              <div className="flex items-start gap-2">
                <ShieldAlert
                  className="mt-0.5 size-4 shrink-0 text-[#b42318]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#912018]">
                    Medical Alert
                  </p>
                  <p className="mt-0.5 text-[12px] leading-[1.45] text-[#7a271a]">
                    {values.specialAlerts}
                  </p>
                </div>
              </div>
            </div>
          )}

          {values.allergiesList.length > 0 && (
            <div className="rounded-xl border border-[#f5d08a] bg-[#fffbeb] p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-[#d97706]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#92400e]">
                    Known Allergies
                  </p>
                  <p className="mt-0.5 text-[12px] leading-[1.45] text-[#78350f]">
                    {values.allergiesList.join(", ")}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Core rows */}
          <dl className="space-y-2.5 border-t border-[#eef1f3] pt-3.5 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#647175]">
                <Phone className="size-3.5 text-[#7a878a]" aria-hidden="true" />
                <span>Mobile</span>
              </dt>
              <dd className="truncate font-mono text-[12px] font-medium text-[#162123] tabular-nums">
                {phoneDisplay}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#647175]">
                <Droplets className="size-3.5 text-[#7a878a]" aria-hidden="true" />
                <span>Blood Group</span>
              </dt>
              <dd className="font-semibold text-[#162123]">{values.bloodGroup}</dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#647175]">
                <MapPin className="size-3.5 text-[#7a878a]" aria-hidden="true" />
                <span>Location</span>
              </dt>
              <dd className="truncate text-right font-medium text-[#162123]">
                {locationText}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#647175]">
                <CalendarDays className="size-3.5 text-[#7a878a]" aria-hidden="true" />
                <span>Registered</span>
              </dt>
              <dd className="font-medium text-[#162123] tabular-nums">
                {values.registrationDate
                  ? formatDate(values.registrationDate)
                  : "Today"}
                {values.registrationTime ? ` · ${values.registrationTime}` : ""}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-[#647175]">
                <Stethoscope className="size-3.5 text-[#7a878a]" aria-hidden="true" />
                <span>Doctor</span>
              </dt>
              <dd className="truncate text-right font-medium text-[#162123]">
                {values.assignedDoctor || "Dr. Vijay J. Sagar"}
              </dd>
            </div>

            {bmi && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#647175]">BMI</dt>
                <dd
                  className={`font-semibold tabular-nums ${
                    bmi.tone === "ok"
                      ? "text-[#046c4b]"
                      : bmi.tone === "warn"
                        ? "text-[#b45309]"
                        : "text-[#1d4ed8]"
                  }`}
                >
                  {bmi.value} · {bmi.category}
                </dd>
              </div>
            )}

            {mode === "edit" && typeof totalVisits === "number" && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#647175]">Recorded Visits</dt>
                <dd className="font-semibold text-[#162123] tabular-nums">
                  {totalVisits}
                </dd>
              </div>
            )}

            {Number.isFinite(parsedFee) && parsedFee > 0 && (
              <div className="flex items-center justify-between gap-2 border-t border-[#eef1f3] pt-2.5">
                <dt className="text-[#647175]">Consultation Fee</dt>
                <dd className="font-semibold text-[#046c4b] tabular-nums">
                  {formatINR(parsedFee)}
                </dd>
              </div>
            )}
          </dl>

          {/* Conditions chips */}
          {values.conditions.length > 0 && (
            <div className="border-t border-[#eef1f3] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6d7a7d]">
                Conditions
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {values.conditions.map((cond) => (
                  <span
                    key={cond}
                    className="rounded-md border border-[#e2e8e6] bg-[#f7f9f8] px-2 py-0.5 text-[11px] font-medium text-[#2c383b]"
                  >
                    {cond}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer note */}
        <div className="border-t border-[#eef1f3] bg-[#fafbfb] px-4 py-2.5 text-[11.5px] text-[#647175]">
          {draftStatus
            ? draftStatus
            : mode === "edit"
              ? "Linked visits, prescriptions, and invoices are preserved."
              : "Only Name, Age or DOB, Gender, and Mobile are required."}
        </div>
      </div>

      {/* Quick checklist card */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <p className="text-[12px] font-semibold text-[#162123]">
          Required Checklist
        </p>
        <ul className="mt-2.5 space-y-1.5 text-[12px]">
          {[
            { label: "Full name", ok: values.name.trim().length >= 2 },
            {
              label: "Age or date of birth",
              ok:
                Boolean(values.dob.trim()) ||
                (values.age.trim() !== "" && Number(values.age) >= 0),
            },
            { label: "Gender", ok: Boolean(values.gender) },
            { label: "Mobile number", ok: values.phone.trim().length >= 10 },
          ].map((item) => (
            <li key={item.label} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-2 rounded-full ${
                  item.ok ? "bg-[#046c4b]" : "bg-[#d5dcdf]"
                }`}
              />
              <span className={item.ok ? "text-[#162123]" : "text-[#6d7a7d]"}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
