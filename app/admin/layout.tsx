import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./admin.css";

export const metadata: Metadata = {
  title: "Admin Portal — Aastha Clinic",
  description: "Clinic management portal for Aastha Clinic, Rajkot.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#023b29",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="admin-portal">{children}</div>;
}
