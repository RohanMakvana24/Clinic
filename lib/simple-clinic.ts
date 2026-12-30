import type { Role } from "./admin-roles";
export const dailyPages = [
  "dashboard",
  "appointments",
  "patients",
  "queue",
  "doctor-desk",
  "follow-ups",
  "billing",
  "expenses",
  "reports",
  "settings",
] as const;
export type DailyPage = (typeof dailyPages)[number];
export function dailyAccess(role: Role, page: string) {
  if (role === "Doctor")
    return (
      dailyPages.some((x) => x === page) ||
      ["profile", "settings/availability", "billing/services"].includes(page) ||
      /^prescriptions\/[^/]+\/print$/.test(page)
    );
  return (
    role === "Receptionist" &&
    ([
      "dashboard",
      "appointments",
      "patients",
      "queue",
      "follow-ups",
      "billing",
    ].includes(page) ||
      /^prescriptions\/[^/]+\/print$/.test(page))
  );
}
