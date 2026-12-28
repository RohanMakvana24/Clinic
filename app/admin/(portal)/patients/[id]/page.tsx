import type { Metadata } from "next";
import { Suspense } from "react";
import { PatientProfileClient } from "@/components/admin/patients/profile/PatientProfileClient";
import { Skeleton } from "@/components/admin/ui";

export const metadata: Metadata = {
  title: "Patient 360° Profile — Aastha Clinic Admin",
};

export const instant = false;

function ProfileFallback() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-[136px] rounded-[14px]" />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[88px] rounded-[14px]" />
        ))}
      </div>
      <Skeleton className="h-11 rounded-xl" />
    </div>
  );
}

export default async function PatientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense fallback={<ProfileFallback />}>
      <PatientProfileClient patientId={id} />
    </Suspense>
  );
}
