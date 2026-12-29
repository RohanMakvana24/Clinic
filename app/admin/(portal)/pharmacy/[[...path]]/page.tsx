import { Suspense } from "react";
import Pharmacy from "@/components/admin/pharmacy/Pharmacy";

export const instant = false;

export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  await params;
  return <Suspense fallback={<p>Loading inventory…</p>}><Pharmacy /></Suspense>;
}
