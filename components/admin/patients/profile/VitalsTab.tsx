"use client";

import {
  HeartPulse,
  Plus,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  FormField,
  Input,
  Select,
  SideDrawer,
  Textarea,
  TimePicker,
} from "@/components/admin/ui";
import {
  formatDate,
  formatShortDate,
  formatTime,
  toISODate,
} from "@/lib/admin-format";
import { calcBMI, currentHHmm } from "@/lib/admin-patient-draft";
import type { Patient, VitalRecord } from "@/lib/admin-types";

type VitalsTabProps = {
  patient: Patient;
  vitals: VitalRecord[];
  recordedBy: string;
  isArchived: boolean;
  onAddVital: (input: Omit<VitalRecord, "id">) => void;
  onDeleteVital: (id: string) => void;
};

export function VitalsTab({
  patient,
  vitals,
  recordedBy,
  isArchived,
  onAddVital,
  onDeleteVital,
}: VitalsTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VitalRecord | null>(null);

  const sortedDesc = useMemo(
    () =>
      [...vitals].sort(
        (a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time),
      ),
    [vitals],
  );

  const chartData = useMemo(
    () =>
      [...sortedDesc].reverse().map((v) => ({
        label: formatShortDate(v.date),
        systolic: v.bpSystolic ?? null,
        diastolic: v.bpDiastolic ?? null,
        pulse: v.pulse ?? null,
        weight: v.weightKg ?? null,
        sugar: v.bloodSugar ?? null,
      })),
    [sortedDesc],
  );

  const latest = sortedDesc[0] ?? null;

  const kpis = [
    {
      label: "Blood Pressure",
      value:
        latest?.bpSystolic && latest?.bpDiastolic
          ? `${latest.bpSystolic}/${latest.bpDiastolic}`
          : "—",
      unit: "mmHg",
    },
    { label: "Pulse", value: latest?.pulse ?? "—", unit: "bpm" },
    { label: "Temperature", value: latest?.temperatureF ?? "—", unit: "°F" },
    { label: "Weight", value: latest?.weightKg ?? "—", unit: "kg" },
    {
      label: "Height",
      value: latest?.heightCm ?? patient.heightCm ?? "—",
      unit: "cm",
    },
    {
      label: "BMI",
      value:
        latest?.bmi ??
        calcBMI(
          latest?.heightCm ?? patient.heightCm ?? "",
          latest?.weightKg ?? patient.weightKg ?? "",
        )?.value ??
        "—",
      unit: "kg/m²",
    },
    { label: "SpO2", value: latest?.spo2 ?? "—", unit: "%" },
    {
      label: "Blood Sugar",
      value: latest?.bloodSugar ?? "—",
      unit: latest?.bloodSugarType ? `mg/dL (${latest.bloodSugarType})` : "mg/dL",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-5 py-3.5">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[#162123]">
            Patient Vitals
          </h3>
          <p className="text-[12.5px] text-[#647175]">
            {latest
              ? `Latest measurement recorded on ${formatDate(latest.date)} at ${formatTime(latest.time)}.`
              : "Recorded measurements only. No clinical interpretation is shown."}
          </p>
        </div>
        <Button
          size="sm"
          icon={Plus}
          disabled={isArchived}
          onClick={() => setDrawerOpen(true)}
        >
          Add Vitals
        </Button>
      </div>

      {/* 8 Latest Measurement Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((item) => (
          <div
            key={item.label}
            className="rounded-[14px] border border-[#e5e9ec] bg-white p-4"
          >
            <p className="text-[12px] font-medium text-[#647175]">{item.label}</p>
            <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.02em] text-[#162123] tabular-nums">
              {item.value}
            </p>
            <p className="mt-1 text-[11px] text-[#7a878a]">{item.unit}</p>
          </div>
        ))}
      </div>

      {sortedDesc.length === 0 ? (
        <EmptyState
          icon={HeartPulse}
          title="No vitals recorded yet"
          description={`Log ${patient.name}'s blood pressure, pulse, weight, SpO2, or blood sugar readings to view history and trends.`}
          action={
            !isArchived ? (
              <Button size="sm" icon={Plus} onClick={() => setDrawerOpen(true)}>
                Record First Reading
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Trend Charts */}
          {chartData.length >= 2 && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5">
                <h4 className="text-[13.5px] font-semibold text-[#162123]">
                  Blood Pressure &amp; Pulse Trend
                </h4>
                <p className="text-[11.5px] text-[#6d7a7d]">
                  Recorded systolic/diastolic (mmHg) and pulse (bpm)
                </p>
                <div className="mt-3 h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef1f3" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#647175" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#647175" }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          borderColor: "#dce3e1",
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="systolic"
                        name="Systolic (mmHg)"
                        stroke="#046c4b"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="diastolic"
                        name="Diastolic (mmHg)"
                        stroke="#4f8f7a"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        dot={{ r: 3 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="pulse"
                        name="Pulse (bpm)"
                        stroke="#2563eb"
                        strokeWidth={1.75}
                        dot={{ r: 2.5 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5">
                <h4 className="text-[13.5px] font-semibold text-[#162123]">
                  Weight &amp; Blood Sugar Trend
                </h4>
                <p className="text-[11.5px] text-[#6d7a7d]">
                  Recorded weight (kg) and blood sugar (mg/dL)
                </p>
                <div className="mt-3 h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef1f3" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#647175" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#647175" }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          borderColor: "#dce3e1",
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="weight"
                        name="Weight (kg)"
                        stroke="#046c4b"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="sugar"
                        name="Blood Sugar (mg/dL)"
                        stroke="#d97706"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          )}

          {/* Historical table */}
          <section className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
            <div className="border-b border-[#eef1f3] px-5 py-3">
              <h4 className="text-[13.5px] font-semibold text-[#162123]">
                Historical Readings ({sortedDesc.length})
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[12.5px]">
                <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11px] font-semibold text-[#647175]">
                  <tr>
                    <th className="px-5 py-2.5">Date & Time</th>
                    <th className="px-3 py-2.5">BP (mmHg)</th>
                    <th className="px-3 py-2.5">Pulse</th>
                    <th className="px-3 py-2.5">Temp</th>
                    <th className="px-3 py-2.5">Weight / BMI</th>
                    <th className="px-3 py-2.5">SpO2</th>
                    <th className="px-3 py-2.5">Sugar</th>
                    <th className="px-3 py-2.5">Recorded By</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f3f4]">
                  {sortedDesc.map((v) => (
                    <tr key={v.id} className="hover:bg-[#f7faf9]">
                      <td className="px-5 py-3 tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-[#162123]">
                          {formatDate(v.date)}
                        </span>
                        <span className="block text-[11px] text-[#6d7a7d]">
                          {formatTime(v.time)}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-medium tabular-nums">
                        {v.bpSystolic && v.bpDiastolic
                          ? `${v.bpSystolic}/${v.bpDiastolic}`
                          : "—"}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {v.pulse ? `${v.pulse} bpm` : "—"}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {v.temperatureF ? `${v.temperatureF}°F` : "—"}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {v.weightKg ? `${v.weightKg} kg` : "—"}
                        {v.bmi ? (
                          <span className="block text-[11px] text-[#647175]">
                            BMI {v.bmi}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {v.spo2 ? `${v.spo2}%` : "—"}
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {v.bloodSugar ? `${v.bloodSugar} mg/dL` : "—"}
                        {v.bloodSugarType && v.bloodSugar && (
                          <span className="block text-[11px] text-[#647175]">
                            {v.bloodSugarType}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-[#475458]">{v.recordedBy}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Delete vitals ${v.id}`}
                          onClick={() => setDeleteTarget(v)}
                          className="inline-grid size-8 cursor-pointer place-items-center rounded-lg text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {drawerOpen && (
        <AddVitalsDrawer
          patient={patient}
          recordedBy={recordedBy}
          onClose={() => setDrawerOpen(false)}
          onSave={(input) => {
            onAddVital(input);
            setDrawerOpen(false);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Delete vital record?"
        description={
          deleteTarget
            ? `Remove the vitals logged on ${formatDate(deleteTarget.date)} at ${formatTime(deleteTarget.time)}?`
            : ""
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteVital(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

function AddVitalsDrawer({
  patient,
  recordedBy,
  onClose,
  onSave,
}: {
  patient: Patient;
  recordedBy: string;
  onClose: () => void;
  onSave: (input: Omit<VitalRecord, "id">) => void;
}) {
  const [date, setDate] = useState(toISODate(new Date()));
  const [time, setTime] = useState(currentHHmm());
  const [bpSystolic, setBpSystolic] = useState("");
  const [bpDiastolic, setBpDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const [temperatureF, setTemperatureF] = useState("");
  const [weightKg, setWeightKg] = useState(
    patient.weightKg ? String(patient.weightKg) : "",
  );
  const [heightCm, setHeightCm] = useState(
    patient.heightCm ? String(patient.heightCm) : "",
  );
  const [spo2, setSpo2] = useState("");
  const [bloodSugar, setBloodSugar] = useState("");
  const [bloodSugarType, setBloodSugarType] = useState<"Fasting" | "PP" | "Random">("Random");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const liveBmi = calcBMI(heightCm, weightKg);

  const handleSubmit = () => {
    const anyEntered =
      bpSystolic ||
      bpDiastolic ||
      pulse ||
      temperatureF ||
      weightKg ||
      heightCm ||
      spo2 ||
      bloodSugar;
    if (!anyEntered) {
      setError("Enter at least one measurement before saving.");
      return;
    }
    if ((bpSystolic && !bpDiastolic) || (!bpSystolic && bpDiastolic)) {
      setError("Enter both systolic and diastolic blood pressure values.");
      return;
    }
    const sys = bpSystolic ? Number(bpSystolic) : undefined;
    const dia = bpDiastolic ? Number(bpDiastolic) : undefined;
    if (sys !== undefined && (sys < 40 || sys > 300)) {
      setError("Systolic BP should be between 40 and 300 mmHg.");
      return;
    }
    if (dia !== undefined && (dia < 20 || dia > 200)) {
      setError("Diastolic BP should be between 20 and 200 mmHg.");
      return;
    }
    const o2 = spo2 ? Number(spo2) : undefined;
    if (o2 !== undefined && (o2 < 50 || o2 > 100)) {
      setError("SpO2 should be between 50% and 100%.");
      return;
    }

    onSave({
      patientId: patient.id,
      date,
      time,
      bpSystolic: sys,
      bpDiastolic: dia,
      pulse: pulse ? Number(pulse) : undefined,
      temperatureF: temperatureF ? Number(temperatureF) : undefined,
      weightKg: weightKg ? Number(weightKg) : undefined,
      heightCm: heightCm ? Number(heightCm) : undefined,
      bmi: liveBmi?.value,
      spo2: o2,
      bloodSugar: bloodSugar ? Number(bloodSugar) : undefined,
      bloodSugarType: bloodSugar ? bloodSugarType : undefined,
      recordedBy,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title="Add Vitals"
      description={`Record measurements for ${patient.name} (${patient.id}).`}
      widthClass="max-w-[500px]"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" icon={Plus} onClick={handleSubmit}>
            Save Vitals
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2 text-[12.5px] font-medium text-[#b42318]"
          >
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3.5">
          <FormField label="Date" htmlFor="vit-date" required>
            <DatePicker
              id="vit-date"
              max={toISODate(new Date())}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FormField>
          <FormField label="Time" htmlFor="vit-time" required>
            <TimePicker
              id="vit-time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <FormField label="BP Systolic (mmHg)" htmlFor="vit-sys">
            <Input
              id="vit-sys"
              type="number"
              placeholder="e.g. 120"
              value={bpSystolic}
              onChange={(e) => {
                setBpSystolic(e.target.value);
                setError("");
              }}
            />
          </FormField>
          <FormField label="BP Diastolic (mmHg)" htmlFor="vit-dia">
            <Input
              id="vit-dia"
              type="number"
              placeholder="e.g. 80"
              value={bpDiastolic}
              onChange={(e) => {
                setBpDiastolic(e.target.value);
                setError("");
              }}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <FormField label="Pulse (bpm)" htmlFor="vit-pulse">
            <Input
              id="vit-pulse"
              type="number"
              placeholder="72"
              value={pulse}
              onChange={(e) => setPulse(e.target.value)}
            />
          </FormField>
          <FormField label="Temp (°F)" htmlFor="vit-temp">
            <Input
              id="vit-temp"
              type="number"
              step="0.1"
              placeholder="98.4"
              value={temperatureF}
              onChange={(e) => setTemperatureF(e.target.value)}
            />
          </FormField>
          <FormField label="SpO2 (%)" htmlFor="vit-spo2">
            <Input
              id="vit-spo2"
              type="number"
              min={50}
              max={100}
              placeholder="98"
              value={spo2}
              onChange={(e) => setSpo2(e.target.value)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <FormField label="Weight (kg)" htmlFor="vit-weight">
            <Input
              id="vit-weight"
              type="number"
              step="0.1"
              placeholder="65"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
          </FormField>
          <FormField label="Height (cm)" htmlFor="vit-height">
            <Input
              id="vit-height"
              type="number"
              placeholder="168"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
            />
          </FormField>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-[#162123]">
              Auto BMI
            </span>
            <div className="flex h-10 items-center justify-center rounded-lg border border-[#e5e9ec] bg-[#fafbfb] text-[13px] font-semibold text-[#046c4b] tabular-nums">
              {liveBmi ? `${liveBmi.value}` : "—"}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <FormField label="Blood Sugar (mg/dL)" htmlFor="vit-sugar">
            <Input
              id="vit-sugar"
              type="number"
              placeholder="e.g. 96"
              value={bloodSugar}
              onChange={(e) => setBloodSugar(e.target.value)}
            />
          </FormField>
          <FormField label="Sample Type" htmlFor="vit-sugar-type">
            <Select
              id="vit-sugar-type"
              value={bloodSugarType}
              onChange={(e) =>
                setBloodSugarType(e.target.value as "Fasting" | "PP" | "Random")
              }
              options={[
                { value: "Random", label: "Random" },
                { value: "Fasting", label: "Fasting" },
                { value: "PP", label: "Post-Prandial (PP)" },
              ]}
            />
          </FormField>
        </div>

        <FormField label="Notes" htmlFor="vit-notes">
          <Textarea
            id="vit-notes"
            rows={2}
            placeholder="Optional measurement remark…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>
      </div>
    </SideDrawer>
  );
}
