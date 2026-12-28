import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Medicines — Aastha Clinic Admin" };

export default function MedicinesPage() {
  return <ModulePlaceholder href="/admin/medicines" />;
}
