import { RxPrintClient } from "@/components/admin/prescriptions/RxPrintClient";

export const instant = false;

export default async function PrintPrescriptionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RxPrintClient id={id} />;
}
