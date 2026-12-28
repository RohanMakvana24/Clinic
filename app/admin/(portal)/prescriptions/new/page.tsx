import type { Metadata } from "next";
import { QuickCreatePlaceholder } from "@/components/admin/QuickCreatePlaceholder";

export const metadata: Metadata = { title: "New Prescription — Aastha Clinic Admin" };

export default function NewPrescriptionPage() {
  return (
    <QuickCreatePlaceholder
      parentHref="/admin/prescriptions"
      title="New Prescription"
      description="Draft remedies, potencies, dosages, and follow-up instructions."
    />
  );
}
