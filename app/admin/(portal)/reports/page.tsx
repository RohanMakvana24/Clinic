import type { Metadata } from "next";
import { Finance } from "@/components/admin/finance/Finance";

export const instant = false;

export const metadata: Metadata = { title: "Reports — Aastha Clinic Admin" };

export default function ReportsPage() {
  return <Finance view="reports" />;
}
