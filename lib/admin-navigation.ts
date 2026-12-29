import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Boxes,
  Calculator,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CircleDollarSign,
  ClipboardPenLine,
  CreditCard,
  FileBarChart,
  FileCheck2,
  FileText,
  FolderOpen,
  Globe,
  History,
  LayoutDashboard,
  ListOrdered,
  Pill,
  Printer,
  Receipt,
  RotateCcw,
  Settings,
  ShoppingBag,
  Stethoscope,
  Truck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

export type AdminNavItem = {
  slug: string;
  label: string;
  href: string;
  icon: LucideIcon;
  groupId: string;
  groupLabel: string;
  description: string;
};

export type AdminNavGroup = {
  id: string;
  label: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      {
        slug: "dashboard",
        label: "Dashboard",
        href: "/admin/dashboard",
        icon: LayoutDashboard,
        groupId: "overview",
        groupLabel: "Overview",
        description: "Daily clinic summary and quick access to administration tools.",
      },
      {
        slug: "appointments",
        label: "Appointments",
        href: "/admin/appointments",
        icon: CalendarCheck,
        groupId: "overview",
        groupLabel: "Overview",
        description: "Manage scheduled patient bookings, confirmations, and visit statuses.",
      },
      {
        slug: "calendar",
        label: "Calendar",
        href: "/admin/calendar",
        icon: CalendarDays,
        groupId: "overview",
        groupLabel: "Overview",
        description: "View consultation slots, clinic timings, and weekly availability.",
      },
      {
        slug: "doctor-desk",
        label: "Doctor Desk",
        href: "/admin/doctor-desk",
        icon: Stethoscope,
        groupId: "overview",
        groupLabel: "Overview",
        description: "Consultation control panel with active patient, timer, and history.",
      },
      {
        slug: "queue",
        label: "Live Queue",
        href: "/admin/queue",
        icon: ListOrdered,
        groupId: "overview",
        groupLabel: "Overview",
        description: "Track walk-in tokens and current patient waiting room order.",
      },
    ],
  },
  {
    id: "clinical",
    label: "Clinical",
    items: [
      {
        slug: "patients",
        label: "Patients",
        href: "/admin/patients",
        icon: Users,
        groupId: "clinical",
        groupLabel: "Clinical",
        description: "Searchable directory of registered patients, contact details, and visit history.",
      },
      {
        slug: "case-papers",
        label: "Case Papers",
        href: "/admin/cases",
        icon: FileText,
        groupId: "clinical",
        groupLabel: "Clinical",
        description: "Structured clinical notes, complaints, observations, and homeopathic case sheets.",
      },
      {
        slug: "prescriptions",
        label: "Prescriptions",
        href: "/admin/prescriptions",
        icon: ClipboardPenLine,
        groupId: "clinical",
        groupLabel: "Clinical",
        description: "Create, review, and reprint patient prescriptions and dosage schedules.",
      },
      {
        slug: "follow-ups",
        label: "Follow-ups",
        href: "/admin/follow-ups",
        icon: CalendarClock,
        groupId: "clinical",
        groupLabel: "Clinical",
        description: "Keep track of upcoming review visits and ongoing treatment plans.",
      },
      {
        slug: "documents",
        label: "Medical Documents",
        href: "/admin/documents",
        icon: FolderOpen,
        groupId: "clinical",
        groupLabel: "Clinical",
        description: "Organize lab reports, diagnostic scans, certificates, and uploaded files.",
      },
      {
        slug: "certificates",
        label: "Certificates & Letters",
        href: "/admin/certificates",
        icon: FileCheck2,
        groupId: "clinical",
        groupLabel: "Clinical",
        description: "Generate medical certificates, referral letters, lab requests, and clinical summaries.",
      },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    items: [
      {
        slug: "billing",
        label: "Billing",
        href: "/admin/billing",
        icon: Receipt,
        groupId: "finance",
        groupLabel: "Finance",
        description: "Generate consultation invoices, itemized medicine bills, and receipts.",
      },
      {
        slug: "payments",
        label: "Payments",
        href: "/admin/payments",
        icon: CreditCard,
        groupId: "finance",
        groupLabel: "Finance",
        description: "Record and reconcile cash, UPI, card, and bank transfer collections.",
      },
      {
        slug: "outstanding",
        label: "Outstanding",
        href: "/admin/outstanding",
        icon: CircleDollarSign,
        groupId: "finance",
        groupLabel: "Finance",
        description: "Monitor pending patient balances and partially settled invoices.",
      },
      {
        slug: "refunds",
        label: "Refunds",
        href: "/admin/refunds",
        icon: RotateCcw,
        groupId: "finance",
        groupLabel: "Finance",
        description: "Process and audit simulated full or partial payment refunds.",
      },
      {
        slug: "daily-closing",
        label: "Daily Closing",
        href: "/admin/daily-closing",
        icon: Calculator,
        groupId: "finance",
        groupLabel: "Finance",
        description: "Daily collections, payment method split, cash count, and day closing.",
      },
      {
        slug: "expenses",
        label: "Expenses",
        href: "/admin/expenses",
        icon: Wallet,
        groupId: "finance",
        groupLabel: "Finance",
        description: "Track clinic operational costs, utilities, rent, and staff disbursements.",
      },
    ],
  },
  {
    id: "pharmacy",
    label: "Pharmacy",
    items: [
      {slug: "pharmacy", label: "Pharmacy overview", href: "/admin/pharmacy", icon: LayoutDashboard, groupId: "pharmacy", groupLabel: "Pharmacy", description: "Pharmacy overview and inventory operations"},
      {slug: "dispensing", label: "Dispensing", href: "/admin/pharmacy/dispensing", icon: Pill, groupId: "pharmacy", groupLabel: "Pharmacy", description: "Dispensing and inventory operations"},
      {slug: "stock-alerts", label: "Stock alerts", href: "/admin/inventory/alerts", icon: Boxes, groupId: "pharmacy", groupLabel: "Pharmacy", description: "Stock alerts and inventory operations"},
      {slug: "pharmacy-reports", label: "Stock reports", href: "/admin/pharmacy/reports", icon: BarChart3, groupId: "pharmacy", groupLabel: "Pharmacy", description: "Stock reports and inventory operations"},
      {
        slug: "medicines",
        label: "Medicines",
        href: "/admin/pharmacy/medicines",
        icon: Pill,
        groupId: "pharmacy",
        groupLabel: "Pharmacy",
        description: "Maintain the catalog of homeopathic remedies, potencies, and pack sizes.",
      },
      {
        slug: "inventory",
        label: "Inventory",
        href: "/admin/inventory",
        icon: Boxes,
        groupId: "pharmacy",
        groupLabel: "Pharmacy",
        description: "Monitor batch quantities, low-stock alerts, and expiry dates.",
      },
      {
        slug: "purchases",
        label: "Purchases",
        href: "/admin/purchases",
        icon: ShoppingBag,
        groupId: "pharmacy",
        groupLabel: "Pharmacy",
        description: "Log medicine restock orders, supplier invoices, and received shipments.",
      },
      {
        slug: "suppliers",
        label: "Suppliers",
        href: "/admin/suppliers",
        icon: Truck,
        groupId: "pharmacy",
        groupLabel: "Pharmacy",
        description: "Manage distributor contacts, order histories, and payment terms.",
      },
    ],
  },
  {
    id: "management",
    label: "Management",
    items: [
      {
        slug: "reports",
        label: "Reports",
        href: "/admin/reports",
        icon: FileBarChart,
        groupId: "management",
        groupLabel: "Management",
        description: "Export daily summaries, clinical logs, and financial statements.",
      },
      {
        slug: "analytics",
        label: "Analytics",
        href: "/admin/analytics",
        icon: BarChart3,
        groupId: "management",
        groupLabel: "Management",
        description: "Review patient flow, revenue trends, and clinic performance indicators.",
      },
      {
        slug: "staff",
        label: "Staff Management",
        href: "/admin/staff",
        icon: UserCog,
        groupId: "management",
        groupLabel: "Management",
        description: "Manage clinic staff profiles, access roles, and shift schedules.",
      },
      {
        slug: "website",
        label: "Website Management",
        href: "/admin/website",
        icon: Globe,
        groupId: "management",
        groupLabel: "Management",
        description: "Update public clinic timings, notices, FAQs, and displayed details.",
      },
      {
        slug: "print-templates",
        label: "Print Templates",
        href: "/admin/print-templates",
        icon: Printer,
        groupId: "management",
        groupLabel: "Management",
        description: "Configure clinic letterheads, prescription layouts, and invoice formats.",
      },
      {
        slug: "print-center",
        label: "Print Center",
        href: "/admin/print-center",
        icon: Printer,
        groupId: "management",
        groupLabel: "Management",
        description: "Centralized quick print, bulk ID card printing, alignment calibration, and print activity.",
      },
    ],
  },
  {
    id: "system",
    label: "System",
    items: [
      {
        slug: "activity-logs",
        label: "Activity Logs",
        href: "/admin/activity-logs",
        icon: History,
        groupId: "system",
        groupLabel: "System",
        description: "Audit trail of administrative actions and session events.",
      },
      {
        slug: "settings",
        label: "Settings",
        href: "/admin/settings",
        icon: Settings,
        groupId: "system",
        groupLabel: "System",
        description: "Clinic profile, branding preferences, security rules, and portal options.",
      },
      {
        slug: "availability",
        label: "Availability",
        href: "/admin/settings/availability",
        icon: CalendarClock,
        groupId: "system",
        groupLabel: "System",
        description: "Weekly clinic hours, slot durations, holidays, blocked times, and temporary status.",
      },
    ],
  },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap(
  (group) => group.items,
);

export function findAdminNavItem(pathname: string | null): AdminNavItem | null {
  if (!pathname) return null;
  const normalized = pathname.replace(/\/+$/, "") || "/admin";
  // Prefer exact match first, then longest prefix match for nested sub-routes
  const exact = ADMIN_NAV_ITEMS.find((item) => item.href === normalized);
  if (exact) return exact;
  const nested = ADMIN_NAV_ITEMS.filter((item) =>
    normalized.startsWith(`${item.href}/`),
  ).sort((a, b) => b.href.length - a.href.length);
  return nested[0] ?? null;
}

export function getAdminBreadcrumbs(
  pathname: string | null,
): Array<{ label: string; href?: string }> {
  const normalized = pathname?.replace(/\/+$/, "") || "/admin";
  if (normalized === "/admin/profile") {
    return [
      { label: "Account" },
      { label: "My Profile", href: "/admin/profile" },
    ];
  }
  if (normalized === "/admin/cases/templates") {
    return [
      { label: "Clinical" },
      { label: "Case Papers", href: "/admin/cases" },
      { label: "Templates", href: normalized },
    ];
  }
  const caseMatch = normalized.match(/^\/admin\/cases\/([^/]+)(?:\/(edit|follow-up|print))?$/);
  if (caseMatch && caseMatch[1] !== "new" && caseMatch[1] !== "templates") {
    const [, caseId, sub] = caseMatch;
    const base = [
      { label: "Clinical" },
      { label: "Case Papers", href: "/admin/cases" },
      { label: caseId, href: `/admin/cases/${caseId}` },
    ];
    if (sub === "edit") return [...base, { label: "Edit Case", href: normalized }];
    if (sub === "follow-up") return [...base, { label: "Follow-up", href: normalized }];
    if (sub === "print") return [...base, { label: "Print Preview", href: normalized }];
    return base;
  }
  if (normalized === "/admin/prescriptions/templates") {
    return [
      { label: "Clinical" },
      { label: "Prescriptions", href: "/admin/prescriptions" },
      { label: "Templates", href: normalized },
    ];
  }
  if (normalized === "/admin/prescriptions/favorites") {
    return [
      { label: "Clinical" },
      { label: "Prescriptions", href: "/admin/prescriptions" },
      { label: "Favourite Medicines", href: normalized },
    ];
  }
  const rxMatch = normalized.match(/^\/admin\/prescriptions\/([^/]+)(?:\/(edit|print))?$/);
  if (rxMatch && rxMatch[1] !== "new" && rxMatch[1] !== "templates" && rxMatch[1] !== "favorites") {
    const [, rxId, sub] = rxMatch;
    const base = [
      { label: "Clinical" },
      { label: "Prescriptions", href: "/admin/prescriptions" },
      { label: rxId, href: `/admin/prescriptions/${rxId}` },
    ];
    if (sub === "edit") return [...base, { label: "Edit Draft", href: normalized }];
    if (sub === "print") return [...base, { label: "Print Preview", href: normalized }];
    return base;
  }
  const fuMatch = normalized.match(/^\/admin\/follow-ups\/([^/]+)$/);
  if (fuMatch) {
    return [
      { label: "Clinical" },
      { label: "Follow-ups", href: "/admin/follow-ups" },
      { label: fuMatch[1], href: normalized },
    ];
  }
  if (normalized === "/admin/billing/services") {
    return [
      { label: "Finance" },
      { label: "Billing", href: "/admin/billing" },
      { label: "Service Charges", href: normalized },
    ];
  }
  if (normalized === "/admin/billing/settings") {
    return [
      { label: "Finance" },
      { label: "Billing", href: "/admin/billing" },
      { label: "Billing Settings", href: normalized },
    ];
  }
  const billMatch = normalized.match(/^\/admin\/billing\/([^/]+)(?:\/(edit|print))?$/);
  if (billMatch && !["new", "services", "settings"].includes(billMatch[1])) {
    const [, invId, sub] = billMatch;
    const base = [
      { label: "Finance" },
      { label: "Billing", href: "/admin/billing" },
      { label: invId, href: `/admin/billing/${invId}` },
    ];
    if (sub === "edit") return [...base, { label: "Edit Draft", href: normalized }];
    if (sub === "print") return [...base, { label: "Print Preview", href: normalized }];
    return base;
  }
  const payMatch = normalized.match(/^\/admin\/payments\/([^/]+)$/);
  if (payMatch) {
    return [
      { label: "Finance" },
      { label: "Payments", href: "/admin/payments" },
      { label: payMatch[1], href: normalized },
    ];
  }
  if (normalized === "/admin/certificates/templates") {
    return [
      { label: "Clinical" },
      { label: "Certificates & Letters", href: "/admin/certificates" },
      { label: "Templates", href: normalized },
    ];
  }
  const certMatch = normalized.match(/^\/admin\/certificates\/([^/]+)(?:\/(edit|print))?$/);
  if (certMatch && certMatch[1] !== "new" && certMatch[1] !== "templates") {
    const [, certId, sub] = certMatch;
    const base = [
      { label: "Clinical" },
      { label: "Certificates & Letters", href: "/admin/certificates" },
      { label: certId, href: `/admin/certificates/${certId}` },
    ];
    if (sub === "edit") return [...base, { label: "Edit Draft", href: normalized }];
    if (sub === "print") return [...base, { label: "Print Preview", href: normalized }];
    return base;
  }
  if (normalized === "/admin/print-settings") {
    return [
      { label: "Management" },
      { label: "Print Center", href: "/admin/print-center" },
      { label: "Print Settings", href: normalized },
    ];
  }
  const item = findAdminNavItem(normalized);
  if (!item) {
    return [{ label: "Admin", href: "/admin/dashboard" }];
  }
  if (normalized === `${item.href}/new`) {
    return [
      { label: item.groupLabel },
      { label: item.label, href: item.href },
      { label: "New", href: normalized },
    ];
  }
  return [
    { label: item.groupLabel },
    { label: item.label, href: item.href },
  ];
}
