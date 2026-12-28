"use client";

import { Download, Maximize2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Modal } from "@/components/admin/ui";

type ChartCardShellProps = {
  title: string;
  subtitle?: string;
  headerMeta?: ReactNode;
  filters?: ReactNode;
  onExportCSV?: () => void;
  expandable?: boolean;
  children: ReactNode;
  expandedContent?: ReactNode;
  className?: string;
};

export function ChartCardShell({
  title,
  subtitle,
  headerMeta,
  filters,
  onExportCSV,
  expandable = true,
  children,
  expandedContent,
  className = "",
}: ChartCardShellProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-label={title}
      className={`flex h-full min-w-0 flex-col rounded-[14px] border border-[#e5e9ec] bg-white ${className}`}
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#eef1f3] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.015em] text-[#162123]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-[12.5px] text-[#647175]">{subtitle}</p>
          )}
          {headerMeta && <div className="mt-2.5">{headerMeta}</div>}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onExportCSV && (
            <button
              type="button"
              onClick={onExportCSV}
              title="Download CSV"
              aria-label={`Download ${title} as CSV`}
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#e2e7ea] bg-white text-[#526063] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
            >
              <Download className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            </button>
          )}

          {expandable && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              title="Expand chart"
              aria-label={`Expand ${title}`}
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#e2e7ea] bg-white text-[#526063] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
            >
              <Maximize2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Filter bar */}
      {filters && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f3f4] px-5 py-2.5">
          {filters}
        </div>
      )}

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">{children}</div>

      {/* Enlarged Modal */}
      {expandable && (
        <Modal
          open={expanded}
          onClose={() => setExpanded(false)}
          title={title}
          description={subtitle}
          size="lg"
        >
          <div className="space-y-4">
            {headerMeta && <div>{headerMeta}</div>}
            {filters && <div className="flex flex-wrap gap-2">{filters}</div>}
            <div className="min-h-[340px] w-full">
              {expandedContent ?? children}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
