import type { Role } from "./admin-roles";
export const dailyPages = [
  "dashboard",
  "appointments",
  "patients",
  "queue",
  "doctor-desk",
  "medicines",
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

// Demo records retain only the first two and last four mobile digits.
export function mobileMatches(phone: string, query: string) {
  const digits = query.trim().replace(/^\+91\s*/, "");
  if (!/^\d{10}$/.test(digits)) return false;
  const stored = phone.replace(/\D/g, "");
  return phone.includes("•")
    ? stored.endsWith(digits.slice(0, 2) + digits.slice(-4))
    : stored.endsWith(digits);
}

export function caseTerms(
  firstDate: string | undefined,
  today: string,
  validityDays: number,
  fullPaise: number,
) {
  if (!firstDate) return { fee: fullPaise, valid: false, through: "" };
  const start = Date.parse(firstDate);
  const end = start + (validityDays - 1) * 86400000;
  const valid = start <= Date.parse(today) && Date.parse(today) <= end;
  return {
    fee: valid ? Math.round(fullPaise / 2) : fullPaise,
    valid,
    through: new Date(end).toISOString().slice(0, 10),
  };
}
