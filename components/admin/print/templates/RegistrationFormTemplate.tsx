"use client";

import { formatDate } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import type { PrintTemplateConfig } from "@/lib/admin-print";
import type { Patient } from "@/lib/admin-types";
import {
  BlankWritingLines,
  ClinicLetterhead,
  PrintFooter,
  SignatureBlock,
} from "../PrintPrimitives";

function FieldCell({
  label,
  value,
  span = 1,
  blank = false,
}: {
  label: string;
  value?: string | null;
  span?: number;
  blank?: boolean;
}) {
  return (
    <div
      style={{ gridColumn: `span ${span} / span ${span}` }}
      className="border-b border-[#d5dcdf] pb-1.5"
    >
      <p className="text-[8.5px] font-semibold uppercase tracking-wider text-[#647175]">
        {label}
      </p>
      <p className="mt-0.5 min-h-[16px] text-[11px] font-medium text-[#162123]">
        {blank ? "" : value?.trim() || "—"}
      </p>
    </div>
  );
}

function SectionHeading({
  title,
  mono,
}: {
  title: string;
  mono: boolean;
}) {
  return (
    <h3
      className="mb-2 border-l-[2.5px] pl-2 text-[10px] font-bold uppercase tracking-wider"
      style={{
        borderColor: mono ? "#111111" : "#046c4b",
        color: mono ? "#111111" : "#046c4b",
      }}
    >
      {title}
    </h3>
  );
}

export function RegistrationFormTemplate({
  patient,
  config,
}: {
  patient?: Patient | null;
  config: PrintTemplateConfig;
}) {
  const isBlank = config.blankForm || !patient;
  const mono = config.colorMode === "monochrome";
  const accent = mono ? "#111111" : "#046c4b";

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
        docLabel="Patient Registration Form"
        rightSlot={
          <div className="text-right">
            <p className="text-[8.5px] font-bold uppercase tracking-wider text-[#647175]">
              {isBlank ? "Blank Intake Form" : "Registration No."}
            </p>
            <p
              className="font-mono text-[13px] font-bold tabular-nums"
              style={{ color: accent }}
            >
              {isBlank ? "AC-________" : patient.id}
            </p>
            <p className="text-[9.5px] text-[#526063] tabular-nums">
              Date: {isBlank ? "____ / ____ / ______" : formatDate(patient.createdAt)}
            </p>
          </div>
        }
      />

      {/* Personal Information + Photo Box */}
      <section className="print-avoid-break">
        <SectionHeading title="Personal Information" mono={mono} />
        <div className="flex items-start gap-4">
          <div className="grid flex-1 grid-cols-3 gap-x-4 gap-y-2.5">
            <FieldCell
              label="Full Name"
              value={
                patient
                  ? [patient.title, patient.name].filter(Boolean).join(" ")
                  : ""
              }
              span={2}
              blank={isBlank}
            />
            <FieldCell
              label="Gender"
              value={patient?.gender}
              blank={isBlank}
            />
            <FieldCell
              label="Date of Birth"
              value={patient?.dob ? formatDate(patient.dob) : ""}
              blank={isBlank}
            />
            <FieldCell
              label="Age"
              value={
                patient
                  ? formatPatientAge(
                      patient.age,
                      patient.ageUnit,
                      patient.ageIsApprox,
                    )
                  : ""
              }
              blank={isBlank}
            />
            <FieldCell
              label="Blood Group"
              value={patient?.bloodGroup}
              blank={isBlank}
            />
            <FieldCell
              label="Preferred Language"
              value={patient?.preferredLanguage}
              blank={isBlank}
            />
            <FieldCell
              label="Occupation"
              value={patient?.occupation}
              blank={isBlank}
            />
            <FieldCell
              label="Marital Status"
              value={patient?.maritalStatus}
              blank={isBlank}
            />
          </div>

          <div className="grid h-[33mm] w-[26mm] shrink-0 place-items-center overflow-hidden rounded border border-dashed border-[#9ba8a3] bg-[#fafbfb] text-center text-[8.5px] text-[#6d7a7d]">
            {!isBlank && patient?.photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={patient.photoDataUrl}
                alt={patient.name}
                className="h-full w-full object-cover"
                style={{ filter: mono ? "grayscale(1)" : undefined }}
              />
            ) : (
              <span className="px-2">Affix Passport Photo</span>
            )}
          </div>
        </div>
      </section>

      {/* Contact & Address */}
      <section className="print-avoid-break">
        <SectionHeading title="Contact Details & Address" mono={mono} />
        <div className="grid grid-cols-3 gap-x-4 gap-y-2.5">
          <FieldCell label="Mobile Number" value={patient?.phone} blank={isBlank} />
          <FieldCell
            label="Alternate Phone"
            value={patient?.alternatePhone}
            blank={isBlank}
          />
          <FieldCell label="Email Address" value={patient?.email} blank={isBlank} />
          <FieldCell
            label="Address Line"
            value={patient?.addressLine || patient?.area}
            span={2}
            blank={isBlank}
          />
          <FieldCell label="Area / Landmark" value={patient?.area} blank={isBlank} />
          <FieldCell label="City" value={patient?.city} blank={isBlank} />
          <FieldCell label="State" value={patient?.state} blank={isBlank} />
          <FieldCell label="Pincode" value={patient?.pinCode} blank={isBlank} />
        </div>
      </section>

      {/* Emergency Contact & Family Information */}
      <section className="print-avoid-break grid grid-cols-2 gap-6">
        <div>
          <SectionHeading title="Emergency Contact" mono={mono} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <FieldCell
              label="Contact Name"
              value={patient?.emergencyName}
              span={2}
              blank={isBlank}
            />
            <FieldCell
              label="Guardian / Relation"
              value={patient?.guardianRelation}
              blank={isBlank}
            />
            <FieldCell
              label="Phone Number"
              value={patient?.emergencyPhone}
              blank={isBlank}
            />
          </div>
        </div>

        <div>
          <SectionHeading title="Family & Referral Details" mono={mono} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <FieldCell
              label="Guardian / Head of Family"
              value={patient?.guardianName}
              blank={isBlank}
            />
            <FieldCell
              label="Relation"
              value={patient?.guardianRelation}
              blank={isBlank}
            />
            <FieldCell
              label="Referral Source"
              value={patient?.referralSource}
              blank={isBlank}
            />
            <FieldCell
              label="Referred By"
              value={patient?.referredBy}
              blank={isBlank}
            />
          </div>
        </div>
      </section>

      {/* Medical History */}
      <section className="print-avoid-break">
        <SectionHeading title="Medical History & Alerts" mono={mono} />
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          <FieldCell
            label="Existing Conditions"
            value={patient?.conditions?.join(", ")}
            blank={isBlank}
          />
          <FieldCell
            label="Known Allergies"
            value={patient?.allergies}
            blank={isBlank}
          />
          <FieldCell
            label="Previous Surgeries"
            value={patient?.previousSurgeries}
            blank={isBlank}
          />
          <FieldCell
            label="Current Medications"
            value={patient?.currentMedications}
            blank={isBlank}
          />
          <FieldCell
            label="Medical Notes / Family History"
            value={patient?.medicalNotes || patient?.familyHistory}
            span={2}
            blank={isBlank}
          />
        </div>
      </section>

      {/* Blank Remarks Section */}
      <section className="print-avoid-break">
        <SectionHeading title="Remarks / Reception Notes" mono={mono} />
        <BlankWritingLines rows={3} rowHeightMm={7} monochrome={mono} />
      </section>

      {/* Signatures */}
      <div className="pt-2">
        <SignatureBlock
          labels={[
            "Patient / Guardian Signature & Date",
            `Authorized Doctor Signature (${patient?.assignedDoctor || "Dr. Vijay J. Sagar"})`,
          ]}
          heightMm={config.signatureSpaceMm}
          monochrome={mono}
        />
      </div>

      <PrintFooter
        config={config}
        rightText={isBlank ? "BLANK FORM" : patient.id}
      />
    </div>
  );
}
