"use client";

import { formatDate, formatINR } from "@/lib/admin-format";
import type { EnrichedPatient } from "@/lib/admin-patients";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import { ClinicLetterhead, PrintFooter } from "../PrintPrimitives";

export function PatientListPrintTemplate({
  patients,
  config,
}: {
  patients: EnrichedPatient[];
  config: PrintTemplateConfig;
}) {
  const mono = config.colorMode === "monochrome";

  return (
    <div
      className="space-y-4 text-[#162123]"
      style={{
        fontFamily:
          "var(--font-figtree), var(--font-anek-gujarati-brand), sans-serif",
      }}
    >
      <ClinicLetterhead
        config={config}
        docLabel="Patient Directory Export"
        rightSlot={
          <div className="text-right text-[10px] text-[#526063]">
            <p className="font-semibold text-[#162123]">
              {patients.length} Patient{patients.length === 1 ? "" : "s"}
            </p>
            <p className="tabular-nums">
              Printed {formatDate(new Date().toISOString().slice(0, 10))}
            </p>
          </div>
        }
      />

      <table className="w-full border-collapse text-left text-[10.5px]">
        <thead>
          <tr
            className="border-b-2 text-[9.5px] uppercase tracking-wider text-[#526063]"
            style={{ borderColor: mono ? "#111111" : "#046c4b" }}
          >
            <th className="py-1.5 pr-2">ID</th>
            <th className="py-1.5 pr-2">Patient</th>
            <th className="py-1.5 pr-2">Age / Sex</th>
            <th className="py-1.5 pr-2">Blood</th>
            <th className="py-1.5 pr-2">Location</th>
            <th className="py-1.5 pr-2">Last Visit</th>
            <th className="py-1.5 text-right">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#e5e9ec]">
          {patients.map((p) => (
            <tr key={p.id} className="print-avoid-break">
              <td className="py-1.5 pr-2 font-mono text-[9.5px] font-semibold">
                {p.id}
              </td>
              <td className="py-1.5 pr-2 font-semibold text-[#162123]">
                {p.name}
                <span className="block font-mono text-[9px] font-normal text-[#647175]">
                  {p.phone}
                </span>
              </td>
              <td className="py-1.5 pr-2">
                {p.age}y / {p.gender[0]}
              </td>
              <td className="py-1.5 pr-2">{p.bloodGroup}</td>
              <td className="py-1.5 pr-2">
                {p.area}, {p.city}
              </td>
              <td className="py-1.5 pr-2 tabular-nums">
                {formatDate(p.lastVisitResolved)}
              </td>
              <td className="py-1.5 text-right font-mono font-semibold tabular-nums">
                {formatINR(p.outstandingBalance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <PrintFooter config={config} rightText={`${patients.length} records`} />
    </div>
  );
}
