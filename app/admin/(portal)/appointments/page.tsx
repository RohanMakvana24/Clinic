import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Appointments — Aastha Clinic Admin" };

export default function AppointmentsPage() {
  return <ModulePlaceholder href="/admin/appointments" />;
}
