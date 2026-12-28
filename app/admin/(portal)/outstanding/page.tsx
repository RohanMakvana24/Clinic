import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Outstanding — Aastha Clinic Admin" };

export default function OutstandingPage() {
  return <ModulePlaceholder href="/admin/outstanding" />;
}
