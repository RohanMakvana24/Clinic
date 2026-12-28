export type NavItem = { label: string; id: string };

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", id: "home" },
  { label: "About Doctor", id: "about-doctor" },
  { label: "Treatments", id: "treatments" },
  { label: "Clinic Timings", id: "clinic-timings" },
  { label: "Contact", id: "contact" },
];

export const APPOINTMENT_HREF = "/appointment";
