import { Suspense } from "react";
import { InvoiceBuilderClient } from "@/components/admin/billing/InvoiceBuilderClient";
import { Skeleton } from "@/components/admin/ui";

export const instant = false;

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <InvoiceBuilderClient existingId={decodeURIComponent(id)} />
    </Suspense>
  );
}
