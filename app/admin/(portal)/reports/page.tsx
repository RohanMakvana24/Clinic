import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Reports — Aastha Clinic Admin" };

export default function ReportsPage() {
  return <ModulePlaceholder href="/admin/reports" />;
}
