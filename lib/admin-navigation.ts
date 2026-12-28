import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Boxes,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CircleDollarSign,
  ClipboardPenLine,
  CreditCard,
  FileBarChart,
  FileText,
  FolderOpen,
  Globe,
  History,
  LayoutDashboard,
  ListOrdered,
  Pill,
  Printer,
  Receipt,
  Settings,
  ShoppingBag,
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
        href: "/admin/case-papers",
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
      {
        slug: "medicines",
        label: "Medicines",
        href: "/admin/medicines",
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
