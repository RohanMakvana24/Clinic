"use client";
import { useISTTime } from "@/hooks/useISTTime";
import { availability, schedule } from "@/lib/clinic-schedule";

export function OpenStatus() {
  const now = useISTTime();
  const info = now && schedule.scheduleVerified ? availability(now) : null;
  return (
    <span
      className="open-status"
      data-state={info?.active ? "open" : "neutral"}
      role="status"
    >
      <i aria-hidden="true" />
      {info
        ? info.title + " · " + info.message
        : "Indicative hours · Confirm before visiting"}
    </span>
  );
}
