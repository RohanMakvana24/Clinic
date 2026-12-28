import type { Metadata } from "next";
import { QuickCreatePlaceholder } from "@/components/admin/QuickCreatePlaceholder";

export const metadata: Metadata = { title: "New Case — Aastha Clinic Admin" };

export default function NewCasePage() {
  return (
    <QuickCreatePlaceholder
      parentHref="/admin/case-papers"
      title="New Case"
      description="Record a new homeopathic case paper with chief complaints and observations."
    />
  );
}
