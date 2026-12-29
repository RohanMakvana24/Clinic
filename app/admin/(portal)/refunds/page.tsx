import { Suspense } from "react";
import { RefundsClient } from "@/components/admin/billing/RefundsClient";
import { Skeleton } from "@/components/admin/ui";

export const instant = false;

export default function RefundsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <RefundsClient />
    </Suspense>
  );
}
