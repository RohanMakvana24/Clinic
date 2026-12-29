import { InvoiceDetailsClient } from "@/components/admin/billing/InvoiceDetailsClient";

export const instant = false;

export default async function InvoiceDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvoiceDetailsClient invoiceId={decodeURIComponent(id)} />;
}
