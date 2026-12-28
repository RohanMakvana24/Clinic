import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Calendar — Aastha Clinic Admin" };

export default function CalendarPage() {
  return <ModulePlaceholder href="/admin/calendar" />;
}
