import type { Metadata } from "next";
import { PatientFormClient } from "@/components/admin/patients/form/PatientFormClient";

export const metadata: Metadata = {
  title: "Register New Patient — Aastha Clinic Admin",
};

export default function NewPatientPage() {
  return <PatientFormClient mode="create" />;
}
