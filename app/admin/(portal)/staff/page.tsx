import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Staff Management — Aastha Clinic Admin" };

export default function StaffPage() {
  return <ModulePlaceholder href="/admin/staff" />;
}
