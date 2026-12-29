"use client";

import { Plus, Trash2 } from "lucide-react";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import { Button, FormField, Input, Select } from "@/components/admin/ui";
import type {
  FamilyHistoryEntry,
  PastConditionState,
  PastMedicalHistory,
  PersonalHistory,
  VitalsEntry,
} from "@/lib/admin-case-types";
import { cToF, computeBmi, fToC } from "@/lib/admin-cases";
import type { VitalRecord } from "@/lib/admin-types";

export function VitalsSection({
  vitals,
  previousVital,
  onChange,
}: {
  vitals: VitalsEntry;
  previousVital?: VitalRecord | null;
  onChange: (next: VitalsEntry) => void;
}) {
  const numOrUndef = (raw: string) =>
    raw.trim() === "" ? undefined : Number.isFinite(Number(raw)) ? Number(raw) : undefined;

  const updateWithBmi = (patch: Partial<VitalsEntry>) => {
    const next: VitalsEntry = { ...vitals, ...patch };
    next.bmi = computeBmi(next.weightKg, next.heightCm);
    onChange(next);
  };

  const toggleTempUnit = (unit: "F" | "C") => {
    if (vitals.temperatureUnit === unit) return;
    const converted =
      vitals.temperature !== undefined
        ? unit === "C"
          ? fToC(vitals.temperature)
          : cToF(vitals.temperature)
        : undefined;
    onChange({ ...vitals, temperatureUnit: unit, temperature: converted });
  };

  return (
    <div className="space-y-3.5">
      {previousVital && (
        <div className="rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-[11.5px] text-[#526063]">
          <strong>Previous ({previousVital.date}):</strong>{" "}
          {previousVital.bpSystolic && previousVital.bpDiastolic
            ? `BP ${previousVital.bpSystolic}/${previousVital.bpDiastolic} · `
            : ""}
          {previousVital.pulse ? `Pulse ${previousVital.pulse} bpm · ` : ""}
          {previousVital.temperatureF ? `Temp ${previousVital.temperatureF}°F · ` : ""}
          {previousVital.weightKg ? `Wt ${previousVital.weightKg} kg · ` : ""}
          {previousVital.spo2 ? `SpO2 ${previousVital.spo2}%` : ""}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <FormField label="BP Systolic" htmlFor="vt-sys">
          <Input
            id="vt-sys"
            type="number"
            value={vitals.bpSystolic ?? ""}
            onChange={(e) => updateWithBmi({ bpSystolic: numOrUndef(e.target.value) })}
            placeholder="mmHg"
          />
        </FormField>
        <FormField label="BP Diastolic" htmlFor="vt-dia">
          <Input
            id="vt-dia"
            type="number"
            value={vitals.bpDiastolic ?? ""}
            onChange={(e) => updateWithBmi({ bpDiastolic: numOrUndef(e.target.value) })}
            placeholder="mmHg"
          />
        </FormField>
        <FormField label="Pulse (bpm)" htmlFor="vt-pulse">
          <Input
            id="vt-pulse"
            type="number"
            value={vitals.pulse ?? ""}
            onChange={(e) => updateWithBmi({ pulse: numOrUndef(e.target.value) })}
            placeholder="bpm"
          />
        </FormField>
        <FormField label="Temperature" htmlFor="vt-temp">
          <div className="flex gap-1">
            <Input
              id="vt-temp"
              type="number"
              step="0.1"
              value={vitals.temperature ?? ""}
              onChange={(e) => updateWithBmi({ temperature: numOrUndef(e.target.value) })}
              placeholder={`°${vitals.temperatureUnit}`}
            />
            <button
              type="button"
              onClick={() => toggleTempUnit(vitals.temperatureUnit === "F" ? "C" : "F")}
              className="shrink-0 cursor-pointer rounded-lg border border-[#d5dcdf] bg-[#fafbfb] px-2 text-[11.5px] font-semibold text-[#046c4b] hover:bg-[#edf6f2]"
            >
              °{vitals.temperatureUnit}
            </button>
          </div>
        </FormField>
        <FormField label="SpO2 (%)" htmlFor="vt-spo2">
          <Input
            id="vt-spo2"
            type="number"
            value={vitals.spo2 ?? ""}
            onChange={(e) => updateWithBmi({ spo2: numOrUndef(e.target.value) })}
            placeholder="%"
          />
        </FormField>
        <FormField label="Resp. Rate" htmlFor="vt-rr">
          <Input
            id="vt-rr"
            type="number"
            value={vitals.respiratoryRate ?? ""}
            onChange={(e) => updateWithBmi({ respiratoryRate: numOrUndef(e.target.value) })}
            placeholder="/min"
          />
        </FormField>
        <FormField label="Weight (kg)" htmlFor="vt-wt">
          <Input
            id="vt-wt"
            type="number"
            step="0.1"
            value={vitals.weightKg ?? ""}
            onChange={(e) => updateWithBmi({ weightKg: numOrUndef(e.target.value) })}
            placeholder="kg"
          />
        </FormField>
        <FormField label="Height (cm)" htmlFor="vt-ht">
          <Input
            id="vt-ht"
            type="number"
            step="0.1"
            value={vitals.heightCm ?? ""}
            onChange={(e) => updateWithBmi({ heightCm: numOrUndef(e.target.value) })}
            placeholder="cm"
          />
        </FormField>
        <FormField label="BMI (auto)" htmlFor="vt-bmi">
          <Input
            id="vt-bmi"
            readOnly
            value={vitals.bmi !== undefined ? `${vitals.bmi} kg/m²` : ""}
            placeholder="Auto-computed"
            className="bg-[#f4f7f6] font-mono text-[#046c4b]"
          />
        </FormField>
        <FormField label="Blood Sugar (mg/dL)" htmlFor="vt-bs">
          <Input
            id="vt-bs"
            type="number"
            value={vitals.bloodSugar ?? ""}
            onChange={(e) => updateWithBmi({ bloodSugar: numOrUndef(e.target.value) })}
            placeholder="mg/dL"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <FormField label="Blood Sugar Type" htmlFor="vt-bst">
          <Select
            id="vt-bst"
            value={vitals.bloodSugarType ?? ""}
            onChange={(e) =>
              updateWithBmi({
                bloodSugarType: e.target.value
                  ? (e.target.value as VitalsEntry["bloodSugarType"])
                  : undefined,
              })
            }
            options={[
              { value: "", label: "Not specified" },
              { value: "Fasting", label: "Fasting" },
              { value: "PP", label: "Post-prandial (PP)" },
              { value: "Random", label: "Random" },
            ]}
          />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Vitals Notes" htmlFor="vt-notes">
            <Input
              id="vt-notes"
              value={vitals.notes ?? ""}
              onChange={(e) => onChange({ ...vitals, notes: e.target.value })}
              placeholder="Measurement context or remarks (blank allowed)..."
            />
          </FormField>
        </div>
      </div>
    </div>
  );
}

export function PastMedicalHistorySection({
  history,
  onChange,
}: {
  history: PastMedicalHistory;
  onChange: (next: PastMedicalHistory) => void;
}) {
  const updateCondition = (idx: number, state: PastConditionState, details?: string) => {
    const next = history.conditions.map((c, i) =>
      i === idx ? { ...c, state, details: details !== undefined ? details : c.details } : c,
    );
    onChange({ ...history, conditions: next });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {history.conditions.map((cond, idx) => (
          <div
            key={cond.name}
            className="flex items-center justify-between gap-2 rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-[12.5px]"
          >
            <span className="truncate font-medium text-[#162123]">{cond.name}</span>
            <Select
              aria-label={cond.name}
              value={cond.state}
              onChange={(e) => updateCondition(idx, e.target.value as PastConditionState)}
              options={[
                { value: "Not recorded", label: "Not recorded" },
                { value: "Present", label: "Present" },
                { value: "Absent", label: "Absent" },
                { value: "Unknown", label: "Unknown" },
              ]}
              className="h-8 w-[124px] text-[12px]"
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Previous Illnesses" htmlFor="pmh-ill">
          <AutoTextarea
            id="pmh-ill"
            value={history.previousIllnesses ?? ""}
            onChange={(e) => onChange({ ...history, previousIllnesses: e.target.value })}
            minRows={2}
          />
        </FormField>
        <FormField label="Surgeries & Hospitalizations" htmlFor="pmh-surg">
          <AutoTextarea
            id="pmh-surg"
            value={history.surgeries ?? ""}
            onChange={(e) => onChange({ ...history, surgeries: e.target.value })}
            minRows={2}
          />
        </FormField>
        <FormField label="Known Allergies" htmlFor="pmh-alg">
          <AutoTextarea
            id="pmh-alg"
            value={history.allergies ?? ""}
            onChange={(e) => onChange({ ...history, allergies: e.target.value })}
            minRows={2}
          />
        </FormField>
        <FormField label="Current Medications" htmlFor="pmh-meds">
          <AutoTextarea
            id="pmh-meds"
            value={history.currentMedications ?? ""}
            onChange={(e) => onChange({ ...history, currentMedications: e.target.value })}
            minRows={2}
          />
        </FormField>
      </div>
    </div>
  );
}

export function FamilyHistorySection({
  entries,
  onChange,
}: {
  entries: FamilyHistoryEntry[];
  onChange: (next: FamilyHistoryEntry[]) => void;
}) {
  const addEntry = () => {
    onChange([
      ...entries,
      { id: `fh-${Date.now()}`, relation: "", condition: "", status: "", notes: "" },
    ]);
  };

  return (
    <div className="space-y-3">
      {entries.length === 0 ? (
        <p className="text-[12.5px] text-[#7a878a]">No family history entries added yet.</p>
      ) : (
        entries.map((e) => (
          <div
            key={e.id}
            className="grid grid-cols-1 gap-2 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <Input
                value={e.relation}
                onChange={(ev) =>
                  onChange(entries.map((x) => (x.id === e.id ? { ...x, relation: ev.target.value } : x)))
                }
                placeholder="Relation (e.g. Father)"
              />
            </div>
            <div className="sm:col-span-4">
              <Input
                value={e.condition}
                onChange={(ev) =>
                  onChange(entries.map((x) => (x.id === e.id ? { ...x, condition: ev.target.value } : x)))
                }
                placeholder="Condition"
              />
            </div>
            <div className="sm:col-span-4">
              <Input
                value={e.notes ?? ""}
                onChange={(ev) =>
                  onChange(entries.map((x) => (x.id === e.id ? { ...x, notes: ev.target.value } : x)))
                }
                placeholder="Age / notes / optional patient ID"
              />
            </div>
            <div className="flex justify-end sm:col-span-1">
              <button
                type="button"
                aria-label="Remove entry"
                onClick={() => onChange(entries.filter((x) => x.id !== e.id))}
                className="grid size-9 cursor-pointer place-items-center rounded-lg border border-[#fecdca] bg-white text-[#b42318] hover:bg-[#fef2f2]"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))
      )}
      <Button variant="outline" size="sm" icon={Plus} onClick={addEntry}>
        Add Family History Entry
      </Button>
    </div>
  );
}

export function PersonalHistorySection({
  history,
  onChange,
}: {
  history: PersonalHistory;
  onChange: (next: PersonalHistory) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <FormField label="Diet" htmlFor="ph-diet">
        <Input
          id="ph-diet"
          value={history.diet ?? ""}
          onChange={(e) => onChange({ ...history, diet: e.target.value })}
          placeholder="Vegetarian / mixed / timings"
        />
      </FormField>
      <FormField label="Sleep Pattern" htmlFor="ph-sleep">
        <Input
          id="ph-sleep"
          value={history.sleepPattern ?? ""}
          onChange={(e) => onChange({ ...history, sleepPattern: e.target.value })}
          placeholder="Duration & quality"
        />
      </FormField>
      <FormField label="Water Intake" htmlFor="ph-water">
        <Input
          id="ph-water"
          value={history.waterIntake ?? ""}
          onChange={(e) => onChange({ ...history, waterIntake: e.target.value })}
          placeholder="Approx. liters/day"
        />
      </FormField>
      <FormField label="Bowel Habits" htmlFor="ph-bowel">
        <Input
          id="ph-bowel"
          value={history.bowelHabits ?? ""}
          onChange={(e) => onChange({ ...history, bowelHabits: e.target.value })}
        />
      </FormField>
      <FormField label="Bladder Habits" htmlFor="ph-bladder">
        <Input
          id="ph-bladder"
          value={history.bladderHabits ?? ""}
          onChange={(e) => onChange({ ...history, bladderHabits: e.target.value })}
        />
      </FormField>
      <FormField label="Substance / Addiction History" htmlFor="ph-sub">
        <Input
          id="ph-sub"
          value={history.substanceHabits ?? ""}
          onChange={(e) => onChange({ ...history, substanceHabits: e.target.value })}
          placeholder="Tea, coffee, tobacco, etc."
        />
      </FormField>
      <div className="sm:col-span-2 lg:col-span-3">
        <FormField label="Occupation & Lifestyle Notes" htmlFor="ph-life">
          <AutoTextarea
            id="ph-life"
            value={history.lifestyleNotes ?? ""}
            onChange={(e) => onChange({ ...history, lifestyleNotes: e.target.value })}
            minRows={2}
          />
        </FormField>
      </div>
    </div>
  );
}
