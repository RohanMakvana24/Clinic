"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import {
  Button,
  DatePicker,
  FormField,
  Input,
  Select,
  SideDrawer,
} from "@/components/admin/ui";

export type PatientAdvancedFilters = {
  gender: "" | "Female" | "Male" | "Other";
  ageMin: string;
  ageMax: string;
  bloodGroup: string;
  regFrom: string;
  regTo: string;
  lastVisitFrom: string;
  lastVisitTo: string;
  paymentStatus: "" | "Paid" | "Partial" | "Pending" | "No Invoices";
  patientStatus: "" | "Active" | "Inactive" | "Archived";
};

export const EMPTY_PATIENT_FILTERS: PatientAdvancedFilters = {
  gender: "",
  ageMin: "",
  ageMax: "",
  bloodGroup: "",
  regFrom: "",
  regTo: "",
  lastVisitFrom: "",
  lastVisitTo: "",
  paymentStatus: "",
  patientStatus: "",
};

export function countActiveAdvancedFilters(f: PatientAdvancedFilters): number {
  return Object.values(f).filter((v) => v.trim().length > 0).length;
}

type PatientFilterDrawerProps = {
  initialFilters: PatientAdvancedFilters;
  onApply: (next: PatientAdvancedFilters) => void;
  onClose: () => void;
};

const BLOOD_GROUPS = ["Unknown", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export function PatientFilterDrawer({
  initialFilters,
  onApply,
  onClose,
}: PatientFilterDrawerProps) {
  const [draft, setDraft] = useState<PatientAdvancedFilters>(initialFilters);

  const patch = <K extends keyof PatientAdvancedFilters>(
    key: K,
    value: PatientAdvancedFilters[K],
  ) => setDraft((prev) => ({ ...prev, [key]: value }));

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title="Advanced Patient Filters"
      description="Narrow patient records by demographics, dates, and billing status."
      footer={
        <>
          <Button
            variant="outline"
            size="sm"
            icon={RotateCcw}
            onClick={() => setDraft(EMPTY_PATIENT_FILTERS)}
          >
            Reset
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Apply Filters
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3.5">
          <FormField label="Gender" htmlFor="pf-gender">
            <Select
              id="pf-gender"
              value={draft.gender}
              onChange={(e) =>
                patch("gender", e.target.value as PatientAdvancedFilters["gender"])
              }
              options={[
                { value: "", label: "All genders" },
                { value: "Female", label: "Female" },
                { value: "Male", label: "Male" },
                { value: "Other", label: "Other" },
              ]}
            />
          </FormField>

          <FormField label="Blood Group" htmlFor="pf-blood">
            <Select
              id="pf-blood"
              value={draft.bloodGroup}
              onChange={(e) => patch("bloodGroup", e.target.value)}
              options={[
                { value: "", label: "All groups" },
                ...BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg })),
              ]}
            />
          </FormField>
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-[#162123]">
            Age Range (Years)
          </span>
          <div className="grid grid-cols-2 gap-3">
            <Input
              type="number"
              min={0}
              max={120}
              placeholder="Min age"
              aria-label="Minimum age"
              value={draft.ageMin}
              onChange={(e) => patch("ageMin", e.target.value)}
            />
            <Input
              type="number"
              min={0}
              max={120}
              placeholder="Max age"
              aria-label="Maximum age"
              value={draft.ageMax}
              onChange={(e) => patch("ageMax", e.target.value)}
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-[#162123]">
            Registration Date Range
          </span>
          <div className="grid grid-cols-2 gap-3">
            <DatePicker
              aria-label="Registered from"
              value={draft.regFrom}
              onChange={(e) => patch("regFrom", e.target.value)}
            />
            <DatePicker
              aria-label="Registered to"
              value={draft.regTo}
              min={draft.regFrom || undefined}
              onChange={(e) => patch("regTo", e.target.value)}
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-[#162123]">
            Last Visit Date Range
          </span>
          <div className="grid grid-cols-2 gap-3">
            <DatePicker
              aria-label="Last visit from"
              value={draft.lastVisitFrom}
              onChange={(e) => patch("lastVisitFrom", e.target.value)}
            />
            <DatePicker
              aria-label="Last visit to"
              value={draft.lastVisitTo}
              min={draft.lastVisitFrom || undefined}
              onChange={(e) => patch("lastVisitTo", e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <FormField label="Payment Status" htmlFor="pf-pay">
            <Select
              id="pf-pay"
              value={draft.paymentStatus}
              onChange={(e) =>
                patch(
                  "paymentStatus",
                  e.target.value as PatientAdvancedFilters["paymentStatus"],
                )
              }
              options={[
                { value: "", label: "All statuses" },
                { value: "Paid", label: "Paid" },
                { value: "Partial", label: "Partial" },
                { value: "Pending", label: "Pending" },
                { value: "No Invoices", label: "No Invoices" },
              ]}
            />
          </FormField>

          <FormField label="Patient Status" htmlFor="pf-status">
            <Select
              id="pf-status"
              value={draft.patientStatus}
              onChange={(e) =>
                patch(
                  "patientStatus",
                  e.target.value as PatientAdvancedFilters["patientStatus"],
                )
              }
              options={[
                { value: "", label: "Any status" },
                { value: "Active", label: "Active" },
                { value: "Inactive", label: "Inactive" },
                { value: "Archived", label: "Archived" },
              ]}
            />
          </FormField>
        </div>
      </div>
    </SideDrawer>
  );
}
