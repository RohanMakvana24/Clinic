import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Payments — Aastha Clinic Admin" };

export default function PaymentsPage() {
  return <ModulePlaceholder href="/admin/payments" />;
}
