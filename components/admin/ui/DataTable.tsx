"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Skeleton } from "./Feedback";

export type DataTableColumn<T> = {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
  className?: string;
};

type DataTableProps<T extends { id: string }> = {
  rows: T[];
  columns: DataTableColumn<T>[];
  searchPlaceholder?: string;
  searchKeys?: Array<(row: T) => string>;
  filterSlot?: ReactNode;
  pageSize?: number;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
};

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  searchPlaceholder = "Search records…",
  searchKeys,
  filterSlot,
  pageSize = 10,
  loading = false,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filter criteria.",
  onRowClick,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchKeys || searchKeys.length === 0) return rows;
    return rows.filter((row) =>
      searchKeys.some((getter) => getter(row).toLowerCase().includes(q)),
    );
  }, [rows, query, searchKeys]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const getVal = col.sortValue;
    return [...filtered].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      return sortDir === "asc"
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir("asc");
      return;
    }
    if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortKey(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#e5e9ec] bg-white">
      {/* Toolbar */}
      {(searchKeys || filterSlot) && (
        <div className="flex flex-col gap-3 border-b border-[#eef1f3] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          {searchKeys ? (
            <div className="relative w-full sm:max-w-[290px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                className="admin-input h-9 w-full rounded-lg border border-[#dce3e1] bg-[#f8faf9] pl-9 pr-3 text-[13px] text-[#162123] placeholder:text-[#869396] focus:bg-white"
              />
            </div>
          ) : (
            <div />
          )}

          {filterSlot && (
            <div className="flex flex-wrap items-center gap-2">{filterSlot}</div>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#eef1f3] bg-[#fafbfb]">
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                const alignClass =
                  col.align === "right"
                    ? "text-right"
                    : col.align === "center"
                      ? "text-center"
                      : "text-left";
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-2.5 text-[11.5px] font-semibold text-[#5c696d] ${alignClass} ${col.className ?? ""}`}
                  >
                    {col.sortable && col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex cursor-pointer items-center gap-1 transition-colors hover:text-[#162123] ${
                          col.align === "right" ? "flex-row-reverse" : ""
                        }`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="size-3.5 text-[#046c4b]" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="size-3.5 text-[#046c4b]" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3 text-[#9aa5a8]" aria-hidden="true" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#f0f3f4]">
            {loading ? (
              Array.from({ length: Math.min(pageSize, 5) }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-4/5" />
                    </td>
                  ))}
                </tr>
              ))
            ) : pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12 text-center">
                  <p className="text-[14px] font-semibold text-[#162123]">
                    {emptyTitle}
                  </p>
                  <p className="mt-1 text-[13px] text-[#647175]">
                    {emptyDescription}
                  </p>
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors ${
                    onRowClick ? "cursor-pointer hover:bg-[#f7faf9]" : "hover:bg-[#fafbfb]"
                  }`}
                >
                  {columns.map((col) => {
                    const alignClass =
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                          ? "text-center"
                          : "text-left";
                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-3 text-[13px] text-[#2c383b] ${alignClass} ${col.className ?? ""}`}
                      >
                        {col.render(row)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination footer */}
      {!loading && sorted.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-2 border-t border-[#eef1f3] px-4 py-2.5 text-[12px] text-[#647175] sm:flex-row">
          <p className="tabular-nums">
            Showing {(safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, sorted.length)} of {sorted.length}
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#dce3e1] bg-white text-[#3b474a] transition-colors hover:bg-[#f6f8fa] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="size-4" strokeWidth={1.9} aria-hidden="true" />
            </button>
            <span className="px-2 font-medium text-[#162123] tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#dce3e1] bg-white text-[#3b474a] transition-colors hover:bg-[#f6f8fa] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronRight className="size-4" strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
