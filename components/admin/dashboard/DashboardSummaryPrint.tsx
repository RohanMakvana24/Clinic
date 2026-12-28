import type { DashboardMetrics } from "@/lib/admin-dashboard-metrics";
import { formatDate, formatINR } from "@/lib/admin-format";
import { clinic } from "@/lib/clinic-data";

type DashboardSummaryPrintProps = {
  metrics: DashboardMetrics;
  generatedAtLabel: string;
};

export function DashboardSummaryPrint({
  metrics,
  generatedAtLabel,
}: DashboardSummaryPrintProps) {
  const { resolved } = metrics;
  const rows = [
    ["Appointments in Period", String(metrics.appointments.value)],
    ["Completed Consultations", String(metrics.completedConsultations.value)],
    ["Collection (Paid)", formatINR(metrics.collection.value)],
    ["Successful Payments", String(metrics.collection.count)],
    ["New Patients Registered", String(metrics.newPatients.value)],
    ["Total Patients", String(metrics.totalPatients.value)],
    ["Live Waiting Queue", String(metrics.waitingPatients.value)],
    ["Pending Receivables", formatINR(metrics.pendingPayments.amount)],
    ["Follow-ups Due Today", String(metrics.followUpsToday.dueToday)],
    ["Overdue Follow-ups", String(metrics.followUpsToday.overdue)],
  ];

  return (
    <div className="admin-print-only p-6 text-[#162123]">
      <div className="border-b-2 border-[#046c4b] pb-3">
        <h1 className="text-[22px] font-semibold text-[#046c4b]">
          Aastha Homoeopathic Clinic — Dashboard Summary
        </h1>
        <p className="mt-1 text-[13px] text-[#526063]">
          {clinic.doctor}, {clinic.degree} · Period: {resolved.label} (
          {formatDate(resolved.startISO)} – {formatDate(resolved.endISO)})
        </p>
        <p className="mt-0.5 text-[11.5px] text-[#6d7a7d]">
          Generated: {generatedAtLabel}
        </p>
      </div>

      <table className="mt-6 w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-[#cfd8d5] text-left">
            <th className="py-2 font-semibold">Metric</th>
            <th className="py-2 text-right font-semibold">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef1f3]">
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td className="py-2.5 text-[#2c383b]">{label}</td>
              <td className="py-2.5 text-right font-semibold tabular-nums">
                {value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
