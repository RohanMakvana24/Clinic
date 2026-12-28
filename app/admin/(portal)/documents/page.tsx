import type { Metadata } from "next";
import { CentralDocumentsClient } from "@/components/admin/documents/CentralDocumentsClient";

export const metadata: Metadata = {
  title: "Medical Documents — Aastha Clinic Admin",
};

export default function DocumentsPage() {
  return <CentralDocumentsClient />;
}
