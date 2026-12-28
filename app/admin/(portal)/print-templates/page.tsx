import type { Metadata } from "next";
import { PrintTemplatesGalleryClient } from "@/components/admin/print/PrintTemplatesGalleryClient";

export const metadata: Metadata = {
  title: "Print Templates — Aastha Clinic Admin",
};

export default function PrintTemplatesPage() {
  return <PrintTemplatesGalleryClient />;
}
