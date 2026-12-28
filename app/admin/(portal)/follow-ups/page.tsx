import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/admin/ModulePlaceholder";

export const metadata: Metadata = { title: "Follow-ups — Aastha Clinic Admin" };

export default function FollowUpsPage() {
  return <ModulePlaceholder href="/admin/follow-ups" />;
}
