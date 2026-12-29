import { Suspense } from "react";
import { InvoiceBuilderClient } from "@/components/admin/billing/InvoiceBuilderClient";
import { Skeleton } from "@/components/admin/ui";

export const instant = false;

export default function NewInvoicePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <InvoiceBuilderClient />
    </Suspense>
  );
}
