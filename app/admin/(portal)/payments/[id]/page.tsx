import { PaymentDetailsClient } from "@/components/admin/billing/PaymentDetailsClient";

export const instant = false;

export default async function PaymentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PaymentDetailsClient paymentId={decodeURIComponent(id)} />;
}
