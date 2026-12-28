import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Billing — Aastha Clinic Admin" };

export default function BillingPage() {
  return <ModulePlaceholder href="/admin/billing" />;
}
