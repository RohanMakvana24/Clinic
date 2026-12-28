import type { Metadata } from "next";
import { QuickCreatePlaceholder } from "@/components/admin/QuickCreatePlaceholder";

export const metadata: Metadata = { title: "New Appointment — Aastha Clinic Admin" };

export default function NewAppointmentPage() {
  return (
    <QuickCreatePlaceholder
      parentHref="/admin/appointments"
      title="New Appointment"
      description="Schedule a new patient consultation slot and assign a clinic session."
    />
  );
}
