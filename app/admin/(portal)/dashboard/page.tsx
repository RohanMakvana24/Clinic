import type { Metadata } from "next";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const metadata: Metadata = {
  title: "Dashboard — Aastha Clinic Admin",
};

export default function DashboardPage() {
  return <AdminDashboardClient />;
}
