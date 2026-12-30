"use client";

import FuzzyCritterFooter from "@/components/ui/fuzzy-critter-footer";
import { APPOINTMENT_HREF, NAV_ITEMS } from "@/components/navigation/nav-items";
import { useISTTime } from "@/hooks/useISTTime";
import { useSite } from "../SitePreview";
import { directions } from "@/lib/doctor-chapters";
import "./footer.css";

export default function Footer() {
  const { clinic } = useSite();
  const columns = [
    {
      title: "Explore",
      links: NAV_ITEMS.map(({ label, id }) => ({ label, href: "#" + id })),
    },
    {
      title: "Your visit",
      links: [
        { label: "Book Appointment", href: APPOINTMENT_HREF },
        { label: "Patient Reviews", href: "#reviews" },
        { label: "Questions", href: "#faq" },
        { label: "Get directions", href: directions },
      ],
    },
    {
      title: "Clinic hours",
      links: [clinic.weekdays, clinic.sunday].map((label) => ({
        label,
        href: "#clinic-timings",
      })),
    },
  ];

  const now = useISTTime();
  const year = now ? new Date(now.date).getUTCFullYear() + " " : "";

  return (
    <FuzzyCritterFooter
      className="clinic-footer"
      name="Aastha Clinic"
      tagline={`Homeopathic care with ${clinic.doctor}, ${clinic.degree}.\n${clinic.address}`}
      wordmark="આસ્થા ક્લીનીક"
      wordmarkLang="gu"
      curve={false}
      columns={columns}
      copyright={`© ${year}Aastha Clinic, Rajkot. Demo content · Details await clinic confirmation.`}
      legal={[{ label: "Back to top", href: "#home" }]}
    />
  );
}
