import type { Metadata } from "next";
import { NewAppointmentPageClient } from "@/components/admin/appointments/NewAppointmentPageClient";

export const metadata: Metadata = {
  title: "New Appointment — Aastha Clinic Admin",
};

export default function NewAppointmentPage() {
  return <NewAppointmentPageClient />;
}
