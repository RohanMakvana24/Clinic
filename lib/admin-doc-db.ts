import type {
  PatientDocument,
  PatientDocumentCategory,
} from "./admin-types";

export const DOCUMENT_CATEGORIES: readonly PatientDocumentCategory[] = [
  "Blood Reports",
  "Urine Reports",
  "X-Ray",
  "MRI",
  "CT Scan",
  "Sonography",
  "ECG",
  "Pathology Reports",
  "Previous Prescriptions",
  "Discharge Summary",
  "Medical Certificates",
  "Referral Letters",
  "Other Documents",
];

export const LAB_REPORT_CATEGORIES = new Set<PatientDocumentCategory>([
  "Blood Reports",
  "Urine Reports",
  "X-Ray",
  "MRI",
  "CT Scan",
  "Sonography",
  "ECG",
  "Pathology Reports",
  // Legacy aliases
  "Lab Report",
  "Imaging",
]);

export const PRESCRIPTION_DOC_CATEGORIES = new Set<PatientDocumentCategory>([
  "Previous Prescriptions",
  // Legacy alias
  "Prescription Scan",
]);

export function isLabCategory(category: PatientDocumentCategory): boolean {
  return LAB_REPORT_CATEGORIES.has(category);
}

export function isPrescriptionDocCategory(
  category: PatientDocumentCategory,
): boolean {
  return PRESCRIPTION_DOC_CATEGORIES.has(category);
}

export const ALLOWED_UPLOAD_EXTENSIONS = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
] as const;

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileExtension(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
}

export function validateUploadFile(
  file: File,
): { ok: true; fileType: string } | { ok: false; error: string } {
  const ext = getFileExtension(file.name);
  const extAllowed = (ALLOWED_UPLOAD_EXTENSIONS as readonly string[]).includes(ext);
  const mimeAllowed = ALLOWED_UPLOAD_MIME_TYPES.has(file.type);

  if (!extAllowed && !mimeAllowed) {
    return {
      ok: false,
      error: `"${file.name}" is not supported. Upload PDF, JPG, JPEG, PNG, or WebP.`,
    };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `"${file.name}" exceeds the 10 MB file size limit (${formatFileSize(file.size)}).`,
    };
  }
  const resolvedExt =
    extAllowed
      ? ext.toUpperCase()
      : file.type === "application/pdf"
        ? "PDF"
        : file.type.split("/")[1]?.toUpperCase() || "FILE";
  return { ok: true, fileType: resolvedExt === "JPEG" ? "JPG" : resolvedExt };
}

export function isImageFileType(fileType: string, mimeType?: string): boolean {
  if (mimeType?.startsWith("image/")) return true;
  const upper = fileType.toUpperCase();
  return upper === "JPG" || upper === "JPEG" || upper === "PNG" || upper === "WEBP";
}

// ───────────────────── IndexedDB Blob Persistence ─────────────────────

const DB_NAME = "aastha_clinic_docs_db_v1";
const DB_VERSION = 1;
const STORE_NAME = "files";

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDocsDB(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function saveDocumentBlob(
  key: string,
  blob: Blob,
): Promise<{ ok: boolean; error?: string }> {
  const db = await openDocsDB();
  if (!db) {
    return {
      ok: false,
      error: "IndexedDB is unavailable in this browser. Metadata only cannot store the file.",
    };
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve({ ok: true });
      tx.onerror = () =>
        resolve({
          ok: false,
          error:
            tx.error?.name === "QuotaExceededError"
              ? "Browser storage quota reached. Delete older files and try again."
              : "Failed to save file to browser IndexedDB storage.",
        });
      tx.onabort = () =>
        resolve({
          ok: false,
          error:
            tx.error?.name === "QuotaExceededError"
              ? "Browser storage quota reached. Delete older files and try again."
              : "File write was interrupted.",
        });
    } catch {
      resolve({ ok: false, error: "Could not access browser document storage." });
    }
  });
}

export async function getDocumentBlob(key: string): Promise<Blob | null> {
  const db = await openDocsDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        resolve(req.result instanceof Blob ? req.result : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteDocumentBlob(key: string): Promise<void> {
  const db = await openDocsDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ───────────────────── Sample Document Preview & Download ─────────────────────

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Generates a realistic, crisp SVG preview sheet for fictional pre-seeded
 * sample documents that don't have an uploaded binary blob in IndexedDB.
 */
export function buildSampleDocumentPreviewDataUrl(
  doc: PatientDocument,
  patientName: string,
): string {
  const isImaging =
    doc.category === "X-Ray" ||
    doc.category === "MRI" ||
    doc.category === "CT Scan" ||
    doc.category === "Imaging";

  const results = doc.testResults ?? [];

  if (isImaging) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 860" width="680" height="860">
      <rect width="680" height="860" fill="#10181a"/>
      <rect x="28" y="28" width="624" height="804" rx="12" fill="#162124" stroke="#2c3f44" stroke-width="2"/>
      <text x="52" y="72" fill="#9bc9b9" font-family="system-ui,sans-serif" font-size="14" font-weight="600">${escapeXml(doc.labName || "Rajkot Diagnostic Imaging")}</text>
      <text x="52" y="96" fill="#e5ecea" font-family="system-ui,sans-serif" font-size="22" font-weight="700">${escapeXml(doc.name)}</text>
      <text x="628" y="72" text-anchor="end" fill="#8ea3a8" font-family="monospace" font-size="13">${escapeXml(doc.id)}</text>
      <text x="628" y="96" text-anchor="end" fill="#8ea3a8" font-family="system-ui,sans-serif" font-size="13">${escapeXml(doc.date)}</text>
      <ellipse cx="340" cy="410" rx="185" ry="230" fill="none" stroke="#4f6d73" stroke-width="3" opacity="0.5"/>
      <path d="M235 280 C180 350 185 520 265 565 C295 575 320 530 322 440 C324 350 280 250 235 280 Z" fill="#92a8ac" opacity="0.25"/>
      <path d="M445 280 C500 350 495 520 415 565 C385 575 360 530 358 440 C356 350 400 250 445 280 Z" fill="#92a8ac" opacity="0.25"/>
      <rect x="331" y="210" width="18" height="390" rx="9" fill="#c7d5d7" opacity="0.3"/>
      <g stroke="#dce6e8" stroke-width="2.5" opacity="0.22" fill="none">
        <path d="M225 320 Q340 280 455 320"/>
        <path d="M205 370 Q340 330 475 370"/>
        <path d="M198 420 Q340 385 482 420"/>
        <path d="M206 470 Q340 438 474 470"/>
        <path d="M222 520 Q340 492 458 520"/>
      </g>
      <rect x="52" y="700" width="576" height="96" rx="8" fill="#0d1416" stroke="#26363a"/>
      <text x="72" y="732" fill="#e5ecea" font-family="system-ui,sans-serif" font-size="14" font-weight="600">Patient: ${escapeXml(patientName)} (${escapeXml(doc.patientId)})</text>
      <text x="72" y="758" fill="#9fb0b4" font-family="system-ui,sans-serif" font-size="12.5">${escapeXml((doc.notes || "Fictional sample imaging film for demo preview.").slice(0, 82))}</text>
      <text x="72" y="782" fill="#6b8085" font-family="system-ui,sans-serif" font-size="11">DEMO PREVIEW ONLY — NOT A DIAGNOSTIC IMAGE</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const rowsMarkup =
    results.length > 0
      ? results
          .map(
            (r, i) => `
        <rect x="48" y="${308 + i * 44}" width="584" height="38" fill="${i % 2 === 0 ? "#f7faf9" : "#ffffff"}"/>
        <text x="64" y="${332 + i * 44}" fill="#162123" font-family="system-ui,sans-serif" font-size="13" font-weight="500">${escapeXml(r.testName)}</text>
        <text x="360" y="${332 + i * 44}" fill="#046c4b" font-family="monospace" font-size="13" font-weight="700">${escapeXml(String(r.value))}</text>
        <text x="435" y="${332 + i * 44}" fill="#526063" font-family="system-ui,sans-serif" font-size="12">${escapeXml(r.unit)}</text>
        <text x="616" y="${332 + i * 44}" text-anchor="end" fill="#647175" font-family="system-ui,sans-serif" font-size="12">${escapeXml(r.referenceRange)}</text>`,
          )
          .join("")
      : `<rect x="48" y="308" width="584" height="120" rx="8" fill="#f7faf9" stroke="#dce3e1"/>
         <text x="68" y="346" fill="#162123" font-family="system-ui,sans-serif" font-size="14" font-weight="600">Document Summary</text>
         <text x="68" y="374" fill="#475458" font-family="system-ui,sans-serif" font-size="13">${escapeXml((doc.notes || "Scanned clinical document attached to patient profile.").slice(0, 72))}</text>
         <text x="68" y="400" fill="#6d7a7d" font-family="system-ui,sans-serif" font-size="12">Category: ${escapeXml(doc.category)} · File: ${escapeXml(doc.fileType)} · Size: ${escapeXml(doc.sizeLabel)}</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 860" width="680" height="860">
    <rect width="680" height="860" fill="#ffffff"/>
    <rect x="0" y="0" width="680" height="10" fill="#046c4b"/>
    <text x="48" y="64" fill="#046c4b" font-family="system-ui,sans-serif" font-size="22" font-weight="700">${escapeXml(doc.labName || "Aastha Clinic — Sample Record")}</text>
    <text x="48" y="88" fill="#526063" font-family="system-ui,sans-serif" font-size="13">Rajkot, Gujarat · Fictional Demo Document</text>
    <text x="632" y="64" text-anchor="end" fill="#046c4b" font-family="monospace" font-size="15" font-weight="700">${escapeXml(doc.id)}</text>
    <text x="632" y="88" text-anchor="end" fill="#647175" font-family="system-ui,sans-serif" font-size="12">${escapeXml(doc.date)}</text>
    <line x1="48" y1="112" x2="632" y2="112" stroke="#dce3e1" stroke-width="2"/>
    <rect x="48" y="132" width="584" height="92" rx="10" fill="#edf6f2" stroke="#cce4d9"/>
    <text x="68" y="162" fill="#1b4a3a" font-family="system-ui,sans-serif" font-size="11" font-weight="700">PATIENT</text>
    <text x="68" y="186" fill="#162123" font-family="system-ui,sans-serif" font-size="16" font-weight="700">${escapeXml(patientName)}</text>
    <text x="68" y="207" fill="#526063" font-family="monospace" font-size="12">ID: ${escapeXml(doc.patientId)}${doc.relatedCaseId ? ` · Case: ${escapeXml(doc.relatedCaseId)}` : ""}</text>
    <text x="612" y="162" text-anchor="end" fill="#1b4a3a" font-family="system-ui,sans-serif" font-size="11" font-weight="700">CATEGORY</text>
    <text x="612" y="186" text-anchor="end" fill="#046c4b" font-family="system-ui,sans-serif" font-size="14" font-weight="700">${escapeXml(doc.category)}</text>
    <text x="612" y="207" text-anchor="end" fill="#526063" font-family="system-ui,sans-serif" font-size="12">${escapeXml(doc.fileType)} · ${escapeXml(doc.sizeLabel)}</text>
    <text x="48" y="262" fill="#162123" font-family="system-ui,sans-serif" font-size="18" font-weight="700">${escapeXml(doc.name)}</text>
    ${
      results.length > 0
        ? `<rect x="48" y="278" width="584" height="30" fill="#046c4b"/>
           <text x="64" y="298" fill="#ffffff" font-family="system-ui,sans-serif" font-size="11.5" font-weight="700">TEST PARAMETER</text>
           <text x="360" y="298" fill="#ffffff" font-family="system-ui,sans-serif" font-size="11.5" font-weight="700">VALUE</text>
           <text x="435" y="298" fill="#ffffff" font-family="system-ui,sans-serif" font-size="11.5" font-weight="700">UNIT</text>
           <text x="616" y="298" text-anchor="end" fill="#ffffff" font-family="system-ui,sans-serif" font-size="11.5" font-weight="700">REFERENCE RANGE</text>`
        : ""
    }
    ${rowsMarkup}
    <rect x="48" y="690" width="584" height="90" rx="8" fill="#fafbfb" stroke="#e5e9ec"/>
    <text x="68" y="718" fill="#647175" font-family="system-ui,sans-serif" font-size="11" font-weight="700">DOCTOR REMARKS / NOTES</text>
    <text x="68" y="742" fill="#2c383b" font-family="system-ui,sans-serif" font-size="12.5">${escapeXml((doc.doctorRemarks || doc.notes || "No remarks recorded.").slice(0, 78))}</text>
    <text x="68" y="764" fill="#7a878a" font-family="system-ui,sans-serif" font-size="11">Uploaded by ${escapeXml(doc.uploadedBy)} · Aastha Clinic Demo Portal</text>
    <text x="340" y="828" text-anchor="middle" fill="#8a9799" font-family="system-ui,sans-serif" font-size="11">Fictional sample preview — no automated clinical interpretation is generated.</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function downloadPatientDocument(
  doc: PatientDocument,
  patientName: string,
): Promise<void> {
  if (doc.blobKey) {
    const blob = await getDocumentBlob(doc.blobKey);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.fileName || `${doc.name}.${doc.fileType.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      return;
    }
  }

  // Fallback downloadable text/SVG summary for fictional seeded documents
  const dataUrl = buildSampleDocumentPreviewDataUrl(doc, patientName);
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `${doc.id}-${doc.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.svg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
