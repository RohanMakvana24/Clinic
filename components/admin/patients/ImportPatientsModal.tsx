"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  XCircle,
} from "lucide-react";
import { useRef, useState } from "react";
import { Button, Modal } from "@/components/admin/ui";
import { exportRowsToCSV } from "@/lib/admin-analytics";
import type { Gender, Patient } from "@/lib/admin-types";

type ImportPatientsModalProps = {
  existingPatients: Patient[];
  onImport: (
    records: Array<Omit<Patient, "id" | "createdAt" | "totalVisits" | "lastVisit">>,
  ) => void;
  onClose: () => void;
};

type ParsedRow = {
  rowNum: number;
  name: string;
  phone: string;
  age: number;
  gender: Gender;
  bloodGroup: Patient["bloodGroup"];
  area: string;
  email?: string;
  allergies: string;
  medicalNotes?: string;
  status: "valid" | "duplicate" | "invalid";
  message: string;
};

const VALID_BLOOD_GROUPS = new Set([
  "A+",
  "A-",
  "B+",
  "B-",
  "O+",
  "O-",
  "AB+",
  "AB-",
]);

function splitCSVLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 10) {
    const tail = digits.slice(-10);
    return `+91 ${tail.slice(0, 2)}•••• ${tail.slice(6)}`;
  }
  return raw.trim();
}

export function ImportPatientsModal({
  existingPatients,
  onImport,
  onClose,
}: ImportPatientsModalProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [parseError, setParseError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDownloadTemplate = () => {
    exportRowsToCSV(
      "aastha-patients-template.csv",
      [
        "name",
        "phone",
        "age",
        "gender",
        "bloodGroup",
        "area",
        "email",
        "allergies",
        "medicalNotes",
      ],
      [
        [
          "Krunalbhai Shah",
          "9825011223",
          "38",
          "Male",
          "B+",
          "Kalavad Road",
          "krunal.demo@example.com",
          "None known",
          "Seasonal rhinitis",
        ],
        [
          "Minalben Joshi",
          "9879044556",
          "29",
          "Female",
          "O+",
          "Yagnik Road",
          "",
          "Dust",
          "Migraine review",
        ],
      ],
    );
  };

  const handleFile = async (file: File) => {
    setParseError(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        setRows([]);
        setParseError("CSV file must include a header row and at least one patient row.");
        return;
      }

      const headers = splitCSVLine(lines[0]).map((h) => h.toLowerCase());
      const idx = (key: string) => headers.findIndex((h) => h.includes(key));

      const nameI = idx("name");
      const phoneI = idx("phone") >= 0 ? idx("phone") : idx("mobile");
      const ageI = idx("age");
      const genderI = idx("gender");
      const bloodI = idx("blood");
      const areaI = idx("area") >= 0 ? idx("area") : idx("address");
      const emailI = idx("email");
      const allergyI = idx("allerg");
      const notesI = idx("note");

      if (nameI === -1) {
        setRows([]);
        setParseError('Missing required "name" column in CSV header.');
        return;
      }

      const existingNames = new Set(
        existingPatients.map((p) => p.name.trim().toLowerCase()),
      );
      const existingPhoneTails = new Set(
        existingPatients
          .map((p) => p.phone.replace(/\D/g, "").slice(-4))
          .filter((t) => t.length === 4),
      );
      const seenNames = new Set<string>();

      const parsed: ParsedRow[] = lines.slice(1).map((line, i) => {
        const cols = splitCSVLine(line);
        const name = (cols[nameI] ?? "").trim();
        const rawPhone = phoneI >= 0 ? (cols[phoneI] ?? "").trim() : "";
        const phoneDigits = rawPhone.replace(/\D/g, "");
        const ageNum = ageI >= 0 ? Number(cols[ageI]) : 30;
        const rawGender = genderI >= 0 ? (cols[genderI] ?? "").trim().toLowerCase() : "";
        const gender: Gender = rawGender.startsWith("m")
          ? "Male"
          : rawGender.startsWith("o")
            ? "Other"
            : "Female";
        const rawBg = bloodI >= 0 ? (cols[bloodI] ?? "").trim().toUpperCase() : "O+";
        const bloodGroup = (
          VALID_BLOOD_GROUPS.has(rawBg) ? rawBg : "O+"
        ) as Patient["bloodGroup"];
        const area = areaI >= 0 && cols[areaI]?.trim() ? cols[areaI].trim() : "Rajkot Central";
        const email = emailI >= 0 && cols[emailI]?.trim() ? cols[emailI].trim() : undefined;
        const allergies =
          allergyI >= 0 && cols[allergyI]?.trim()
            ? cols[allergyI].trim()
            : "None known";
        const medicalNotes =
          notesI >= 0 && cols[notesI]?.trim() ? cols[notesI].trim() : undefined;

        const issues: string[] = [];
        if (name.length < 2) issues.push("Missing name");
        if (phoneDigits.length > 0 && phoneDigits.length < 10) {
          issues.push("Phone < 10 digits");
        }
        if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 120) {
          issues.push("Invalid age");
        }

        const phoneTail = phoneDigits.slice(-4);
        const isDup =
          existingNames.has(name.toLowerCase()) ||
          (phoneTail.length === 4 && existingPhoneTails.has(phoneTail)) ||
          seenNames.has(name.toLowerCase());
        seenNames.add(name.toLowerCase());

        return {
          rowNum: i + 2,
          name,
          phone: phoneDigits.length >= 10 ? normalizePhone(rawPhone) : rawPhone || "+91 98•••• 0000",
          age: Number.isFinite(ageNum) ? Math.round(ageNum) : 30,
          gender,
          bloodGroup,
          area,
          email,
          allergies,
          medicalNotes,
          status: issues.length > 0 ? "invalid" : isDup ? "duplicate" : "valid",
          message:
            issues.length > 0
              ? issues.join(", ")
              : isDup
                ? "Possible duplicate"
                : "Ready",
        };
      });

      setRows(parsed);
    } catch {
      setParseError("Could not read this file. Please select a valid UTF-8 CSV file.");
      setRows([]);
    }
  };

  const validCount = rows.filter((r) => r.status === "valid").length;
  const dupCount = rows.filter((r) => r.status === "duplicate").length;
  const invalidCount = rows.filter((r) => r.status === "invalid").length;
  const importableRows = rows.filter(
    (r) => r.status === "valid" || (!skipDuplicates && r.status === "duplicate"),
  );

  const handleConfirmImport = () => {
    onImport(
      importableRows.map((r) => ({
        name: r.name,
        phone: r.phone,
        age: r.age,
        gender: r.gender,
        bloodGroup: r.bloodGroup,
        area: r.area,
        city: "Rajkot",
        email: r.email,
        allergies: r.allergies,
        medicalNotes: r.medicalNotes,
        status: "Active" as const,
      })),
    );
    onClose();
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Import Patients from CSV"
      description="Upload a CSV file, preview validation checks, and import valid patient records."
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            icon={Upload}
            disabled={importableRows.length === 0}
            onClick={handleConfirmImport}
          >
            Import {importableRows.length} Patient{importableRows.length === 1 ? "" : "s"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cde3d9] bg-[#edf6f2] px-4 py-3">
          <div className="flex items-center gap-2.5 text-[13px] text-[#1b4a3a]">
            <FileSpreadsheet className="size-4 shrink-0 text-[#046c4b]" aria-hidden="true" />
            <span>Need a starting format? Download the sample CSV template.</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            onClick={handleDownloadTemplate}
          >
            Sample Template
          </Button>
        </div>

        {/* File selector */}
        <div
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#c9d6d1] bg-[#fafbfb] px-6 py-7 text-center transition-colors hover:border-[#046c4b]/60 hover:bg-[#f4faf7]"
        >
          <Upload className="size-6 text-[#046c4b]" aria-hidden="true" />
          <p className="mt-2 text-[13.5px] font-semibold text-[#162123]">
            {fileName ? `Selected: ${fileName}` : "Click to select a .csv file"}
          </p>
          <p className="mt-0.5 text-[12px] text-[#647175]">
            Required column: name · Optional: phone, age, gender, bloodGroup, area, email, allergies
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
        </div>

        {parseError && (
          <p
            role="alert"
            className="rounded-lg border border-[#fecdca] bg-[#fef3f2] px-3.5 py-2.5 text-[12.5px] text-[#b42318]"
          >
            {parseError}
          </p>
        )}

        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span className="inline-flex items-center gap-1 font-medium text-[#046c4b]">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  {validCount} valid
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[#b45309]">
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  {dupCount} duplicate
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[#b42318]">
                  <XCircle className="size-3.5" aria-hidden="true" />
                  {invalidCount} invalid
                </span>
              </div>

              {dupCount > 0 && (
                <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#475458]">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="admin-checkbox"
                  />
                  <span>Skip possible duplicates</span>
                </label>
              )}
            </div>

            <div className="max-h-[260px] overflow-auto rounded-xl border border-[#e5e9ec]">
              <table className="w-full min-w-[540px] border-collapse text-left text-[12.5px]">
                <thead className="sticky top-0 border-b border-[#e5e9ec] bg-[#fafbfb]">
                  <tr>
                    <th className="px-3 py-2 font-semibold text-[#647175]">Row</th>
                    <th className="px-3 py-2 font-semibold text-[#647175]">Name</th>
                    <th className="px-3 py-2 font-semibold text-[#647175]">Mobile</th>
                    <th className="px-3 py-2 font-semibold text-[#647175]">Age/Sex</th>
                    <th className="px-3 py-2 font-semibold text-[#647175]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f3f4]">
                  {rows.map((r) => (
                    <tr key={r.rowNum}>
                      <td className="px-3 py-2 font-mono text-[11.5px] text-[#6d7a7d]">
                        #{r.rowNum}
                      </td>
                      <td className="px-3 py-2 font-medium text-[#162123]">
                        {r.name || "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11.5px] text-[#475458]">
                        {r.phone}
                      </td>
                      <td className="px-3 py-2 text-[#475458]">
                        {r.age} / {r.gender}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            r.status === "valid"
                              ? "bg-[#edf6f2] text-[#046c4b]"
                              : r.status === "duplicate"
                                ? "bg-[#fff8eb] text-[#b45309]"
                                : "bg-[#fef2f2] text-[#b42318]"
                          }`}
                        >
                          {r.message}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
