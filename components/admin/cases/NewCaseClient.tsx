"use client";

import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  FilePlus2,
  ListOrdered,
  RefreshCcw,
  Search,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  PageHeader,
  PatientAvatar,
  Select,
  Skeleton,
  StatusBadge,
} from "@/components/admin/ui";
import type {
  CaseCategory,
  ConsultationMode,
} from "@/lib/admin-case-types";
import { CASE_CATEGORIES } from "@/lib/admin-cases";
import { formatDate, formatTime } from "@/lib/admin-format";
import { getKolkataDateISO, isTokenOnDate } from "@/lib/admin-queue";
import { clinicActions } from "@/lib/admin-store";

type SourceTab = "search" | "appointments" | "queue";

export function NewCaseClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, ready } = useClinicStore();
  const { openPatientRegister } = useAdminActions();

  const paramPatientId = searchParams.get("patientId") ?? "";
  const paramAppointmentId = searchParams.get("appointmentId") ?? "";
  const paramTokenId = searchParams.get("tokenId") ?? "";
  const paramTemplateId = searchParams.get("templateId") ?? "";

  const [todayISO, setTodayISO] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setTodayISO(getKolkataDateISO(Date.now())), 0);
    return () => window.clearTimeout(id);
  }, []);

  const [sourceTab, setSourceTab] = useState<SourceTab>("search");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState(paramPatientId);
  const [mode, setMode] = useState<ConsultationMode>("Quick OPD Case");
  const [category, setCategory] = useState<CaseCategory>("General");
  const [templateId, setTemplateId] = useState(paramTemplateId);

  const patients = useMemo(() => state?.patients ?? [], [state]);
  const templates = useMemo(
    () => (state?.caseTemplates ?? []).filter((t) => !t.archived),
    [state],
  );

  const effectivePatientId = selectedPatientId || paramPatientId;
  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === effectivePatientId) ?? null,
    [patients, effectivePatientId],
  );

  const existingOpenCases = useMemo(() => {
    if (!state || !selectedPatient) return [];
    return (state.clinicalCases ?? []).filter(
      (c) =>
        !c.archivedAt &&
        c.patientId === selectedPatient.id &&
        (c.status === "Draft" || c.status === "In Progress" || c.status === "Under Treatment" || c.status === "Open"),
    );
  }, [state, selectedPatient]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patients
      .filter((p) => p.status !== "Archived")
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.phone.toLowerCase().includes(q) ||
          p.area.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [patients, searchQuery]);

  const todaysAppointments = useMemo(() => {
    if (!state || !todayISO) return [];
    return state.appointments.filter(
      (a) => a.date === todayISO && a.patientId !== "PENDING" && a.status !== "Cancelled",
    );
  }, [state, todayISO]);

  const todaysQueue = useMemo(() => {
    if (!state || !todayISO) return [];
    return state.queueTokens.filter(
      (t) => isTokenOnDate(t, todayISO) && t.status !== "Cancelled",
    );
  }, [state, todayISO]);

  const handleStartNewCase = (allowDuplicate = false) => {
    if (!selectedPatient) return;
    const res = clinicActions.createClinicalCaseWithVisit({
      patientId: selectedPatient.id,
      mode,
      category,
      templateId: templateId || undefined,
      appointmentId: paramAppointmentId || undefined,
      queueTokenId: paramTokenId || undefined,
      allowDuplicateContext: allowDuplicate,
    });
    router.push(
      `/admin/cases/${encodeURIComponent(res.clinicalCase.id)}/edit?visitId=${encodeURIComponent(res.visit.id)}`,
    );
  };

  if (!ready || !state) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 rounded-[14px]" />
        <Skeleton className="h-[460px] rounded-[14px]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={FilePlus2}
        title="New Case Registration"
        description="Select a patient and choose consultation mode to open a digital case paper."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={UserPlus}
              onClick={() => openPatientRegister()}
            >
              Register New Patient
            </Button>
            <Link
              href="/admin/cases"
              className="inline-flex h-8 items-center rounded-lg border border-[#dce3e1] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
            >
              Back to Directory
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Patient Selector */}
        <section className="space-y-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap gap-1.5 border-b border-[#eef1f3] pb-3">
            {(
              [
                ["search", "Search Directory", Search],
                ["appointments", `Today's Appointments (${todaysAppointments.length})`, CalendarCheck],
                ["queue", `Live Queue (${todaysQueue.length})`, ListOrdered],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSourceTab(id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium ${
                  sourceTab === id
                    ? "bg-[#edf6f2] text-[#046c4b]"
                    : "text-[#5c696d] hover:bg-[#f4f7f6]"
                }`}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>

          {sourceTab === "search" && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by patient name, ID, phone, or area..."
                  className="h-9 w-full rounded-lg border border-[#d5dcdf] bg-white pl-9 pr-3 text-[13px] focus:border-[#046c4b] focus:outline-none"
                />
              </div>
              <div className="divide-y divide-[#f0f3f4] rounded-xl border border-[#eef1f3]">
                {filteredPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPatientId(p.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                      selectedPatient?.id === p.id ? "bg-[#edf6f2]" : "hover:bg-[#f9fbfa]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <PatientAvatar name={p.name} size="sm" />
                      <div>
                        <p className="text-[13.5px] font-medium text-[#162123]">{p.name}</p>
                        <p className="font-mono text-[11px] text-[#6d7a7d]">
                          {p.id} · {p.age}y / {p.gender} · {p.area}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11.5px] font-medium text-[#046c4b]">
                      {selectedPatient?.id === p.id ? "Selected" : "Select"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {sourceTab === "appointments" && (
            <div className="divide-y divide-[#f0f3f4] rounded-xl border border-[#eef1f3]">
              {todaysAppointments.length === 0 ? (
                <p className="p-4 text-[13px] text-[#7a878a]">No linked appointments scheduled today.</p>
              ) : (
                todaysAppointments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelectedPatientId(a.patientId)}
                    className={`flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left ${
                      selectedPatient?.id === a.patientId ? "bg-[#edf6f2]" : "hover:bg-[#f9fbfa]"
                    }`}
                  >
                    <div>
                      <p className="font-medium text-[#162123]">{a.patientName}</p>
                      <p className="text-[11.5px] text-[#647175]">
                        {formatTime(a.time)} · {a.type} · {a.id}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </button>
                ))
              )}
            </div>
          )}

          {sourceTab === "queue" && (
            <div className="divide-y divide-[#f0f3f4] rounded-xl border border-[#eef1f3]">
              {todaysQueue.length === 0 ? (
                <p className="p-4 text-[13px] text-[#7a878a]">No active queue tokens today.</p>
              ) : (
                todaysQueue.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedPatientId(t.patientId)}
                    className={`flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left ${
                      selectedPatient?.id === t.patientId ? "bg-[#edf6f2]" : "hover:bg-[#f9fbfa]"
                    }`}
                  >
                    <div>
                      <p className="font-medium text-[#162123]">
                        #{String(t.tokenNumber).padStart(3, "0")} — {t.patientName}
                      </p>
                      <p className="text-[11.5px] text-[#647175]">
                        {t.patientId} · {t.visitType ?? "Consultation"}
                      </p>
                    </div>
                    <StatusBadge status={t.status} />
                  </button>
                ))
              )}
            </div>
          )}
        </section>

        {/* Right: Preview + Open Case Conflict Resolver + Mode */}
        <section className="space-y-4 lg:col-span-5">
          <div className="space-y-4 rounded-[14px] border border-[#e5e9ec] bg-white p-5">
            {selectedPatient ? (
              <>
                <div className="flex items-center gap-3">
                  <PatientAvatar name={selectedPatient.name} size="md" />
                  <div>
                    <h2 className="text-[16px] font-semibold text-[#162123]">
                      {selectedPatient.name}
                    </h2>
                    <p className="font-mono text-[11.5px] text-[#647175]">
                      {selectedPatient.id} · {selectedPatient.age}y / {selectedPatient.gender} ·{" "}
                      {selectedPatient.bloodGroup}
                    </p>
                  </div>
                </div>

                {selectedPatient.allergies &&
                  !["none", "none known", "nil", "na"].includes(
                    selectedPatient.allergies.trim().toLowerCase(),
                  ) && (
                    <div className="flex items-start gap-2 rounded-lg border border-[#fecdca] bg-[#fef2f2] p-2.5 text-[12px] text-[#b42318]">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        <strong>Allergies:</strong> {selectedPatient.allergies}
                      </span>
                    </div>
                  )}

                <dl className="grid grid-cols-2 gap-2 text-[12px]">
                  <div className="rounded-lg bg-[#fafbfb] p-2.5">
                    <dt className="text-[#6d7a7d]">Total Visits</dt>
                    <dd className="font-mono text-[14px] font-semibold text-[#162123]">
                      {selectedPatient.totalVisits}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-[#fafbfb] p-2.5">
                    <dt className="text-[#6d7a7d]">Last Visit</dt>
                    <dd className="font-semibold text-[#162123]">
                      {selectedPatient.lastVisit ? formatDate(selectedPatient.lastVisit) : "New"}
                    </dd>
                  </div>
                </dl>

                {existingOpenCases.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3.5 text-[12px]">
                    <p className="font-semibold text-[#92400e]">
                      Existing open case found for this patient:
                    </p>
                    {existingOpenCases.slice(0, 2).map((c) => (
                      <div key={c.id} className="space-y-2 rounded-lg bg-white p-2.5 border border-[#fde68a]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#046c4b]">
                            {c.caseNumber}
                          </span>
                          <StatusBadge status={c.status} />
                        </div>
                        <p className="truncate text-[#475458]">
                          {c.primaryDiagnosis || c.primaryComplaint || c.defaultMode}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <Link
                            href={`/admin/cases/${c.id}/edit`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#d5dcdf] bg-white px-2.5 text-[11.5px] font-medium text-[#162123] hover:bg-[#f4f7f6]"
                          >
                            Continue Existing
                          </Link>
                          <Link
                            href={`/admin/cases/${c.id}/follow-up`}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-[#046c4b] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#03553b]"
                          >
                            <RefreshCcw className="size-3" /> New Follow-up Visit
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3 border-t border-[#eef1f3] pt-3">
                  <div>
                    <label className="mb-1.5 block text-[12px] font-semibold text-[#2c383b]">
                      Consultation Mode
                    </label>
                    <div className="space-y-1.5">
                      {(
                        [
                          ["Quick OPD Case", "Fast single-page routine outpatient consultation."],
                          ["Detailed Homeopathy Case", "Full 17-section structure with generals, mind & modalities."],
                          ["Follow-up Consultation", "Streamlined progress review sheet."],
                        ] as Array<[ConsultationMode, string]>
                      ).map(([m, desc]) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMode(m)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                            mode === m
                              ? "border-[#046c4b] bg-[#edf6f2]"
                              : "border-[#e5e9ec] bg-white hover:bg-[#fafbfb]"
                          }`}
                        >
                          <div>
                            <p className="text-[13px] font-semibold text-[#162123]">{m}</p>
                            <p className="text-[11.5px] text-[#647175]">{desc}</p>
                          </div>
                          <Stethoscope className={`size-4 shrink-0 ${mode === m ? "text-[#046c4b]" : "text-[#b0b9bc]"}`} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[12px] font-medium text-[#2c383b]">
                        Category
                      </label>
                      <Select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as CaseCategory)}
                        options={CASE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[12px] font-medium text-[#2c383b]">
                        Blank Template
                      </label>
                      <Select
                        value={templateId}
                        onChange={(e) => setTemplateId(e.target.value)}
                        options={[
                          { value: "", label: "Mode default" },
                          ...templates.map((t) => ({ value: t.id, label: t.name })),
                        ]}
                      />
                    </div>
                  </div>

                  <Button
                    icon={ArrowRight}
                    onClick={() => handleStartNewCase(existingOpenCases.length > 0)}
                    className="w-full"
                  >
                    {existingOpenCases.length > 0
                      ? "Start Separate New Case"
                      : "Create & Open Case Paper"}
                  </Button>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-[13px] text-[#647175]">
                Select a patient on the left to preview history and begin a new consultation case paper.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
