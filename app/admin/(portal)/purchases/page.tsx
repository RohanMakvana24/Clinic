import type { Metadata } from "next";
import Pharmacy from "@/components/admin/pharmacy/Pharmacy";

export const instant = false;

export const metadata: Metadata = { title: "Purchases — Aastha Clinic Admin" };

export default function PurchasesPage() {
  return <Pharmacy />;
}
