import { Management } from "@/components/admin/management/Management";

export const instant = false;
export const metadata = { title: "Activity Logs — Aastha Clinic Admin" };

export default function Page() {
  return <Management view="activity-logs" />;
}
