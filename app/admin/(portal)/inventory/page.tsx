import type { Metadata } from "next";
import Pharmacy from "@/components/admin/pharmacy/Pharmacy";

export const instant = false;

export const metadata: Metadata = { title: "Inventory — Aastha Clinic Admin" };

export default function InventoryPage() {
  return <Pharmacy />;
}
