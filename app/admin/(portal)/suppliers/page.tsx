import type { Metadata } from "next";
import Pharmacy from "@/components/admin/pharmacy/Pharmacy";

export const instant = false;

export const metadata: Metadata = { title: "Suppliers — Aastha Clinic Admin" };

export default function SuppliersPage() {
  return <Pharmacy />;
}
