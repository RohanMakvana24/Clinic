"use client";

import { PrintCenterModal } from "@/components/admin/print/PrintCenterModal";
import type { EnrichedPatient } from "@/lib/admin-patients";

type PatientCardPrintModalProps = {
  patients: EnrichedPatient[];
  mode: "card" | "list";
  onClose: () => void;
};

/**
 * Backwards-compatible wrapper that now launches the Phase 3E Print Center.
 */
export function PatientCardPrintModal({
  patients,
  mode,
  onClose,
}: PatientCardPrintModalProps) {
  return (
    <PrintCenterModal
      initialDocType={mode === "card" ? "id-card" : "patient-list"}
      initialPatientIds={patients.map((p) => p.id)}
      onClose={onClose}
    />
  );
}
