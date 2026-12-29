import type { Metadata } from "next";
import { AvailabilitySettingsClient } from "@/components/admin/settings/AvailabilitySettingsClient";

export const metadata: Metadata = {
  title: "Availability & Time Slots — Aastha Clinic Admin",
};

export default function AvailabilitySettingsPage() {
  return <AvailabilitySettingsClient />;
}
