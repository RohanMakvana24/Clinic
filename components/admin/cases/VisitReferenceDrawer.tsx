"use client";

import { Button, SideDrawer, StatusBadge } from "@/components/admin/ui";
import type { ConsultationVisit } from "@/lib/admin-case-types";
import { formatDate, formatTime } from "@/lib/admin-format";

export function VisitReferenceDrawer({
  visit,
  onClose,
}: {
  visit: ConsultationVisit | null;
  onClose: () => void;
}) {
  if (!visit) return null;

  return (
    <SideDrawer
      open={Boolean(visit)}
      onClose={onClose}
      title={`${visit.caseNumber} · Visit #${visit.visitNumber}`}
      description={`${formatDate(visit.date)} at ${formatTime(visit.time)} · ${visit.mode}`}
      widthClass="max-w-[640px]"
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          Close Reference
        </Button>
      }
    >
      <div className="space-y-5 text-[13px] text-[#162123]">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={visit.status} />
          <span className="rounded-md border border-[#e2e8e6] bg-[#f4f7f6] px-2 py-0.5 text-[11px] font-medium text-[#2c383b]">
            {visit.visitType}
          </span>
          <span className="text-[12px] text-[#647175]">{visit.assignedDoctor}</span>
        </div>

        <section className="space-y-1.5 rounded-xl border border-[#eef1f3] bg-[#fafbfb] p-3.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
            Chief Complaints
          </h3>
          {visit.chiefComplaints.some((c) => c.complaint.trim()) ? (
            <ul className="space-y-1">
              {visit.chiefComplaints
                .filter((c) => c.complaint.trim())
                .map((c) => (
                  <li key={c.id}>
                    <strong>{c.complaint}</strong>
                    {c.duration ? ` — ${c.duration} ${c.durationUnit}` : ""}
                    {c.severity !== undefined ? ` (Severity ${c.severity}/10)` : ""}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-[#7a878a]">Not recorded.</p>
          )}
        </section>

        {visit.historyPresentIllness.description && (
          <section className="space-y-1">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
              History of Present Illness
            </h3>
            <p className="leading-relaxed text-[#2c383b]">
              {visit.historyPresentIllness.description}
            </p>
          </section>
        )}

        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
            Vitals
          </h3>
          <div className="flex flex-wrap gap-2 text-[12px]">
            {visit.vitals.bpSystolic && visit.vitals.bpDiastolic && (
              <span className="rounded-md bg-[#f4f7f6] px-2 py-1 font-mono">
                BP {visit.vitals.bpSystolic}/{visit.vitals.bpDiastolic}
              </span>
            )}
            {visit.vitals.pulse && (
              <span className="rounded-md bg-[#f4f7f6] px-2 py-1 font-mono">
                Pulse {visit.vitals.pulse} bpm
              </span>
            )}
            {visit.vitals.temperature && (
              <span className="rounded-md bg-[#f4f7f6] px-2 py-1 font-mono">
                Temp {visit.vitals.temperature}°{visit.vitals.temperatureUnit}
              </span>
            )}
            {visit.vitals.spo2 && (
              <span className="rounded-md bg-[#f4f7f6] px-2 py-1 font-mono">
                SpO2 {visit.vitals.spo2}%
              </span>
            )}
            {visit.vitals.weightKg && (
              <span className="rounded-md bg-[#f4f7f6] px-2 py-1 font-mono">
                Wt {visit.vitals.weightKg} kg
              </span>
            )}
            {visit.vitals.bmi && (
              <span className="rounded-md bg-[#edf6f2] px-2 py-1 font-mono text-[#046c4b]">
                BMI {visit.vitals.bmi}
              </span>
            )}
          </div>
        </section>

        <section className="space-y-1">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
            Clinical Assessment
          </h3>
          <p className="font-semibold text-[#162123]">
            {visit.clinicalAssessment.provisionalDiagnosis || "Not specified"}
          </p>
          {visit.clinicalAssessment.summary && (
            <p className="text-[#475458]">{visit.clinicalAssessment.summary}</p>
          )}
        </section>

        <section className="space-y-1">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
            Treatment Plan
          </h3>
          <p className="text-[#2c383b]">
            {visit.treatmentPlan.planNotes ||
              visit.treatmentPlan.remedyNotes ||
              visit.treatmentPlan.approach ||
              "Not recorded."}
          </p>
        </section>

        {visit.advice.generalInstructions || visit.advice.dietAdvice ? (
          <section className="space-y-1 rounded-xl border border-[#e5e9ec] bg-white p-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#647175]">
              Advice Given
            </h3>
            {visit.advice.dietAdvice && <p>Diet: {visit.advice.dietAdvice}</p>}
            {visit.advice.generalInstructions && (
              <p>{visit.advice.generalInstructions}</p>
            )}
          </section>
        ) : null}
      </div>
    </SideDrawer>
  );
}
