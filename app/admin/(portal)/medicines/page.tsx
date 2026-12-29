import type { Metadata } from "next";
import Pharmacy from "@/components/admin/pharmacy/Pharmacy";

export const instant = false;

export const metadata: Metadata = { title: "Medicines — Aastha Clinic Admin" };

export default function MedicinesPage() {
  return <Pharmacy />;
}
