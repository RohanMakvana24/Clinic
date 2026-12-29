import { RxDetailsClient } from "@/components/admin/prescriptions/RxDetailsClient";

export const instant = false;

export default async function PrescriptionDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RxDetailsClient id={id} />;
}
