import type { Metadata } from "next";
import { DoctorDeskClient } from "@/components/admin/doctor-desk/DoctorDeskClient";

export const metadata: Metadata = {
  title: "Doctor Desk",
};

export const instant = false;

export default function DoctorDeskPage() {
  return <DoctorDeskClient />;
}
