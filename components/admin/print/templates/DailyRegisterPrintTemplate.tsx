"use client";

import type { EnrichedAppointmentRow } from "@/lib/admin-appointments";
import { formatDate, formatTime } from "@/lib/admin-format";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import { ClinicLetterhead, PrintFooter } from "../PrintPrimitives";

export function DailyRegisterPrintTemplate({
  rows,
  filterLabel,
  config,
}: {
  rows: EnrichedAppointmentRow[];
  filterLabel?: string;
  config: PrintTemplateConfig;
}) {
  const mono = config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";

  const confirmedCount = rows.filter((r) => r.status === "Confirmed").length;
  const completedCount = rows.filter((r) => r.status === "Completed").length;
  const pendingCount = rows.filter(
    (r) => r.status === "Requested" || r.status === "Scheduled",
  ).length;
  const cancelledCount = rows.filter((r) => r.status === "Cancelled").length;

  return (
    <div
      className="mx-auto w-full text-[#162123]"
      style={{
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
      }}
    >
      <ClinicLetterhead
        config={config}
        docLabel="Daily Appointment Register"
        rightSlot={
          <div className="text-[10px] text-[#475458]">
            <p className="font-bold uppercase tracking-wider" style={{ color: accent }}>
              Appointment Register
            </p>
            <p className="mt-0.5">{filterLabel || "All Filtered Appointments"}</p>
            <p className="font-mono text-[9.5px] text-[#647175]">
              Total Rows: {rows.length}
            </p>
          </div>
        }
      />

      {/* Compact Summary Strip */}
      <div className="my-3 grid grid-cols-5 gap-2 rounded-lg border border-[#d5dcdf] bg-[#f7faf9] px-3 py-2 text-center text-[10.5px]">
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-[#647175]">
            Total
          </span>
          <strong className="font-mono text-[13px] tabular-nums">{rows.length}</strong>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-[#647175]">
            Pending
          </span>
          <strong className="font-mono text-[13px] tabular-nums">{pendingCount}</strong>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-[#647175]">
            Confirmed
          </span>
          <strong className="font-mono text-[13px] tabular-nums">{confirmedCount}</strong>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-[#647175]">
            Completed
          </span>
          <strong className="font-mono text-[13px] tabular-nums">{completedCount}</strong>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-[#647175]">
            Cancelled
          </span>
          <strong className="font-mono text-[13px] tabular-nums">{cancelledCount}</strong>
        </div>
      </div>

      {/* Printable Register Table */}
      <table className="w-full border-collapse text-left text-[10px]">
        <thead>
          <tr
            className="border-b-2 text-[9px] font-bold uppercase tracking-wider text-[#2c383b]"
            style={{ borderColor: accent }}
          >
            <th className="py-1.5 pr-2">Date</th>
            <th className="py-1.5 pr-2">Ref ID</th>
            <th className="py-1.5 pr-2">Patient Name</th>
            <th className="py-1.5 pr-2">Time</th>
            <th className="py-1.5 pr-2">Visit Type</th>
            <th className="py-1.5 pr-2">Source</th>
            <th className="py-1.5 pr-2 text-center">Token</th>
            <th className="py-1.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e2e7e5]">
          {rows.map((r) => (
            <tr key={r.id} className="print-avoid-break">
              <td className="whitespace-nowrap py-1.5 pr-2 tabular-nums">
                {formatDate(r.date)}
              </td>
              <td className="whitespace-nowrap py-1.5 pr-2 font-mono font-semibold" style={{ color: accent }}>
                {r.id}
              </td>
              <td className="py-1.5 pr-2 font-medium">{r.patientName}</td>
              <td className="whitespace-nowrap py-1.5 pr-2 tabular-nums">
                {formatTime(r.time)}
              </td>
              <td className="whitespace-nowrap py-1.5 pr-2">
                {r.type === "New Consultation" ? "New Visit" : r.type}
              </td>
              <td className="whitespace-nowrap py-1.5 pr-2">{r.sourceResolved}</td>
              <td className="whitespace-nowrap py-1.5 pr-2 text-center font-mono tabular-nums">
                {r.tokenNumber !== null
                  ? `#${String(r.tokenNumber).padStart(2, "0")}`
                  : "—"}
              </td>
              <td className="whitespace-nowrap py-1.5 font-semibold">
                {r.status}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {rows.length === 0 && (
        <p className="py-6 text-center text-[11px] text-[#647175]">
          No appointments match the selected filter criteria.
        </p>
      )}

      <PrintFooter config={config} rightText={`Total Records: ${rows.length}`} />
    </div>
  );
}
