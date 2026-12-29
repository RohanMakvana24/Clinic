import type { Metadata } from "next";
import { Finance } from "@/components/admin/finance/Finance";

export const instant = false;

export const metadata: Metadata = { title: "Expenses — Aastha Clinic Admin" };

export default function ExpensesPage() {
  return <Finance view="expenses" />;
}
