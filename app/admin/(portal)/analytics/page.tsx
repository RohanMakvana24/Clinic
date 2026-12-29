import type { Metadata } from "next";
import { Finance } from "@/components/admin/finance/Finance";

export const instant = false;

export const metadata: Metadata = { title: "Analytics — Aastha Clinic Admin" };

export default function AnalyticsPage() {
  return <Finance view="analytics" />;
}
