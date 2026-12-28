import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Activity Logs — Aastha Clinic Admin" };

export default function ActivityLogsPage() {
  return <ModulePlaceholder href="/admin/activity-logs" />;
}
