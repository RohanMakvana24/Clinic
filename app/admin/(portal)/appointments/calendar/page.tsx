import type { Metadata } from "next";
import { AppointmentCalendarClient } from "@/components/admin/appointments/calendar/AppointmentCalendarClient";

export const metadata: Metadata = {
  title: "Appointment Calendar — Aastha Clinic Admin",
};

export default function AppointmentCalendarPage() {
  return <AppointmentCalendarClient />;
}
