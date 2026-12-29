import { Suspense } from "react";
import { RxBuilderClient } from "@/components/admin/prescriptions/RxBuilderClient";

export const instant = false;

export default function NewPrescriptionPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-10 text-center text-[13px] text-[#64747d]">
          Loading prescription builder...
        </div>
      }
    >
      <RxBuilderClient />
    </Suspense>
  );
}
