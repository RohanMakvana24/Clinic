"use client";

import { Activity, ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SideDrawer } from "@/components/admin/ui";
import { formatRelativeTime } from "@/lib/admin-format";
import type { ActivityLog } from "@/lib/admin-types";

type AllActivityDrawerProps = {
  logs: ActivityLog[];
  onClose: () => void;
};

export function AllActivityDrawer({ logs, onClose }: AllActivityDrawerProps) {
  const [query, setQuery] = useState("");
  const [entityFilter, setEntityFilter] = useState("All");

  const entityTypes = useMemo(
    () => ["All", ...Array.from(new Set(logs.map((l) => l.entityType)))],
    [logs],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== "All" && log.entityType !== entityFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.entityId.toLowerCase().includes(q) ||
        log.actor.toLowerCase().includes(q)
      );
    });
  }, [logs, query, entityFilter]);

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title="Recent Clinic Activity"
      description={`${logs.length} recorded actions across patients, queue, and billing`}
      widthClass="max-w-[500px]"
      footer={
        <Link
          href="/admin/activity-logs"
          onClick={onClose}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] hover:bg-[#f6f8fa]"
        >
          <span>Open Activity Logs Page</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search action, patient, or ID…"
            aria-label="Search clinic activity"
            className="admin-input h-9 w-full rounded-lg border border-[#dce3e1] bg-[#f7f9f8] pl-9 pr-3 text-[13px] text-[#162123] placeholder:text-[#869396] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {entityTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setEntityFilter(type)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                entityFilter === type
                  ? "bg-[#edf6f2] text-[#046c4b]"
                  : "bg-[#f4f7f6] text-[#5c696d] hover:text-[#162123]"
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-[#647175]">
            No activity matches your search.
          </p>
        ) : (
          <ol className="divide-y divide-[#f0f3f4]">
            {filtered.map((log) => (
              <li key={log.id} className="flex items-start gap-3 py-3">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-[#edf6f2] text-[#046c4b]">
                  <Activity className="size-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[13px] font-semibold text-[#162123]">
                      {log.action}
                    </p>
                    <span className="shrink-0 text-[11px] text-[#7a878a] tabular-nums">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#526063]">{log.details}</p>
                  <p className="mt-0.5 text-[11px] text-[#7a878a]">
                    {log.actor} · <span className="font-mono">{log.entityId}</span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </SideDrawer>
  );
}
