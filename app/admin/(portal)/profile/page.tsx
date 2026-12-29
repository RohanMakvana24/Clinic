import { Management } from "@/components/admin/management/Management";

export const instant = false;
export const metadata = { title: "Profile — Aastha Clinic Admin" };

export default function Page() {
  return <Management view="profile" />;
}
