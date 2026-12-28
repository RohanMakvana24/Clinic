import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Settings — Aastha Clinic Admin" };

export default function SettingsPage() {
  return <ModulePlaceholder href="/admin/settings" />;
}
