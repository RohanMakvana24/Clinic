"use client";

import { AlertTriangle, ExternalLink, FileText, History, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { PatientAvatar, StatusBadge } from "@/components/admin/ui";
import type { ConsultationVisit } from "@/lib/admin-case-types";
import { formatDate } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import type { Patient, PatientDocument, VitalRecord } from "@/lib/admin-types";

export function PatientReferencePanel({
  patient,
  previousVisits,
  latestVital,
  recentDocs,
  onSelectVisit,
}: {
  patient: Patient;
  previousVisits: ConsultationVisit[];
  latestVital: VitalRecord | null;
  recentDocs: PatientDocument[];
  onSelectVisit: (visit: ConsultationVisit) => void;
}) {
  const hasAllergy =
    patient.allergies &&
    !["none", "none known", "nil", "na"].includes(patient.allergies.trim().toLowerCase());

  return (
    <aside className="space-y-4 rounded-[14px] border border-[#e5e9ec] bg-white p-4 text-[12.5px]">
      <div className="flex items-start gap-3">
        <PatientAvatar name={patient.name} size="md" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[14.5px] font-semibold text-[#162123]">
            {patient.name}
          </h2>
          <p className="font-mono text-[11px] text-[#647175]">{patient.id}</p>
          <p className="mt-0.5 text-[11.5px] text-[#475458]">
            {formatPatientAge(patient.age, patient.ageUnit, patient.ageIsApprox)} ·{" "}
            {patient.gender} · {patient.bloodGroup}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-y border-[#eef1f3] py-2.5">
        <Link
          href={`/admin/patients/${patient.id}`}
          className="inline-flex items-center gap-1 rounded-md border border-[#d5dcdf] bg-[#fafbfb] px-2.5 py-1 text-[11.5px] font-medium text-[#2c383b] hover:border-[#046c4b] hover:text-[#046c4b]"
        >
          <ExternalLink className="size-3" /> Profile
        </Link>
        <Link
          href={`/admin/patients/${patient.id}?tab=timeline`}
          className="inline-flex items-center gap-1 rounded-md border border-[#d5dcdf] bg-[#fafbfb] px-2.5 py-1 text-[11.5px] font-medium text-[#2c383b] hover:border-[#046c4b] hover:text-[#046c4b]"
        >
          <History className="size-3" /> Timeline
        </Link>
      </div>

      {hasAllergy && (
        <div className="flex items-start gap-2 rounded-lg border border-[#fecdca] bg-[#fef2f2] p-2.5 text-[#b42318]">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <strong>Allergies:</strong> {patient.allergies}
          </span>
        </div>
      )}

      {patient.specialAlerts && (
        <div className="flex items-start gap-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-2.5 text-[#92400e]">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <strong>Alert:</strong> {patient.specialAlerts}
          </span>
        </div>
      )}

      <dl className="space-y-2">
        {patient.conditions && patient.conditions.length > 0 && (
          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
              Known Conditions
            </dt>
            <dd className="mt-0.5 text-[#2c383b]">{patient.conditions.join(", ")}</dd>
          </div>
        )}
        {patient.currentMedications && (
          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
              Current Medications
            </dt>
            <dd className="mt-0.5 text-[#2c383b]">{patient.currentMedications}</dd>
          </div>
        )}
        {patient.previousSurgeries && (
          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
              Surgeries
            </dt>
            <dd className="mt-0.5 text-[#2c383b]">{patient.previousSurgeries}</dd>
          </div>
        )}
        {patient.familyHistory && (
          <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
              Family History
            </dt>
            <dd className="mt-0.5 text-[#2c383b]">{patient.familyHistory}</dd>
          </div>
        )}
      </dl>

      {latestVital && (
        <div className="rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
            Last Vitals ({formatDate(latestVital.date)})
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[11px] text-[#2c383b]">
            {latestVital.bpSystolic && latestVital.bpDiastolic && (
              <span>BP {latestVital.bpSystolic}/{latestVital.bpDiastolic}</span>
            )}
            {latestVital.pulse && <span>· P {latestVital.pulse}</span>}
            {latestVital.weightKg && <span>· {latestVital.weightKg}kg</span>}
            {latestVital.temperatureF && <span>· {latestVital.temperatureF}°F</span>}
          </div>
        </div>
      )}

      <div>
        <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
          Previous Visits ({previousVisits.length})
        </p>
        {previousVisits.length === 0 ? (
          <p className="text-[11.5px] text-[#7a878a]">First visit recorded.</p>
        ) : (
          <div className="space-y-1.5">
            {previousVisits.slice(0, 5).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVisit(v)}
                className="w-full cursor-pointer rounded-lg border border-[#e5e9ec] bg-[#fafbfb] p-2 text-left transition-colors hover:border-[#046c4b] hover:bg-[#edf6f2]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-semibold text-[#046c4b]">
                    #{v.visitNumber} · {formatDate(v.date)}
                  </span>
                  <StatusBadge status={v.status} />
                </div>
                <p className="mt-0.5 truncate text-[11.5px] text-[#2c383b]">
                  {v.clinicalAssessment.provisionalDiagnosis ||
                    v.chiefComplaints[0]?.complaint ||
                    v.mode}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {recentDocs.length > 0 && (
        <div>
          <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
            Recent Documents
          </p>
          <ul className="space-y-1">
            {recentDocs.slice(0, 3).map((d) => (
              <li
                key={d.id}
                className="flex items-center gap-1.5 truncate text-[11.5px] text-[#475458]"
              >
                <FileText className="size-3 shrink-0 text-[#046c4b]" />
                <span className="truncate">{d.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
