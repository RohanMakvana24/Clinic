import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Purchases — Aastha Clinic Admin" };

export default function PurchasesPage() {
  return <ModulePlaceholder href="/admin/purchases" />;
}
