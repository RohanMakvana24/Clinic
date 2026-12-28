import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Suppliers — Aastha Clinic Admin" };

export default function SuppliersPage() {
  return <ModulePlaceholder href="/admin/suppliers" />;
}
