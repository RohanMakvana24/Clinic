import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Expenses — Aastha Clinic Admin" };

export default function ExpensesPage() {
  return <ModulePlaceholder href="/admin/expenses" />;
}
