import { InvoicePrintClient } from "@/components/admin/billing/InvoicePrintClient";

export const instant = false;

export default async function InvoicePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvoicePrintClient invoiceId={decodeURIComponent(id)} />;
}
