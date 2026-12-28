import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Website Management — Aastha Clinic Admin" };

export default function WebsitePage() {
  return <ModulePlaceholder href="/admin/website" />;
}
