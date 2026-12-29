"use client";

import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  Clock,
  CornerDownLeft,
  FileCheck2,
  FileText,
  Pill,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import {
  clearRecentSearches,
  QUICK_CREATE_ACTIONS,
  readRecentSearches,
  saveRecentSearch,
} from "@/lib/admin-demo-data";
import { formatRelativeDate, formatTime } from "@/lib/admin-format";
import { ADMIN_NAV_ITEMS } from "@/lib/admin-navigation";
import { useClinicStore } from "./ClinicStoreProvider";

type PaletteSection =
  | "Recent Searches"
  | "Quick Actions"
  | "Patients"
  | "Cases"
  | "Prescriptions"
  | "Follow-ups"
  | "Appointments"
  | "Billing & Receipts"
  | "Certificates & Letters"
  | "Pharmacy"
  | "Navigation Pages";

type PaletteEntry = {
  id: string;
  section: PaletteSection;
  title: string;
  subtitle: string;
  href?: string;
  searchQuery?: string;
  badge?: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
};

type GlobalSearchPaletteProps = {
  onClose: () => void;
};

export function GlobalSearchPalette({ onClose }: GlobalSearchPaletteProps) {
  const router = useRouter();
  const { state } = useClinicStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readRecentSearches(),
  );
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const entries = useMemo<PaletteEntry[]>(() => {
    const trimmed = query.trim().toLowerCase();

    if (!trimmed) {
      const items: PaletteEntry[] = [];

      for (const term of recentSearches) {
        items.push({
          id: `recent-${term}`,
          section: "Recent Searches",
          title: term,
          subtitle: "Search again",
          searchQuery: term,
          icon: Clock,
        });
      }

      for (const action of QUICK_CREATE_ACTIONS) {
        items.push({
          id: `quick-${action.id}`,
          section: "Quick Actions",
          title: action.label,
          subtitle: action.description,
          href: action.href,
          icon: action.icon,
        });
      }

      const patients = state?.patients ?? [];
      for (const patient of patients.slice(0, 4)) {
        items.push({
          id: `pat-${patient.id}`,
          section: "Patients",
          title: patient.name,
          subtitle: `${patient.area}, ${patient.city} · ${patient.age}y, ${patient.gender}`,
          badge: patient.id,
          href: `/admin/patients/${patient.id}`,
          icon: UserRound,
        });
      }

      const clinicalCases = (state?.clinicalCases ?? []).filter(
        (c) => !c.archivedAt,
      );
      for (const c of clinicalCases.slice(0, 3)) {
        items.push({
          id: `case-${c.id}`,
          section: "Cases",
          title: `${c.caseNumber} · ${c.patientName}`,
          subtitle: `${c.defaultMode} · ${c.visitIds.length} visit${c.visitIds.length === 1 ? "" : "s"} · ${c.status}`,
          badge: c.id,
          href: `/admin/cases/${encodeURIComponent(c.id)}`,
          icon: FileText,
        });
      }

      const appointments = state?.appointments ?? [];
      for (const appt of appointments.slice(0, 3)) {
        items.push({
          id: `appt-${appt.id}`,
          section: "Appointments",
          title: `${appt.patientName} · ${appt.type}`,
          subtitle: `${formatRelativeDate(appt.date)} at ${formatTime(appt.time)} · ${appt.status}`,
          badge: appt.id,
          href: `/admin/appointments?ref=${encodeURIComponent(appt.id)}`,
          icon: CalendarCheck,
        });
      }

      for (const page of ADMIN_NAV_ITEMS.slice(0, 5)) {
        items.push({
          id: `nav-${page.slug}`,
          section: "Navigation Pages",
          title: page.label,
          subtitle: page.groupLabel,
          href: page.href,
          icon: page.icon,
        });
      }

      return items;
    }

    const items: PaletteEntry[] = [];

    if (state?.pharmacy) {
      const p = state.pharmacy;
      const records = [
        ...p.variants.map(v => ({
          id: v.sku, label: [state.medicineCatalog?.find(m => m.id === v.medicine)?.name,v.potency,v.sku,v.barcode,...p.lots.filter(b => b.sku===v.sku).map(b => b.no)].join(" "),
          url: "pharmacy/medicines/" + encodeURIComponent(v.medicine)
        })),
        ...p.orders.map(o => ({ id:o.id,label:o.id+" "+o.invoice,url:"purchases/"+o.id })),
        ...state.suppliers.map(s => ({id:s.id,label:s.name,url:"suppliers/"+s.id}))
      ];
      for (const r of records.filter(x=>x.label.toLowerCase().includes(trimmed)).slice(0,6))
        items.push({id:"ph-"+r.id, section:"Pharmacy",title:r.label,subtitle:r.id,href:"/admin/"+r.url,icon:Pill});
    }

    for (const action of QUICK_CREATE_ACTIONS) {
      if (
        action.label.toLowerCase().includes(trimmed) ||
        action.description.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `quick-${action.id}`,
          section: "Quick Actions",
          title: action.label,
          subtitle: action.description,
          href: action.href,
          icon: action.icon,
        });
      }
    }

    const patients = state?.patients ?? [];
    for (const patient of patients) {
      if (
        patient.name.toLowerCase().includes(trimmed) ||
        patient.id.toLowerCase().includes(trimmed) ||
        patient.area.toLowerCase().includes(trimmed) ||
        patient.city.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `pat-${patient.id}`,
          section: "Patients",
          title: patient.name,
          subtitle: `${patient.area}, ${patient.city} · ${patient.age}y, ${patient.gender} · Last visit ${formatRelativeDate(patient.lastVisit)}`,
          badge: patient.id,
          href: `/admin/patients/${patient.id}`,
          icon: UserRound,
        });
      }
    }

    const clinicalCases = (state?.clinicalCases ?? []).filter(
      (c) => !c.archivedAt,
    );
    for (const c of clinicalCases) {
      if (
        c.id.toLowerCase().includes(trimmed) ||
        c.caseNumber.toLowerCase().includes(trimmed) ||
        c.patientName.toLowerCase().includes(trimmed) ||
        c.patientId.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `case-${c.id}`,
          section: "Cases",
          title: `${c.caseNumber} · ${c.patientName}`,
          subtitle: `${c.patientId} · ${c.defaultMode} · ${c.visitIds.length} visit${c.visitIds.length === 1 ? "" : "s"} · ${c.status}`,
          badge: c.id,
          href: `/admin/cases/${encodeURIComponent(c.id)}`,
          icon: FileText,
        });
      }
    }

    const appointments = state?.appointments ?? [];
    for (const appt of appointments) {
      if (
        appt.id.toLowerCase().includes(trimmed) ||
        appt.patientName.toLowerCase().includes(trimmed) ||
        appt.patientId.toLowerCase().includes(trimmed) ||
        appt.type.toLowerCase().includes(trimmed) ||
        appt.status.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `appt-${appt.id}`,
          section: "Appointments",
          title: `${appt.patientName} · ${appt.type}`,
          subtitle: `${appt.patientId} · ${formatRelativeDate(appt.date)} at ${formatTime(appt.time)} · ${appt.status}`,
          badge: appt.id,
          href: `/admin/appointments?ref=${encodeURIComponent(appt.id)}`,
          icon: CalendarCheck,
        });
      }
    }

    // Privacy-safe search across Prescriptions (NO internalNotes)
    const digitalRx = (state?.digitalPrescriptions ?? []).filter((r) => !r.archivedAt);
    for (const rx of digitalRx) {
      if (
        rx.id.toLowerCase().includes(trimmed) ||
        rx.prescriptionNumber.toLowerCase().includes(trimmed) ||
        rx.patientName.toLowerCase().includes(trimmed) ||
        rx.patientId.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `rx-${rx.id}`,
          section: "Prescriptions",
          title: `${rx.prescriptionNumber} · ${rx.patientName}`,
          subtitle: `${rx.patientId} · ${rx.category} · ${rx.items.length} item${rx.items.length === 1 ? "" : "s"} · ${rx.status}`,
          badge: rx.status,
          href: `/admin/prescriptions/${encodeURIComponent(rx.id)}`,
          icon: Pill,
        });
      }
    }

    // Privacy-safe search across Follow-ups (NO internalRemarks)
    const followUps = state?.followUps ?? [];
    for (const fu of followUps) {
      if (
        fu.id.toLowerCase().includes(trimmed) ||
        fu.patientName.toLowerCase().includes(trimmed) ||
        fu.patientId.toLowerCase().includes(trimmed) ||
        fu.caseId.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `fu-${fu.id}`,
          section: "Follow-ups",
          title: `${fu.id} · ${fu.patientName}`,
          subtitle: `${fu.patientId} · Due ${formatRelativeDate(fu.dueDate)} · ${fu.purpose}`,
          badge: fu.workflowStatus ?? fu.status,
          href: `/admin/follow-ups/${encodeURIComponent(fu.id)}`,
          icon: CalendarClock,
        });
      }
    }

    // Privacy-safe search across Phase 08 Invoices & Payment Receipts (NO internalNotes)
    const billingInvoices = state?.billingInvoices ?? [];
    for (const inv of billingInvoices) {
      if (
        inv.invoiceNumber.toLowerCase().includes(trimmed) ||
        inv.id.toLowerCase().includes(trimmed) ||
        inv.patientName.toLowerCase().includes(trimmed) ||
        inv.patientId.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `binv-${inv.id}`,
          section: "Billing & Receipts",
          title: `${inv.invoiceNumber} · ${inv.patientName}`,
          subtitle: `${inv.category} · ${inv.date} · ${inv.paymentStatus}`,
          badge: inv.paymentStatus,
          href: `/admin/billing/${encodeURIComponent(inv.id)}`,
          icon: FileText,
        });
      }
    }
    const billingPayments = state?.billingPayments ?? [];
    for (const pay of billingPayments) {
      if (
        pay.id.toLowerCase().includes(trimmed) ||
        (pay.receiptNumber && pay.receiptNumber.toLowerCase().includes(trimmed)) ||
        pay.patientName.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `bpay-${pay.id}`,
          section: "Billing & Receipts",
          title: `${pay.receiptNumber || pay.id} · ${pay.patientName}`,
          subtitle: `${pay.primaryMethod} · ${pay.date} · ${pay.status}`,
          badge: pay.status,
          href: `/admin/payments/${encodeURIComponent(pay.id)}`,
          icon: FileText,
        });
      }
    }

    // Privacy-safe search across Phase 09 Certificates & Letters (NO body / clinicalStatement / internalNotes)
    const generatedDocs = (state?.generatedDocuments ?? []).filter(
      (d) => d.status !== "Archived",
    );
    for (const gdoc of generatedDocs) {
      if (
        gdoc.documentNumber.toLowerCase().includes(trimmed) ||
        gdoc.id.toLowerCase().includes(trimmed) ||
        gdoc.title.toLowerCase().includes(trimmed) ||
        gdoc.patientName.toLowerCase().includes(trimmed) ||
        gdoc.patientId.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `gdoc-${gdoc.id}`,
          section: "Certificates & Letters",
          title: `${gdoc.documentNumber} · ${gdoc.title}`,
          subtitle: `${gdoc.patientName} (${gdoc.patientId}) · ${gdoc.issueDate} · ${gdoc.status}`,
          badge: gdoc.status,
          href: `/admin/certificates/${encodeURIComponent(gdoc.id)}`,
          icon: FileCheck2,
        });
      }
    }

    for (const page of ADMIN_NAV_ITEMS) {
      if (
        page.label.toLowerCase().includes(trimmed) ||
        page.groupLabel.toLowerCase().includes(trimmed) ||
        page.description.toLowerCase().includes(trimmed)
      ) {
        items.push({
          id: `nav-${page.slug}`,
          section: "Navigation Pages",
          title: page.label,
          subtitle: `${page.groupLabel} · ${page.description}`,
          href: page.href,
          icon: page.icon,
        });
      }
    }

    return items;
  }, [query, recentSearches, state]);

  const safeActiveIndex =
    entries.length === 0 ? -1 : Math.min(activeIndex, entries.length - 1);

  useEffect(() => {
    if (safeActiveIndex < 0) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-palette-idx="${safeActiveIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [safeActiveIndex]);

  const selectEntry = (entry: PaletteEntry) => {
    if (entry.searchQuery) {
      setQuery(entry.searchQuery);
      setActiveIndex(0);
      inputRef.current?.focus();
      return;
    }

    const termToSave = query.trim() || entry.badge || entry.title;
    setRecentSearches(saveRecentSearch(termToSave));
    onClose();
    if (entry.href) {
      router.push(entry.href);
    }
  };

  const handleClearRecent = () => {
    clearRecentSearches();
    setRecentSearches([]);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const grouped = useMemo(() => {
    const order: PaletteSection[] = [
      "Recent Searches",
      "Quick Actions",
      "Patients",
      "Cases",
      "Prescriptions",
      "Follow-ups",
      "Appointments",
      "Billing & Receipts",
      "Certificates & Letters",
      "Pharmacy",
      "Navigation Pages",
    ];
    let runningIndex = 0;
    return order
      .map((section) => {
        const sectionItems = entries
          .filter((item) => item.section === section)
          .map((item) => ({ item, idx: runningIndex++ }));
        return { section, items: sectionItems };
      })
      .filter((group) => group.items.length > 0);
  }, [entries]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global search command palette"
      className="admin-backdrop fixed inset-0 z-[75] flex items-start justify-center bg-[#0c1a15]/40 px-4 pt-[10vh] backdrop-blur-[2px] sm:pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
          return;
        }
        if (event.key === "ArrowDown") {
          event.preventDefault();
          if (entries.length === 0) return;
          setActiveIndex((prev) => (prev + 1) % entries.length);
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          if (entries.length === 0) return;
          setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
          return;
        }
        if (event.key === "Enter" && safeActiveIndex >= 0) {
          const target = entries[safeActiveIndex];
          if (target) {
            event.preventDefault();
            selectEntry(target);
          }
        }
      }}
    >
      <div className="admin-modal-card flex max-h-[76vh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl border border-[#dce3e1] bg-white shadow-[0_28px_70px_-24px_rgb(2_59_41/0.35)]">
        {/* Search input header */}
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[#e8edeb] px-4">
          <Search
            className="size-[18px] shrink-0 text-[#046c4b]"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search patients, AST IDs, appointment refs, or pages…"
            aria-label="Search patients, IDs, appointments, or pages"
            className="min-w-0 flex-1 bg-transparent text-[14.5px] text-[#162123] placeholder:text-[#869396] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-[#6b787a] hover:bg-[#f2f5f4] hover:text-[#162123]"
            >
              <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden h-6 shrink-0 cursor-pointer items-center rounded border border-[#dce3e1] bg-[#f6f8fa] px-1.5 font-mono text-[11px] font-medium text-[#5c696d] hover:text-[#162123] sm:inline-flex"
          >
            Esc
          </button>
        </div>

        {/* Results body */}
        <div
          ref={listRef}
          className="admin-sidebar-scroll flex-1 overflow-y-auto px-2 py-2"
        >
          {grouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="grid size-11 place-items-center rounded-xl bg-[#f3f6f5] text-[#6c797c]">
                <Search className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="mt-3.5 text-[14.5px] font-semibold text-[#162123]">
                No results for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="mt-1 max-w-[340px] text-[13px] leading-[1.5] text-[#647175]">
                Try searching by patient name (e.g. Priya Patel), ID (AST-1041), appointment reference (APT-2026-014), or page name.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                className="mt-4 inline-flex h-8 cursor-pointer items-center rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
              >
                Reset search
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {grouped.map(({ section, items }) => (
                <div key={section}>
                  <div className="flex items-center justify-between px-2.5 pb-1 pt-1">
                    <p className="font-nav text-[11px] font-semibold tracking-[0.04em] text-[#6d7a7d]">
                      {section}
                    </p>
                    {section === "Recent Searches" && recentSearches.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearRecent}
                        className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#647175] transition-colors hover:bg-[#fef3f2] hover:text-[#b42318]"
                      >
                        <Trash2 className="size-3" strokeWidth={1.9} aria-hidden="true" />
                        <span>Clear recent</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    {items.map(({ item, idx }) => {
                      const Icon = item.icon;
                      const isActive = idx === safeActiveIndex;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-palette-idx={idx}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => selectEntry(item)}
                          className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                            isActive
                              ? "bg-[#edf6f2] text-[#046c4b]"
                              : "text-[#162123] hover:bg-[#f5f7f8]"
                          }`}
                        >
                          <span
                            className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                              isActive
                                ? "bg-white text-[#046c4b] ring-1 ring-[#cce4d9]"
                                : "bg-[#f3f6f5] text-[#5c696d]"
                            }`}
                          >
                            <Icon className="size-4" strokeWidth={1.85} />
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[13.5px] font-medium">
                                {item.title}
                              </span>
                              {item.badge && (
                                <span
                                  className={`shrink-0 font-mono text-[11px] tabular-nums ${
                                    isActive ? "text-[#046c4b]" : "text-[#647175]"
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-[12px] text-[#647175]">
                              {item.subtitle}
                            </span>
                          </span>

                          {isActive && (
                            <ArrowRight
                              className="size-4 shrink-0 text-[#046c4b]"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Minimal keyboard hint bar */}
        <div className="flex shrink-0 items-center justify-between border-t border-[#e8edeb] bg-[#f9fafb] px-4 py-2.5 text-[11.5px] text-[#647175]">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[#dce3e1] bg-white px-1 py-0.5 font-mono text-[10px]">
                ↑↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex items-center rounded border border-[#dce3e1] bg-white px-1 py-0.5 font-mono text-[10px]">
                <CornerDownLeft className="size-2.5" aria-hidden="true" />
              </kbd>
              <span>Select</span>
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <kbd className="rounded border border-[#dce3e1] bg-white px-1 py-0.5 font-mono text-[10px]">
                Esc
              </kbd>
              <span>Close</span>
            </span>
          </div>
          <span className="tabular-nums">{entries.length} items</span>
        </div>
      </div>
    </div>
  );
}
