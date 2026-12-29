"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CreditCard,
  FileCheck2,
  History,
  LayoutTemplate,
  Printer,
  Settings2,
  Trash2,
} from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { PatientIdCardTemplate } from "@/components/admin/print/templates/PatientIdCardTemplate";
import {
  Button,
  EmptyState,
  FormField,
  PageHeader,
  SearchableSelect,
  StatCard,
  StatusBadge,
  Tabs,
} from "@/components/admin/ui";
import { getDefaultConfigForType } from "@/lib/admin-print";
import {
  clearPrintActivityLog,
  logPrintActivity,
  usePrintActivityLog,
} from "@/lib/admin-print-assets";

export function CentralPrintCenterClient() {
  const { state } = useClinicStore();
  const { notify } = useAdminActions();
  const activity = usePrintActivityLog();

  const [tab, setTab] = useState<"quick" | "bulk" | "history">("quick");
  const [patientId, setPatientId] = useState("");
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);

  const patients = useMemo(() => state?.patients ?? [], [state?.patients]);
  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === patientId) ?? null,
    [patients, patientId],
  );

  const patientDocs = useMemo(
    () => (state?.generatedDocuments ?? []).filter((d) => d.patientId === patientId),
    [state?.generatedDocuments, patientId],
  );
  const patientCases = useMemo(
    () => (state?.clinicalCases ?? []).filter((c) => c.patientId === patientId),
    [state?.clinicalCases, patientId],
  );
  const patientRxs = useMemo(
    () => (state?.digitalPrescriptions ?? []).filter((r) => r.patientId === patientId),
    [state?.digitalPrescriptions, patientId],
  );
  const patientBills = useMemo(
    () => (state?.billingInvoices ?? []).filter((i) => i.patientId === patientId),
    [state?.billingInvoices, patientId],
  );

  const bulkPatients = useMemo(
    () => patients.filter((p) => selectedBulkIds.includes(p.id)),
    [patients, selectedBulkIds],
  );

  const idCardConfig = useMemo(() => getDefaultConfigForType("id-card"), []);

  const toggleBulkPatient = (id: string) => {
    setSelectedBulkIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleBulkPrint = () => {
    if (bulkPatients.length === 0) {
      notify("Select at least one patient card to print.", "info");
      return;
    }
    logPrintActivity({
      by: state?.doctor.name ?? "Dr. Vijay J. Sagar",
      action: "bulk_print_dialog_opened",
      docType: "patient_id_card",
      docNumber: `BULK-${bulkPatients.length}`,
      title: `Bulk Patient ID Cards (${bulkPatients.length} isolated cards)`,
      paperSize: "A4",
      copies: 1,
      colorMode: "color",
      prePrintedLetterhead: false,
      bulkCount: bulkPatients.length,
      sourceRoute: "/admin/print-center",
    });

    document.body.classList.add("phase9-printing");
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove("phase9-printing");
      }, 400);
    }, 80);
    notify(`Print dialog opened for ${bulkPatients.length} isolated ID card(s).`, "info");
  };

  return (
    <div className="space-y-6">
      <div className="phase9-no-print space-y-6">
        <PageHeader
          icon={Printer}
          title="Central Print Center"
          description="Quick print any patient record, print isolated bulk Patient ID cards, and review honest print dialog history."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/admin/pharmacy/reports">Print stock reports</Link>
              <Link href="/admin/print-templates">
                <Button variant="secondary" size="sm" icon={LayoutTemplate}>
                  Letterhead Designer
                </Button>
              </Link>
              <Link href="/admin/print-settings">
                <Button variant="secondary" size="sm" icon={Settings2}>
                  Print Settings
                </Button>
              </Link>
            </div>
          }
        />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Registered Patients" value={patients.length} icon={CreditCard} />
          <StatCard
            label="Generated Documents"
            value={(state?.generatedDocuments ?? []).length}
            icon={FileCheck2}
          />
          <StatCard label="Logged Print Events" value={activity.length} icon={History} />
          <StatCard label="Selected Bulk Cards" value={selectedBulkIds.length} icon={Printer} />
        </div>

        <Tabs
          activeId={tab}
          onChange={(v) => setTab(v as typeof tab)}
          items={[
            { id: "quick", label: "Quick Print Workflow" },
            { id: "bulk", label: "Bulk ID Card Print", count: selectedBulkIds.length },
            { id: "history", label: "Print Activity History", count: activity.length },
          ]}
        />

        {tab === "quick" && (
          <div className="space-y-5">
            <section className="rounded-xl border border-[#e5e9ec] bg-white p-5">
              <h2 className="text-sm font-bold text-[#112420]">Step 1 — Select Patient</h2>
              <div className="mt-3 max-w-md">
                <FormField label="Patient">
                  <SearchableSelect
                    value={patientId}
                    onChange={setPatientId}
                    placeholder="Search patient name or ID..."
                    options={patients.map((p) => ({
                      value: p.id,
                      label: `${p.name} (${p.id})`,
                      subtitle: `${p.age}y / ${p.gender}`,
                    }))}
                  />
                </FormField>
              </div>
            </section>

            {selectedPatient && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#112420]">
                      Certificates & Clinical Documents ({patientDocs.length})
                    </h3>
                    <Link href={`/admin/certificates/new?patientId=${selectedPatient.id}`}>
                      <Button variant="secondary" size="sm">New</Button>
                    </Link>
                  </div>
                  {patientDocs.length === 0 ? (
                    <p className="text-xs text-[#6b7a7d]">No generated certificates or letters yet.</p>
                  ) : (
                    <ul className="divide-y divide-[#eef2f3] text-xs">
                      {patientDocs.map((d) => (
                        <li key={d.id} className="flex items-center justify-between py-2">
                          <div>
                            <p className="font-semibold text-[#112420]">{d.title}</p>
                            <p className="font-mono text-[11px] text-[#6b7a7d]">{d.documentNumber} · {d.issueDate}</p>
                          </div>
                          <Link href={`/admin/certificates/${d.id}/print`}>
                            <Button size="sm" variant="secondary" icon={Printer}>Print</Button>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-4">
                  <h3 className="text-sm font-bold text-[#112420]">
                    Prescriptions ({patientRxs.length})
                  </h3>
                  {patientRxs.length === 0 ? (
                    <p className="text-xs text-[#6b7a7d]">No digital prescriptions found.</p>
                  ) : (
                    <ul className="divide-y divide-[#eef2f3] text-xs">
                      {patientRxs.map((rx) => (
                        <li key={rx.id} className="flex items-center justify-between py-2">
                          <div>
                            <p className="font-mono font-semibold text-[#112420]">{rx.prescriptionNumber}</p>
                            <p className="text-[11px] text-[#6b7a7d]">{rx.date} · {rx.status}</p>
                          </div>
                          <Link href={`/admin/prescriptions/${rx.id}/print`}>
                            <Button size="sm" variant="secondary" icon={Printer}>Print</Button>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-4">
                  <h3 className="text-sm font-bold text-[#112420]">
                    Clinical Cases ({patientCases.length})
                  </h3>
                  {patientCases.length === 0 ? (
                    <p className="text-xs text-[#6b7a7d]">No clinical cases found.</p>
                  ) : (
                    <ul className="divide-y divide-[#eef2f3] text-xs">
                      {patientCases.map((c) => (
                        <li key={c.id} className="flex items-center justify-between py-2">
                          <div>
                            <p className="font-semibold text-[#112420]">{c.caseNumber}</p>
                            <p className="text-[11px] text-[#6b7a7d]">Opened: {c.firstConsultationDate}</p>
                          </div>
                          <Link href={`/admin/cases/${c.id}/print`}>
                            <Button size="sm" variant="secondary" icon={Printer}>Print</Button>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="space-y-3 rounded-xl border border-[#e5e9ec] bg-white p-4">
                  <h3 className="text-sm font-bold text-[#112420]">
                    Billing Invoices ({patientBills.length})
                  </h3>
                  {patientBills.length === 0 ? (
                    <p className="text-xs text-[#6b7a7d]">No billing invoices found.</p>
                  ) : (
                    <ul className="divide-y divide-[#eef2f3] text-xs">
                      {patientBills.map((inv) => (
                        <li key={inv.id} className="flex items-center justify-between py-2">
                          <div>
                            <p className="font-mono font-semibold text-[#112420]">{inv.invoiceNumber}</p>
                            <p className="text-[11px] text-[#6b7a7d]">{inv.date} · {inv.paymentStatus}</p>
                          </div>
                          <Link href={`/admin/billing/${inv.id}/print`}>
                            <Button size="sm" variant="secondary" icon={Printer}>Print</Button>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </div>
        )}

        {tab === "bulk" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e9ec] bg-white p-4">
              <div>
                <h2 className="text-sm font-bold text-[#112420]">Bulk Patient ID Cards (Isolated per Card)</h2>
                <p className="text-xs text-[#5a696c]">
                  Each selected patient card renders inside its own isolated container with zero cross-patient data leakage.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setSelectedBulkIds(
                      selectedBulkIds.length === patients.length
                        ? []
                        : patients.slice(0, 6).map((p) => p.id),
                    )
                  }
                >
                  Select First 6
                </Button>
                <Button size="sm" icon={Printer} onClick={handleBulkPrint}>
                  Print Selected ({selectedBulkIds.length})
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {patients.map((p) => {
                const checked = selectedBulkIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-xs transition ${
                      checked ? "border-[#046c4b] bg-[#f4faf7]" : "border-[#e5e9ec] bg-white hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBulkPatient(p.id)}
                    />
                    <div>
                      <p className="font-semibold text-[#112420]">{p.name}</p>
                      <p className="font-mono text-[11px] text-[#6b7a7d]">
                        {p.id} · {p.age}y / {p.gender}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#5a696c]">
                Browser-only honesty policy: entries record when the print dialog or PDF export was opened, never claiming physical printer output was verified.
              </p>
              {activity.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => {
                    clearPrintActivityLog();
                    notify("Cleared local print activity history.", "info");
                  }}
                >
                  Clear Log
                </Button>
              )}
            </div>

            {activity.length === 0 ? (
              <EmptyState
                icon={History}
                title="No print activity recorded yet"
                description="When you open a print dialog or initiate PDF export from Phase 09 screens, the event appears here."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#e5e9ec] bg-white">
                <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e5e9ec] bg-[#f7faf9] font-semibold uppercase tracking-wide text-[#5a696c]">
                      <th className="px-4 py-2.5">Timestamp</th>
                      <th className="px-4 py-2.5">Action (Honest Status)</th>
                      <th className="px-4 py-2.5">Document</th>
                      <th className="px-4 py-2.5">Patient</th>
                      <th className="px-4 py-2.5">Paper / Mode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f3]">
                    {activity.map((entry) => (
                      <tr key={entry.id}>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#5a696c]">
                          {entry.at.slice(0, 19).replace("T", " ")}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={entry.actionLabel} />
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-[#112420]">{entry.title}</p>
                          <p className="font-mono text-[11px] text-[#6b7a7d]">{entry.docNumber}</p>
                        </td>
                        <td className="px-4 py-2.5 text-[#324642]">
                          {entry.patientName ? `${entry.patientName} (${entry.patientId})` : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-[#5a696c]">
                          {entry.paperSize} · {entry.colorMode}
                          {entry.prePrintedLetterhead ? " · Pre-printed" : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Isolated Printable Bulk ID Card Container */}
      {bulkPatients.length > 0 && (
        <div className="phase9-print-container hidden print:block">
          <div className="grid grid-cols-2 gap-4 p-4">
            {bulkPatients.map((p) => (
              <div key={p.id} className="break-inside-avoid rounded border border-dashed border-slate-300 p-1">
                <PatientIdCardTemplate patients={[p]} config={idCardConfig} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
