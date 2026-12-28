import type { Metadata } from "next";
import { PatientFormClient } from "@/components/admin/patients/form/PatientFormClient";

export const metadata: Metadata = {
  title: "Edit Patient — Aastha Clinic Admin",
};

export const instant = false;

export default async function EditPatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PatientFormClient mode="edit" patientId={id} />;
}
