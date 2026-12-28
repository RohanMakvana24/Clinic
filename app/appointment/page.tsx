import type { Metadata } from "next";
import AppointmentStudio from "@/components/appointment/AppointmentStudio";

export const metadata: Metadata = {
  title: "Book Appointment — Aastha Clinic, Rajkot",
  description:
    "Prepare your appointment request with Dr. Vijay J. Sagar (BHMS) at Aastha Clinic, Rajkot.",
};

export default function AppointmentPage() {
  return <AppointmentStudio />;
}
