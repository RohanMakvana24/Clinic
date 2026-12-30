"use client";

import {
  AlertTriangle,
  CalendarPlus,
  ExternalLink,
  UserPlus,
} from "lucide-react";
import { useSimple } from "../simple/Mode";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormField,
  Input,
  Select,
  SideDrawer,
  Textarea,
} from "@/components/admin/ui";
import {
  parseAllergiesToList,
  savePatientDraft,
} from "@/lib/admin-patient-draft";
import { nextSequenceId } from "@/lib/admin-store";
import type { Gender, Patient } from "@/lib/admin-types";

type QuickPatientDrawerProps = {
  onClose: () => void;
  onSaved: (patient: Patient, bookAfter: boolean) => void;
  onViewExisting?: (patientId: string) => void;
  onError?: (message: string) => void;
};

const BLOOD_GROUPS = [
  "Unknown",
  "A+",
  "A-",
  "B+",
  "B-",
  "O+",
  "O-",
  "AB+",
  "AB-",
] as const;

function calcAgeFromDOB(dobISO: string): number {
  const dob = new Date(`${dobISO}T12:00:00`);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return Math.max(0, Math.min(120, age));
}

function maskIndianMobile(digits: string): string {
  const clean = digits.replace(/\D/g, "").slice(-10);
  if (clean.length < 10) return clean;
  return `+91 ${clean.slice(0, 2)}•••• ${clean.slice(6)}`;
}

export function QuickPatientDrawer({
  onClose,
  onSaved,
  onViewExisting,
  onError,
}: QuickPatientDrawerProps) {
  const router = useRouter();
  const simple = useSimple();
  const { state, actions } = useClinicStore();

  const nextId = useMemo(
    () =>
      nextSequenceId(
        "AC",
        (state?.patients ?? []).map((p) => p.id),
      ),
    [state?.patients],
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [ageMode, setAgeMode] = useState<"age" | "dob">("age");
  const [age, setAge] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<Gender>("Female");
  const [bloodGroup, setBloodGroup] = useState<Patient["bloodGroup"]>("O+");
  const [address, setAddress] = useState("");
  const [allergies, setAllergies] = useState("");
  const [medicalNotes, setMedicalNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isDirty = Boolean(
    name.trim() ||
      phone.trim() ||
      age.trim() ||
      dob.trim() ||
      address.trim() ||
      allergies.trim() ||
      medicalNotes.trim(),
  );

  const duplicateMatches = useMemo(() => {
    if (!state) return [];
    const nameQ = name.trim().toLowerCase();
    const digits = phone.replace(/\D/g, "");
    const tail4 = digits.length >= 4 ? digits.slice(-4) : "";
    if (nameQ.length < 3 && !tail4) return [];

    return state.patients
      .filter((p) => {
        const nameMatch =
          nameQ.length >= 3 && p.name.toLowerCase().includes(nameQ);
        const phoneTail = p.phone.replace(/\D/g, "").slice(-4);
        const phoneMatch = Boolean(tail4 && phoneTail === tail4);
        return nameMatch || phoneMatch;
      })
      .slice(0, 3);
  }, [state, name, phone]);

  const handleRequestClose = () => {
    if (isDirty) {
      setConfirmDiscard(true);
    } else {
      onClose();
    }
  };

  const validate = (): { ok: boolean; parsedAge: number } => {
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) {
      nextErrors.name = "Enter the patient's full name.";
    }
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      nextErrors.phone = "Enter a valid 10-digit mobile number.";
    }
    let parsedAge = 0;
    if (ageMode === "age") {
      parsedAge = Number(age);
      if (!age.trim() || !Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120) {
        nextErrors.age = "Enter an age between 0 and 120.";
      }
    } else {
      if (!dob) {
        nextErrors.dob = "Select date of birth.";
      } else {
        parsedAge = calcAgeFromDOB(dob);
      }
    }
    setErrors(nextErrors);
    return { ok: Object.keys(nextErrors).length === 0, parsedAge: Math.round(parsedAge) };
  };

  const handleSave = (bookAfter: boolean) => {
    const { ok, parsedAge } = validate();
    if (!ok) {
      onError?.("Please review the highlighted patient details.");
      return;
    }

    const digits = phone.replace(/\D/g, "");
    const areaText = address.trim() || "Rajkot Central";
    const patient = actions.createPatient({
      name: name.trim(),
      phone: maskIndianMobile(digits),
      age: parsedAge,
      dob: ageMode === "dob" && dob ? dob : undefined,
      gender,
      bloodGroup,
      area: areaText,
      city: "Rajkot",
      allergies: allergies.trim() || "None known",
      medicalNotes: medicalNotes.trim() || undefined,
      status: "Active",
    });

    onSaved(patient, bookAfter);
  };

  return (
    <>
      <SideDrawer
        open={true}
        onClose={handleRequestClose}
        title="Register Patient"
        description="Add a new patient profile to the centralized clinic directory."
        widthClass="max-w-[500px]"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={handleRequestClose}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={CalendarPlus}
              onClick={() => handleSave(true)}
            >
              Save &amp; Book Appointment
            </Button>
            <Button size="sm" icon={UserPlus} onClick={() => handleSave(false)}>
              Save Patient
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Auto-generated ID banner + Full Registration handoff */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cde3d9] bg-[#edf6f2] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] font-medium text-[#1b4a3a]">
                Patient ID
              </span>
              <span className="font-mono text-[13.5px] font-semibold text-[#046c4b] tabular-nums">
                {nextId}
              </span>
            </div>
            {!simple && <button
              type="button"
              onClick={() => {
                savePatientDraft(
                  {
                    name: name.trim(),
                    phone: phone.trim(),
                    dob: ageMode === "dob" ? dob : "",
                    age: ageMode === "age" ? age : "",
                    gender,
                    bloodGroup,
                    area: address.trim(),
                    allergiesList: parseAllergiesToList(allergies),
                    medicalNotes: medicalNotes.trim(),
                  },
                  "quick-drawer",
                );
                onClose();
                router.push("/admin/patients/new");
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#b4d7c7] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#046c4b] transition-colors hover:bg-[#f7fbf9]"
            >
              <span>Open Full Registration</span>
              <ExternalLink className="size-3" aria-hidden="true" />
            </button>}
          </div>

          {/* Duplicate warning */}
          {duplicateMatches.length > 0 && (
            <div
              role="status"
              className="rounded-xl border border-[#f5d08a] bg-[#fffbeb] p-3.5 text-[12.5px] text-[#78350f]"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#d97706]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">Possible duplicate patient found</p>
                  <ul className="mt-1.5 space-y-1">
                    {duplicateMatches.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          <span className="font-medium">{m.name}</span>{" "}
                          <span className="font-mono text-[11.5px] text-[#92400e]">
                            ({m.id} · {m.phone})
                          </span>
                        </span>
                        {!simple && onViewExisting && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onViewExisting(m.id);
                            }}
                            className="shrink-0 cursor-pointer text-[11.5px] font-semibold text-[#046c4b] hover:underline"
                          >
                            View
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          <FormField label="Full Name" htmlFor="qp-name" required error={errors.name}>
            <Input
              id="qp-name"
              placeholder="e.g. Bhaveshbhai Patel"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
              }}
              invalid={Boolean(errors.name)}
              autoFocus
            />
          </FormField>

          <FormField
            label="Mobile Number"
            htmlFor="qp-phone"
            required
            hint="Stored in masked format for privacy inside this demo."
            error={errors.phone}
          >
            <Input
              id="qp-phone"
              type="tel"
              inputMode="numeric"
              placeholder="e.g. 9825012345"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: "" }));
              }}
              invalid={Boolean(errors.phone)}
            />
          </FormField>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#162123]">
                Age / Date of Birth <span className="text-[#b42318]">*</span>
              </span>
              <div className="inline-flex rounded-lg border border-[#dce3e1] bg-[#f6f8fa] p-0.5 text-[11.5px]">
                <button
                  type="button"
                  onClick={() => setAgeMode("age")}
                  className={`cursor-pointer rounded-md px-2 py-0.5 font-medium transition-colors ${
                    ageMode === "age"
                      ? "bg-white text-[#046c4b] shadow-xs"
                      : "text-[#647175]"
                  }`}
                >
                  Age
                </button>
                <button
                  type="button"
                  onClick={() => setAgeMode("dob")}
                  className={`cursor-pointer rounded-md px-2 py-0.5 font-medium transition-colors ${
                    ageMode === "dob"
                      ? "bg-white text-[#046c4b] shadow-xs"
                      : "text-[#647175]"
                  }`}
                >
                  DOB
                </button>
              </div>
            </div>

            {ageMode === "age" ? (
              <div>
                <Input
                  id="qp-age"
                  type="number"
                  min={0}
                  max={120}
                  placeholder="Years (e.g. 34)"
                  value={age}
                  onChange={(e) => {
                    setAge(e.target.value);
                    if (errors.age) setErrors((prev) => ({ ...prev, age: "" }));
                  }}
                  invalid={Boolean(errors.age)}
                />
                {errors.age && (
                  <p role="alert" className="mt-1 text-[12px] text-[#b42318]">
                    {errors.age}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <DatePicker
                  id="qp-dob"
                  value={dob}
                  onChange={(e) => {
                    setDob(e.target.value);
                    if (errors.dob) setErrors((prev) => ({ ...prev, dob: "" }));
                  }}
                  invalid={Boolean(errors.dob)}
                />
                {dob && (
                  <p className="mt-1 text-[11.5px] text-[#647175]">
                    Calculated age: {calcAgeFromDOB(dob)} years
                  </p>
                )}
                {errors.dob && (
                  <p role="alert" className="mt-1 text-[12px] text-[#b42318]">
                    {errors.dob}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <FormField label="Gender" htmlFor="qp-gender" required>
              <Select
                id="qp-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                options={[
                  { value: "Female", label: "Female" },
                  { value: "Male", label: "Male" },
                  { value: "Other", label: "Other" },
                ]}
              />
            </FormField>

            <FormField label="Blood Group" htmlFor="qp-blood">
              <Select
                id="qp-blood"
                value={bloodGroup}
                onChange={(e) =>
                  setBloodGroup(e.target.value as Patient["bloodGroup"])
                }
                options={BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg }))}
              />
            </FormField>
          </div>

          <FormField
            label="Address / Area"
            htmlFor="qp-address"
            hint="Defaults to Rajkot if locality is left blank."
          >
            <Input
              id="qp-address"
              placeholder="e.g. Kalavad Road, Near Crystal Mall"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </FormField>

          <FormField label="Allergies" htmlFor="qp-allergies">
            <Input
              id="qp-allergies"
              placeholder="e.g. Dust, Penicillin, or None known"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
            />
          </FormField>

          <FormField label="Medical Notes" htmlFor="qp-notes">
            <Textarea
              id="qp-notes"
              rows={3}
              placeholder="Brief history, chronic conditions, or key remarks…"
              value={medicalNotes}
              onChange={(e) => setMedicalNotes(e.target.value)}
            />
          </FormField>
        </div>
      </SideDrawer>

      <ConfirmDialog
        open={confirmDiscard}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        title="Discard unsaved patient?"
        description="You have entered patient details that haven't been saved yet. Closing now will discard your changes."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
      />
    </>
  );
}
