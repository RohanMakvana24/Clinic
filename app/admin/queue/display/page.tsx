import type { Metadata } from "next";
import { TvDisplayClient } from "@/components/admin/queue/TvDisplayClient";

export const metadata: Metadata = {
  title: "Waiting Room TV Display — Aastha Clinic",
  robots: { index: false, follow: false },
};

export default function QueueTvDisplayPage() {
  return <TvDisplayClient />;
}
