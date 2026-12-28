"use client";

import {
  AlertTriangle,
  Camera,
  FileImage,
  FileText,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import {
  Button,
  DatePicker,
  FormField,
  Input,
  Modal,
  SearchableSelect,
  Select,
  Textarea,
} from "@/components/admin/ui";
import {
  DOCUMENT_CATEGORIES,
  formatFileSize,
  saveDocumentBlob,
  validateUploadFile,
} from "@/lib/admin-doc-db";
import { toISODate } from "@/lib/admin-format";
import type {
  PatientDocument,
  PatientDocumentCategory,
} from "@/lib/admin-types";

type SelectedItem = {
  id: string;
  file: File;
  fileType: string;
  previewUrl: string | null;
};

type DocumentUploadModalProps = {
  prefilledPatientId?: string;
  defaultCategory?: PatientDocumentCategory;
  uploadedBy: string;
  onClose: () => void;
  onUploaded: (docs: PatientDocument[]) => void;
  onError?: (message: string) => void;
};

export function DocumentUploadModal({
  prefilledPatientId,
  defaultCategory = "Blood Reports",
  uploadedBy,
  onClose,
  onUploaded,
  onError,
}: DocumentUploadModalProps) {
  const { state, actions } = useClinicStore();
  const [patientId, setPatientId] = useState(prefilledPatientId ?? "");
  const [title, setTitle] = useState("");
  const [category, setCategory] =
    useState<PatientDocumentCategory>(defaultCategory);
  const [reportDate, setReportDate] = useState(toISODate(new Date()));
  const [labName, setLabName] = useState("");
  const [relatedCaseId, setRelatedCaseId] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<SelectedItem[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [allowDuplicateAck, setAllowDuplicateAck] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const browseInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<SelectedItem[]>([]);

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of filesRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const patientOptions = useMemo(
    () =>
      (state?.patients ?? [])
        .filter((p) => p.status !== "Archived")
        .map((p) => ({
          value: p.id,
          label: p.name,
          subtitle: `${p.id} · ${p.phone} · ${p.area}`,
        })),
    [state?.patients],
  );

  const selectedPatient = useMemo(
    () => state?.patients.find((p) => p.id === patientId) ?? null,
    [state?.patients, patientId],
  );

  const relatedCases = useMemo(
    () =>
      (state?.casePapers ?? [])
        .filter((c) => c.patientId === patientId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state?.casePapers, patientId],
  );

  // Duplicate upload detection for selected patient
  const duplicateMatches = useMemo(() => {
    if (!state || !patientId || files.length === 0) return [];
    const existing = state.documents.filter((d) => d.patientId === patientId);
    const matches: PatientDocument[] = [];
    const seen = new Set<string>();

    for (const item of files) {
      const baseTitle =
        files.length === 1 && title.trim()
          ? title.trim().toLowerCase()
          : item.file.name.replace(/\.[^.]+$/, "").toLowerCase();
      for (const d of existing) {
        if (seen.has(d.id)) continue;
        const sameFile =
          d.fileName && d.fileName.toLowerCase() === item.file.name.toLowerCase();
        const sameTitleAndDate =
          d.name.toLowerCase() === baseTitle && d.date === reportDate;
        if (sameFile || sameTitleAndDate) {
          seen.add(d.id);
          matches.push(d);
        }
      }
    }
    return matches;
  }, [state, patientId, files, title, reportDate]);

  const addRawFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const errors: string[] = [];
    const accepted: SelectedItem[] = [];

    for (const file of Array.from(fileList)) {
      const validation = validateUploadFile(file);
      if (!validation.ok) {
        errors.push(validation.error);
        continue;
      }
      const isImg = file.type.startsWith("image/");
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        fileType: validation.fileType,
        previewUrl: isImg ? URL.createObjectURL(file) : null,
      });
    }

    setFileErrors(errors);
    setAllowDuplicateAck(false);
    if (accepted.length > 0) {
      setFiles((prev) => {
        const next = [...prev, ...accepted];
        if (!title.trim() && next.length === 1) {
          setTitle(next[0].file.name.replace(/\.[^.]+$/, ""));
        }
        return next;
      });
    }
  };

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
    setAllowDuplicateAck(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    addRawFiles(e.dataTransfer.files);
  };

  const handleUpload = async () => {
    if (!patientId) {
      onError?.("Select a patient before uploading.");
      return;
    }
    if (files.length === 0) {
      onError?.("Select at least one valid file to upload.");
      return;
    }
    if (duplicateMatches.length > 0 && !allowDuplicateAck) {
      onError?.("Confirm duplicate upload warning before saving.");
      return;
    }

    setUploading(true);
    setProgress(8);
    const createdDocs: PatientDocument[] = [];
    const failedMessages: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const item = files[i];
      const blobKey = `blob-${patientId}-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
      const savedBlob = await saveDocumentBlob(blobKey, item.file);

      if (!savedBlob.ok) {
        failedMessages.push(
          `${item.file.name}: ${savedBlob.error ?? "Storage failed"}`,
        );
        continue;
      }

      const docTitle =
        files.length === 1 && title.trim()
          ? title.trim()
          : item.file.name.replace(/\.[^.]+$/, "") || "Uploaded Document";

      const created = actions.createDocument({
        patientId,
        patientName: selectedPatient?.name ?? patientId,
        name: docTitle,
        category,
        date: reportDate || toISODate(new Date()),
        fileType: item.fileType,
        fileName: item.file.name,
        sizeBytes: item.file.size,
        sizeLabel: formatFileSize(item.file.size),
        mimeType: item.file.type || (item.fileType === "PDF" ? "application/pdf" : "image/jpeg"),
        blobKey,
        hasBlob: true,
        isSample: false,
        uploadedBy,
        uploadedAt: new Date().toISOString(),
        labName: labName.trim() || undefined,
        relatedCaseId: relatedCaseId || undefined,
        notes: notes.trim() || undefined,
      });

      createdDocs.push(created);
      setProgress(Math.round(((i + 1) / files.length) * 100));
    }

    setUploading(false);

    if (failedMessages.length > 0) {
      setFileErrors(failedMessages);
      onError?.(failedMessages[0]);
      if (createdDocs.length === 0) return;
    }

    onUploaded(createdDocs);
    onClose();
  };

  return (
    <Modal
      open={true}
      onClose={uploading ? () => {} : onClose}
      title="Upload Medical Document"
      description="Files are saved securely in browser IndexedDB (max 10 MB each). Metadata syncs with the patient profile and timeline."
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" disabled={uploading} onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            icon={Upload}
            loading={uploading}
            disabled={files.length === 0 || !patientId}
            onClick={handleUpload}
          >
            Upload {files.length > 0 ? `(${files.length})` : ""}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors ${
            dragActive
              ? "border-[#046c4b] bg-[#edf6f2]"
              : "border-[#cfd8d5] bg-[#fafbfb] hover:border-[#046c4b]/50"
          }`}
        >
          <span className="grid size-11 place-items-center rounded-xl bg-[#edf6f2] text-[#046c4b]">
            <Upload className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-[14px] font-semibold text-[#162123]">
            Drag and drop files here
          </p>
          <p className="mt-0.5 text-[12px] text-[#647175]">
            PDF, JPG, JPEG, PNG or WebP · Up to 10 MB per file · Multiple files supported
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <input
              ref={browseInputRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                addRawFiles(e.target.files);
                e.target.value = "";
              }}
              className="sr-only"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                addRawFiles(e.target.files);
                e.target.value = "";
              }}
              className="sr-only"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => browseInputRef.current?.click()}
            >
              Browse Files
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Camera}
              onClick={() => cameraInputRef.current?.click()}
            >
              Take Photo
            </Button>
          </div>
        </div>

        {/* Validation Errors */}
        {fileErrors.length > 0 && (
          <div
            role="alert"
            className="space-y-1 rounded-xl border border-[#f5c2c0] bg-[#fef3f2] p-3 text-[12px] text-[#912018]"
          >
            {fileErrors.map((err, idx) => (
              <p key={idx}>{err}</p>
            ))}
          </div>
        )}

        {/* Selected Files Preview */}
        {files.length > 0 && (
          <div className="space-y-2">
            <p className="text-[12px] font-semibold text-[#475458]">
              Selected Files ({files.length})
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {files.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg border border-[#e5e9ec] bg-white p-2"
                >
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="size-11 shrink-0 rounded-md object-cover"
                    />
                  ) : (
                    <span className="grid size-11 shrink-0 place-items-center rounded-md bg-[#f3f6f5] text-[#046c4b]">
                      {item.fileType === "PDF" ? (
                        <FileText className="size-5" aria-hidden="true" />
                      ) : (
                        <FileImage className="size-5" aria-hidden="true" />
                      )}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-[#162123]">
                      {item.file.name}
                    </p>
                    <p className="text-[11px] text-[#6d7a7d] tabular-nums">
                      {item.fileType} · {formatFileSize(item.file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => removeFile(item.id)}
                    className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-[#7a878a] hover:bg-[#fef2f2] hover:text-[#b42318]"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Duplicate warning */}
        {duplicateMatches.length > 0 && (
          <div
            role="status"
            className="rounded-xl border border-[#f5d08a] bg-[#fffbeb] p-3 text-[12.5px] text-[#78350f]"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#d97706]" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-semibold">Possible duplicate upload detected</p>
                <p className="text-[12px]">
                  Matching file already exists for this patient:{" "}
                  {duplicateMatches.map((d) => `${d.name} (${d.id})`).join(", ")}.
                </p>
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={allowDuplicateAck}
                    onChange={(e) => setAllowDuplicateAck(e.target.checked)}
                    className="admin-checkbox"
                  />
                  <span>Upload anyway as a separate record</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Upload progress */}
        {uploading && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11.5px] font-medium text-[#046c4b]">
              <span>Saving to IndexedDB…</span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#e2eae6]">
              <div
                style={{ width: `${progress}%` }}
                className="h-full bg-[#046c4b] transition-all duration-200"
              />
            </div>
          </div>
        )}

        {/* Metadata fields */}
        <div className="grid grid-cols-1 gap-3.5 border-t border-[#eef1f3] pt-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label="Patient" htmlFor="up-patient" required>
              {prefilledPatientId ? (
                <Input
                  id="up-patient"
                  disabled
                  value={
                    selectedPatient
                      ? `${selectedPatient.name} (${selectedPatient.id})`
                      : prefilledPatientId
                  }
                />
              ) : (
                <SearchableSelect
                  id="up-patient"
                  value={patientId}
                  onChange={(val) => {
                    setPatientId(val);
                    setRelatedCaseId("");
                    setAllowDuplicateAck(false);
                  }}
                  options={patientOptions}
                  placeholder="Select patient…"
                  searchPlaceholder="Search name or AC ID…"
                />
              )}
            </FormField>
          </div>

          <FormField
            label={files.length > 1 ? "Document Title (uses filenames)" : "Document Title"}
            htmlFor="up-title"
          >
            <Input
              id="up-title"
              placeholder="e.g. Complete Blood Count"
              disabled={files.length > 1}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>

          <FormField label="Category" htmlFor="up-category" required>
            <Select
              id="up-category"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as PatientDocumentCategory)
              }
              options={DOCUMENT_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </FormField>

          <FormField label="Report Date" htmlFor="up-date" required>
            <DatePicker
              id="up-date"
              max={toISODate(new Date())}
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
            />
          </FormField>

          <FormField label="Laboratory / Source Name" htmlFor="up-lab">
            <Input
              id="up-lab"
              placeholder="e.g. Shree Pathology Lab, Rajkot"
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
            />
          </FormField>

          <div className="sm:col-span-2">
            <FormField label="Related Consultation / Case Paper" htmlFor="up-case">
              <Select
                id="up-case"
                value={relatedCaseId}
                onChange={(e) => setRelatedCaseId(e.target.value)}
                options={[
                  { value: "", label: "None / General record" },
                  ...relatedCases.map((c) => ({
                    value: c.id,
                    label: `${c.id} — ${c.diagnosis} (${c.date})`,
                  })),
                ]}
              />
            </FormField>
          </div>

          <div className="sm:col-span-2">
            <FormField label="Additional Notes" htmlFor="up-notes">
              <Textarea
                id="up-notes"
                rows={2}
                placeholder="Optional context or remarks…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>
          </div>
        </div>
      </div>
    </Modal>
  );
}
