import type { Metadata } from "next";
import { QuickCreatePlaceholder } from "@/components/admin/QuickCreatePlaceholder";

export const metadata: Metadata = { title: "New Invoice — Aastha Clinic Admin" };

export default function NewInvoicePage() {
  return (
    <QuickCreatePlaceholder
      parentHref="/admin/billing"
      title="New Invoice"
      description="Create an itemized consultation invoice and medicine bill for a patient."
    />
  );
}
