import type { Metadata } from "next";
import { CustomLetterheadsSection } from "@/components/admin/print/CustomLetterheadsSection";
import { PrintTemplatesGalleryClient } from "@/components/admin/print/PrintTemplatesGalleryClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Print Templates — Aastha Clinic Admin",
};

export default function PrintTemplatesPage() {
  return (
    <div className="space-y-8">
      <CustomLetterheadsSection />
      <PrintTemplatesGalleryClient />
    </div>
  );
}
