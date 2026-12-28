import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Analytics — Aastha Clinic Admin" };

export default function AnalyticsPage() {
  return <ModulePlaceholder href="/admin/analytics" />;
}
