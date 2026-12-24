import { schedule, sessionLabel } from "./clinic-schedule";
// Directory details awaiting clinic confirmation before publication.
export const clinic = {
  doctor: "Dr. Vijay J. Sagar",
  degree: "BHMS",
  weekdays: "Mon – Sat: " + schedule.weekly[0].map(sessionLabel).join(", "),
  sunday: "Sun: " + schedule.weekly[6].map(sessionLabel).join(", "),
  address:
    "Backbone Shopping Center, Chandreshnagar Main Road, Near Mayani Chowk, Rajkot – 360004, Gujarat.",
  // Awaiting confirmation: digits with country code, e.g. "919876543210".
  // While null, call and WhatsApp actions show as pending.
  phone: null as string | null,
  whatsapp: null as string | null,
};
