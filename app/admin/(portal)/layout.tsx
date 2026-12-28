import type { ReactNode } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";

export default function AdminPortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AdminLayout>{children}</AdminLayout>;
}
