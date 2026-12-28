import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Inventory — Aastha Clinic Admin" };

export default function InventoryPage() {
  return <ModulePlaceholder href="/admin/inventory" />;
}
