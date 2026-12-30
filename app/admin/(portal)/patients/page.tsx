import type { Metadata } from "next";
import { PatientsDirectoryClient } from "@/components/admin/patients/PatientsDirectoryClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Patients — Aastha Clinic Admin",
};

export default function PatientsPage() {
  return <PatientsDirectoryClient />;
}
