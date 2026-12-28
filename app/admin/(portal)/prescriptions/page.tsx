import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Prescriptions — Aastha Clinic Admin" };

export default function PrescriptionsPage() {
  return <ModulePlaceholder href="/admin/prescriptions" />;
}
