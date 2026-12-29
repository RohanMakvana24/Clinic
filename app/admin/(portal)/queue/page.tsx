import type { Metadata } from "next";
import { LiveQueueClient } from "@/components/admin/queue/LiveQueueClient";

export const metadata: Metadata = {
  title: "Live Patient Queue",
};

export const instant = false;

export default function QueuePage() {
  return <LiveQueueClient />;
}
