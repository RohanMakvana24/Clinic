import type { Metadata } from "next";
import { AppointmentsClient } from "@/components/admin/appointments/AppointmentsClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Appointments — Aastha Clinic Admin",
};

export default function AppointmentsPage() {
  return <AppointmentsClient />;
}
