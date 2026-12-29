"use client";

import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormField,
  Input,
  Select,
} from "@/components/admin/ui";
import type {
  CaseCategory,
  ChiefComplaint,
  ConsultationMode,
  ConsultationVisit,
  HistoryPresentIllness,
  VisitType,
} from "@/lib/admin-case-types";
import { CASE_CATEGORIES, createBlankComplaint } from "@/lib/admin-cases";

export function VisitInfoSection({
  visit,
  doctorOptions,
  onChange,
}: {
  visit: ConsultationVisit;
  doctorOptions: string[];
  onChange: (patch: Partial<ConsultationVisit>) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
      <FormField label="Visit Date" htmlFor="ci-date">
        <DatePicker
          id="ci-date"
          value={visit.date}
          onChange={(e) => onChange({ date: e.target.value })}
        />
      </FormField>
      <FormField label="Visit Time" htmlFor="ci-time">
        <Input
          id="ci-time"
          type="time"
          value={visit.time}
          onChange={(e) => onChange({ time: e.target.value })}
        />
      </FormField>
      <FormField label="Assigned Doctor" htmlFor="ci-doc">
        <Select
          id="ci-doc"
          value={visit.assignedDoctor}
          onChange={(e) => onChange({ assignedDoctor: e.target.value })}
          options={doctorOptions.map((d) => ({ value: d, label: d }))}
        />
      </FormField>
      <FormField label="Consultation Mode" htmlFor="ci-mode">
        <Select
          id="ci-mode"
          value={visit.mode}
          onChange={(e) => onChange({ mode: e.target.value as ConsultationMode })}
          options={[
            { value: "Quick OPD Case", label: "Quick OPD Case" },
            { value: "Detailed Homeopathy Case", label: "Detailed Homeopathy Case" },
            { value: "Follow-up Consultation", label: "Follow-up Consultation" },
          ]}
        />
      </FormField>
      <FormField label="Visit Type" htmlFor="ci-type">
        <Select
          id="ci-type"
          value={visit.visitType}
          onChange={(e) => onChange({ visitType: e.target.value as VisitType })}
          options={[
            { value: "New Consultation", label: "New Consultation" },
            { value: "Follow-up", label: "Follow-up" },
            { value: "Acute Review", label: "Acute Review" },
            { value: "Tele-Review", label: "Tele-Review" },
            { value: "Walk-in", label: "Walk-in" },
          ]}
        />
      </FormField>
      <FormField label="Case Category" htmlFor="ci-cat">
        <Select
          id="ci-cat"
          value={visit.category}
          onChange={(e) => onChange({ category: e.target.value as CaseCategory })}
          options={CASE_CATEGORIES.map((c) => ({ value: c, label: c }))}
        />
      </FormField>
    </div>
  );
}

export function ChiefComplaintsSection({
  complaints,
  onChange,
}: {
  complaints: ChiefComplaint[];
  onChange: (next: ChiefComplaint[]) => void;
}) {
  const update = (id: string, patch: Partial<ChiefComplaint>) => {
    onChange(complaints.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= complaints.length) return;
    const copy = [...complaints];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      {complaints.map((cc, idx) => (
        <div
          key={cc.id}
          className="space-y-3 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#046c4b]">
              Complaint #{idx + 1}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                aria-label="Move complaint up"
                className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#edf6f2] disabled:opacity-35"
              >
                <ArrowUp className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === complaints.length - 1}
                onClick={() => move(idx, 1)}
                aria-label="Move complaint down"
                className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#edf6f2] disabled:opacity-35"
              >
                <ArrowDown className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChange([...complaints, createBlankComplaint()])}
                title="Add blank row"
                className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#d5dcdf] bg-white text-[#475458] hover:bg-[#edf6f2]"
              >
                <Copy className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={complaints.length <= 1}
                onClick={() => onChange(complaints.filter((c) => c.id !== cc.id))}
                aria-label="Remove complaint"
                className="grid size-7 cursor-pointer place-items-center rounded-md border border-[#fecdca] bg-white text-[#b42318] hover:bg-[#fef2f2] disabled:opacity-35"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <FormField label="Complaint (EN / GU / HI)" htmlFor={`cc-name-${cc.id}`}>
                <Input
                  id={`cc-name-${cc.id}`}
                  value={cc.complaint}
                  onChange={(e) => update(cc.id, { complaint: e.target.value })}
                  placeholder="Describe patient's presenting complaint..."
                />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Duration" htmlFor={`cc-dur-${cc.id}`}>
                <Input
                  id={`cc-dur-${cc.id}`}
                  value={cc.duration}
                  onChange={(e) => update(cc.id, { duration: e.target.value })}
                  placeholder="e.g. 5"
                />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Unit" htmlFor={`cc-unit-${cc.id}`}>
                <Select
                  id={`cc-unit-${cc.id}`}
                  value={cc.durationUnit}
                  onChange={(e) =>
                    update(cc.id, {
                      durationUnit: e.target.value as ChiefComplaint["durationUnit"],
                    })
                  }
                  options={[
                    { value: "Hours", label: "Hours" },
                    { value: "Days", label: "Days" },
                    { value: "Weeks", label: "Weeks" },
                    { value: "Months", label: "Months" },
                    { value: "Years", label: "Years" },
                  ]}
                />
              </FormField>
            </div>
            <div className="sm:col-span-2">
              <FormField label="Severity (0–10)" htmlFor={`cc-sev-${cc.id}`}>
                <Input
                  id={`cc-sev-${cc.id}`}
                  type="number"
                  min={0}
                  max={10}
                  value={cc.severity ?? ""}
                  onChange={(e) =>
                    update(cc.id, {
                      severity: e.target.value === "" ? undefined : Math.max(0, Math.min(10, Number(e.target.value))),
                    })
                  }
                  placeholder="Optional"
                />
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField label="Location" htmlFor={`cc-loc-${cc.id}`}>
              <Input
                id={`cc-loc-${cc.id}`}
                value={cc.location ?? ""}
                onChange={(e) => update(cc.id, { location: e.target.value })}
                placeholder="Site / region"
              />
            </FormField>
            <FormField label="Sensation / Character" htmlFor={`cc-sen-${cc.id}`}>
              <Input
                id={`cc-sen-${cc.id}`}
                value={cc.sensation ?? ""}
                onChange={(e) => update(cc.id, { sensation: e.target.value })}
                placeholder="e.g. Burning, throbbing"
              />
            </FormField>
            <FormField label="Onset" htmlFor={`cc-on-${cc.id}`}>
              <Input
                id={`cc-on-${cc.id}`}
                value={cc.onset ?? ""}
                onChange={(e) => update(cc.id, { onset: e.target.value })}
                placeholder="Sudden / gradual"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Aggravating Factors" htmlFor={`cc-agg-${cc.id}`}>
              <Input
                id={`cc-agg-${cc.id}`}
                value={cc.aggravatingFactors ?? ""}
                onChange={(e) => update(cc.id, { aggravatingFactors: e.target.value })}
                placeholder="What makes it worse?"
              />
            </FormField>
            <FormField label="Relieving Factors" htmlFor={`cc-rel-${cc.id}`}>
              <Input
                id={`cc-rel-${cc.id}`}
                value={cc.relievingFactors ?? ""}
                onChange={(e) => update(cc.id, { relievingFactors: e.target.value })}
                placeholder="What gives relief?"
              />
            </FormField>
          </div>

          <FormField label="Associated Symptoms / Notes" htmlFor={`cc-assoc-${cc.id}`}>
            <AutoTextarea
              id={`cc-assoc-${cc.id}`}
              value={cc.associatedSymptoms ?? ""}
              onChange={(e) => update(cc.id, { associatedSymptoms: e.target.value })}
              placeholder="Concomitant symptoms or clinician notes..."
              minRows={1}
            />
          </FormField>
        </div>
      ))}

      <Button
        variant="outline"
        size="sm"
        icon={Plus}
        onClick={() => onChange([...complaints, createBlankComplaint()])}
      >
        Add Another Complaint
      </Button>
    </div>
  );
}

export function HistoryPresentIllnessSection({
  hpi,
  previousHpi,
  onChange,
}: {
  hpi: HistoryPresentIllness;
  previousHpi?: HistoryPresentIllness;
  onChange: (next: HistoryPresentIllness) => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="space-y-3.5">
      {previousHpi?.description && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            icon={Copy}
            onClick={() => setConfirmOpen(true)}
          >
            Copy Previous HPI
          </Button>
        </div>
      )}

      <FormField label="Detailed History of Present Illness" htmlFor="hpi-desc">
        <AutoTextarea
          id="hpi-desc"
          value={hpi.description ?? ""}
          onChange={(e) => onChange({ ...hpi, description: e.target.value })}
          placeholder="Chronological narrative of symptom onset, progression, and patient's description..."
          minRows={3}
        />
      </FormField>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField label="Progression" htmlFor="hpi-prog">
          <Input
            id="hpi-prog"
            value={hpi.progression ?? ""}
            onChange={(e) => onChange({ ...hpi, progression: e.target.value })}
            placeholder="Worsening / stable / intermittent"
          />
        </FormField>
        <FormField label="Triggering Events" htmlFor="hpi-trig">
          <Input
            id="hpi-trig"
            value={hpi.triggeringEvents ?? ""}
            onChange={(e) => onChange({ ...hpi, triggeringEvents: e.target.value })}
            placeholder="Exposure, stress, diet, injury..."
          />
        </FormField>
        <FormField label="Previous Treatments Taken" htmlFor="hpi-tx">
          <AutoTextarea
            id="hpi-tx"
            value={hpi.previousTreatments ?? ""}
            onChange={(e) => onChange({ ...hpi, previousTreatments: e.target.value })}
            minRows={2}
          />
        </FormField>
        <FormField label="Response to Previous Treatment" htmlFor="hpi-resp">
          <AutoTextarea
            id="hpi-resp"
            value={hpi.previousResponse ?? ""}
            onChange={(e) => onChange({ ...hpi, previousResponse: e.target.value })}
            minRows={2}
          />
        </FormField>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Copy previous HPI?"
        description="This will replace the current History of Present Illness fields with values from the previous consultation visit."
        confirmLabel="Copy HPI"
        cancelLabel="Cancel"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (previousHpi) onChange({ ...previousHpi });
          setConfirmOpen(false);
        }}
      />
    </div>
  );
}
