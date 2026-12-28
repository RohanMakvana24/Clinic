import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Live Queue — Aastha Clinic Admin" };

export default function QueuePage() {
  return <ModulePlaceholder href="/admin/queue" />;
}
