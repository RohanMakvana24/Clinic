import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Case Papers — Aastha Clinic Admin" };

export default function CasePapersPage() {
  return <ModulePlaceholder href="/admin/case-papers" />;
}
