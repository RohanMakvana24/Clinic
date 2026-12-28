"use client";

import {
  ArrowDownUp,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  FlaskConical,
  FolderOpen,
  HeartPulse,
  History,
  Pill,
  Printer,
  RotateCcw,
  Search,
  Stethoscope,
  StickyNote,
  UserPlus,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  DatePicker,
  EmptyState,
  Input,
  Modal,
  StatusBadge,
} from "@/components/admin/ui";
import { formatDate, formatTime } from "@/lib/admin-format";
import { formatPatientAge } from "@/lib/admin-patient-draft";
import {
  TIMELINE_CATEGORY_META,
  groupTimelineByMonthAndDate,
  type TimelineCategory,
  type TimelineEvent,
} from "@/lib/admin-timeline";
import type { Patient } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";
import type { ProfileTabId } from "./OverviewTab";

const CATEGORY_ICONS: Record<TimelineCategory, typeof History> = {
  registration: UserPlus,
  appointment: CalendarDays,
  consultation: Stethoscope,
  case: FileText,
  prescription: Pill,
  vital: HeartPulse,
  lab: FlaskConical,
  document: FolderOpen,
  followup: CalendarClock,
  billing: Wallet,
  note: StickyNote,
};

const ALL_CATEGORIES = Object.keys(
  TIMELINE_CATEGORY_META,
) as TimelineCategory[];

const PAGE_STEP = 15;

type TimelineTabProps = {
  patient: Patient;
  events: TimelineEvent[];
  onSwitchTab: (tab: ProfileTabId) => void;
  onOpenDocument?: (documentId: string) => void;
};

function TimelinePrintModal({
  patient,
  events,
  filterSummary,
  onClose,
}: {
  patient: Patient;
  events: TimelineEvent[];
  filterSummary: string;
  onClose: () => void;
}) {
  useEffect(() => {
    document.body.classList.add("admin-printing-receipt");
    return () => {
      document.body.classList.remove("admin-printing-receipt");
    };
  }, []);

  const groups = useMemo(() => groupTimelineByMonthAndDate(events), [events]);

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`Print Medical Timeline — ${patient.name}`}
      description={`${events.length} filtered chronological event${events.length === 1 ? "" : "s"}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button size="sm" icon={Printer} onClick={() => window.print()}>
            Print Timeline
          </Button>
        </>
      }
    >
      <div className="admin-receipt-print-area space-y-5 rounded-xl border border-[#dfe5e3] bg-white p-6 text-[12.5px] text-[#162123]">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#046c4b] pb-3.5">
          <div>
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#046c4b]">
              Aastha Homoeopathic Clinic
            </h2>
            <p className="text-[11.5px] font-medium text-[#475458]">
              {clinic.doctor}, {clinic.degree}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6d7a7d]">{clinic.address}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6d7a7d]">
              Patient Medical Timeline
            </p>
            <p className="mt-0.5 font-mono text-[14px] font-bold text-[#046c4b]">
              {patient.id}
            </p>
            <p className="text-[11px] text-[#6d7a7d] tabular-nums">
              Printed {formatDate(new Date().toISOString().slice(0, 10))}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fafbfb] px-3.5 py-2.5 text-[12px]">
          <div>
            <span className="font-semibold text-[#162123]">{patient.name}</span>{" "}
            <span className="text-[#526063]">
              ({formatPatientAge(patient.age, patient.ageUnit, patient.ageIsApprox)} ·{" "}
              {patient.gender} · Blood {patient.bloodGroup})
            </span>
          </div>
          <div className="text-[11.5px] text-[#647175]">{filterSummary}</div>
        </div>

        <div className="space-y-4">
          {groups.map((month) => (
            <div key={month.monthKey} className="space-y-2">
              <h3 className="border-b border-[#e5e9ec] pb-1 text-[12px] font-bold uppercase tracking-wider text-[#046c4b]">
                {month.monthLabel}
              </h3>
              <div className="space-y-2">
                {month.days.map((day) =>
                  day.items.map((ev) => {
                    const meta = TIMELINE_CATEGORY_META[ev.category];
                    return (
                      <div
                        key={ev.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-[#e8ecee] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#162123]">
                              {ev.title}
                            </span>
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: meta.bg,
                                color: meta.text,
                              }}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[12px] text-[#475458]">
                            {ev.summary}
                          </p>
                          {ev.staff && (
                            <p className="mt-0.5 text-[11px] text-[#6d7a7d]">
                              Recorded by: {ev.staff}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right text-[11px] text-[#526063] tabular-nums">
                          <p className="font-medium">{day.dateLabel}</p>
                          <p>{formatTime(ev.time)}</p>
                        </div>
                      </div>
                    );
                  }),
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export function TimelineTab({
  patient,
  events,
  onSwitchTab,
  onOpenDocument,
}: TimelineTabProps) {
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [selectedCategories, setSelectedCategories] = useState<
    TimelineCategory[]
  >([]);
  const [query, setQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [printOpen, setPrintOpen] = useState(false);

  const categoryCounts = useMemo(() => {
    const map = new Map<TimelineCategory, number>();
    for (const ev of events) {
      map.set(ev.category, (map.get(ev.category) ?? 0) + 1);
    }
    return map;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hasCatFilter = selectedCategories.length > 0;
    const catSet = new Set(selectedCategories);

    const list = events.filter((ev) => {
      if (hasCatFilter && !catSet.has(ev.category)) return false;
      if (dateFrom && ev.date < dateFrom) return false;
      if (dateTo && ev.date > dateTo) return false;
      if (q) {
        const hay = [
          ev.title,
          ev.summary,
          ev.staff ?? "",
          ev.status ?? "",
          TIMELINE_CATEGORY_META[ev.category].label,
          ...ev.details.map((d) => `${d.label} ${d.value}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) =>
      sortOrder === "newest"
        ? b.sortKey.localeCompare(a.sortKey)
        : a.sortKey.localeCompare(b.sortKey),
    );
    return list;
  }, [events, selectedCategories, dateFrom, dateTo, query, sortOrder]);

  const visibleEvents = useMemo(
    () => filteredEvents.slice(0, visibleCount),
    [filteredEvents, visibleCount],
  );

  const grouped = useMemo(
    () => groupTimelineByMonthAndDate(visibleEvents),
    [visibleEvents],
  );

  const hasActiveFilters =
    selectedCategories.length > 0 || Boolean(query.trim()) || Boolean(dateFrom) || Boolean(dateTo);

  const toggleCategory = (cat: TimelineCategory) => {
    setVisibleCount(PAGE_STEP);
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const resetFilters = () => {
    setSelectedCategories([]);
    setQuery("");
    setDateFrom("");
    setDateTo("");
    setVisibleCount(PAGE_STEP);
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleViewDetails = (ev: TimelineEvent) => {
    if (ev.documentId && onOpenDocument) {
      onOpenDocument(ev.documentId);
      return;
    }
    if (ev.targetTab) {
      onSwitchTab(ev.targetTab);
    }
  };

  const filterSummaryParts: string[] = [];
  if (selectedCategories.length > 0) {
    filterSummaryParts.push(
      `Categories: ${selectedCategories.map((c) => TIMELINE_CATEGORY_META[c].label).join(", ")}`,
    );
  } else {
    filterSummaryParts.push("All categories");
  }
  if (dateFrom || dateTo) {
    filterSummaryParts.push(
      `Range: ${dateFrom ? formatDate(dateFrom) : "Start"} – ${dateTo ? formatDate(dateTo) : "Today"}`,
    );
  }
  filterSummaryParts.push(sortOrder === "newest" ? "Newest first" : "Oldest first");

  return (
    <div className="space-y-4">
      {/* Header & Toolbar */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-[#162123]">
              Medical Timeline
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[#647175]">
              Showing {filteredEvents.length} of {events.length} chronological
              record{events.length === 1 ? "" : "s"} for {patient.name}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={ArrowDownUp}
              onClick={() =>
                setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))
              }
            >
              {sortOrder === "newest" ? "Newest First" : "Oldest First"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              disabled={filteredEvents.length === 0}
              onClick={() => setPrintOpen(true)}
            >
              Print Timeline
            </Button>
          </div>
        </div>

        {/* Search & Date Range */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_170px_170px_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              placeholder="Search visits, prescriptions, labs, staff..."
              className="pl-9"
              aria-label="Search medical timeline"
            />
          </div>
          <DatePicker
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setVisibleCount(PAGE_STEP);
            }}
            aria-label="Timeline start date"
          />
          <DatePicker
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setVisibleCount(PAGE_STEP);
            }}
            aria-label="Timeline end date"
          />
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={resetFilters}
              className="h-9"
            >
              Clear
            </Button>
          )}
        </div>

        {/* Category Filter Chips */}
        <div className="mt-3.5 flex flex-wrap gap-1.5" role="group" aria-label="Filter timeline by category">
          <button
            type="button"
            onClick={() => {
              setSelectedCategories([]);
              setVisibleCount(PAGE_STEP);
            }}
            className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
              selectedCategories.length === 0
                ? "border-[#046c4b] bg-[#046c4b] text-white"
                : "border-[#dce3e1] bg-[#f7faf9] text-[#475458] hover:border-[#b9d4c9] hover:text-[#162123]"
            }`}
          >
            All ({events.length})
          </button>
          {ALL_CATEGORIES.map((cat) => {
            const count = categoryCounts.get(cat) ?? 0;
            if (count === 0) return null;
            const meta = TIMELINE_CATEGORY_META[cat];
            const active = selectedCategories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCategory(cat)}
                className="cursor-pointer rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: meta.text,
                        borderColor: meta.text,
                        color: "#ffffff",
                      }
                    : {
                        backgroundColor: meta.bg,
                        borderColor: meta.border,
                        color: meta.text,
                      }
                }
              >
                {meta.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Chronological Grouped Timeline */}
      {grouped.length === 0 ? (
        <EmptyState
          icon={History}
          title="No timeline events match these filters"
          description="Try clearing the search term, adjusting the date range, or enabling additional categories."
          action={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {grouped.map((month) => (
            <section key={month.monthKey} aria-label={month.monthLabel} className="space-y-3">
              <div className="flex items-center gap-3">
                <h4 className="shrink-0 rounded-md border border-[#cde3d9] bg-[#edf6f2] px-2.5 py-1 text-[12px] font-semibold tracking-wide text-[#046c4b]">
                  {month.monthLabel}
                </h4>
                <div className="h-px flex-1 bg-[#e5e9ec]" />
              </div>

              <div className="space-y-4">
                {month.days.map((day) => (
                  <div key={day.date} className="grid grid-cols-1 gap-2 sm:grid-cols-[120px_1fr] sm:gap-4">
                    <div className="pt-1 sm:text-right">
                      <p className="text-[12.5px] font-semibold text-[#2c383b] tabular-nums">
                        {day.dateLabel}
                      </p>
                      <p className="text-[11px] text-[#7a878a]">
                        {day.items.length} event{day.items.length === 1 ? "" : "s"}
                      </p>
                    </div>

                    <div className="relative space-y-3 pl-7 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-[2px] before:bg-[#e5e9ec]">
                      {day.items.map((ev) => {
                        const meta = TIMELINE_CATEGORY_META[ev.category];
                        const Icon = CATEGORY_ICONS[ev.category];
                        const isExpanded = expandedIds.has(ev.id);
                        return (
                          <article
                            key={ev.id}
                            className="relative rounded-[14px] border border-[#e5e9ec] bg-white p-4 transition-colors hover:border-[#cdd8d4]"
                          >
                            {/* Timeline node dot */}
                            <span
                              aria-hidden="true"
                              className="absolute -left-7 top-4 grid size-7 place-items-center rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(22,33,35,0.08)]"
                              style={{
                                backgroundColor: meta.bg,
                                color: meta.text,
                              }}
                            >
                              <Icon className="size-3.5" strokeWidth={2} />
                            </span>

                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className="rounded px-2 py-0.5 text-[10.5px] font-semibold"
                                    style={{
                                      backgroundColor: meta.bg,
                                      color: meta.text,
                                    }}
                                  >
                                    {meta.label}
                                  </span>
                                  <span className="text-[11.5px] font-medium text-[#6d7a7d] tabular-nums">
                                    {formatTime(ev.time)}
                                  </span>
                                  {ev.status && <StatusBadge status={ev.status} />}
                                </div>

                                <h5 className="mt-1.5 text-[14px] font-semibold text-[#162123]">
                                  {ev.title}
                                </h5>
                                <p className="mt-0.5 text-[13px] leading-relaxed text-[#475458]">
                                  {ev.summary}
                                </p>
                                {ev.staff && (
                                  <p className="mt-1.5 text-[11.5px] text-[#6d7a7d]">
                                    Staff / Clinician:{" "}
                                    <span className="font-medium text-[#2c383b]">
                                      {ev.staff}
                                    </span>
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                {ev.details.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpand(ev.id)}
                                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#e0e6e4] bg-[#f8faf9] px-2.5 text-[12px] font-medium text-[#475458] transition-colors hover:bg-[#edf2f0] hover:text-[#162123]"
                                    aria-expanded={isExpanded}
                                  >
                                    <span>{isExpanded ? "Hide" : "Details"}</span>
                                    {isExpanded ? (
                                      <ChevronUp className="size-3.5" aria-hidden="true" />
                                    ) : (
                                      <ChevronDown className="size-3.5" aria-hidden="true" />
                                    )}
                                  </button>
                                )}
                                {(ev.targetTab || ev.documentId) && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    icon={ExternalLink}
                                    onClick={() => handleViewDetails(ev)}
                                  >
                                    View Details
                                  </Button>
                                )}
                              </div>
                            </div>

                            {isExpanded && ev.details.length > 0 && (
                              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl border border-[#eef1f2] bg-[#fafbfb] px-3.5 py-3 text-[12px] sm:grid-cols-2 lg:grid-cols-4">
                                {ev.details.map((d) => (
                                  <div key={`${ev.id}-${d.label}`} className="min-w-0">
                                    <dt className="text-[11px] font-medium text-[#6d7a7d]">
                                      {d.label}
                                    </dt>
                                    <dd className="mt-0.5 truncate font-medium text-[#162123]">
                                      {d.value}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {filteredEvents.length > visibleCount && (
            <div className="flex flex-col items-center justify-center gap-2 pt-1">
              <p className="text-[12px] text-[#6d7a7d]">
                Showing {visibleEvents.length} of {filteredEvents.length} events
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
              >
                Load More ({filteredEvents.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </div>
      )}

      {printOpen && (
        <TimelinePrintModal
          patient={patient}
          events={filteredEvents}
          filterSummary={filterSummaryParts.join(" · ")}
          onClose={() => setPrintOpen(false)}
        />
      )}
    </div>
  );
}
