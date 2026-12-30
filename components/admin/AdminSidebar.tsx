"use client";

import { useScrollLock } from "./ui/useScrollLock";

import { ChevronDown, LogOut, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FocusEvent, type MouseEvent } from "react";
import {
  ADMIN_NAV_GROUPS,
  findAdminNavItem,
} from "@/lib/admin-navigation";
import { clinic } from "@/lib/clinic-data";
import { useClinicStore } from "./ClinicStoreProvider";

type AdminSidebarProps = {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onRequestLogout: () => void;
};

type TooltipState = {
  label: string;
  top: number;
  left: number;
};

const DOCTOR_INITIALS = "VS";

function SidebarContent({
  collapsed,
  isMobile,
  onCloseMobile,
  onRequestLogout,
  onShowTooltip,
  onHideTooltip,
}: {
  collapsed: boolean;
  isMobile: boolean;
  onCloseMobile: () => void;
  onRequestLogout: () => void;
  onShowTooltip: (
    label: string,
    event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>,
  ) => void;
  onHideTooltip: () => void;
}) {
  const pathname = usePathname();
  const { state, stats, ready } = useClinicStore();
  const activeItem = findAdminNavItem(pathname);
  const railMode = collapsed && !isMobile;

  const openDueCount = (state?.billingInvoices ?? []).filter(
    (inv) =>
      inv.lifecycleStatus !== "Draft" &&
      inv.lifecycleStatus !== "Cancelled" &&
      inv.balanceDuePaise > 0,
  ).length;

  const badgeCounts: Record<string, number> = ready
    ? {
        appointments: stats.todaysAppointments,
        queue: stats.waitingQueueCount,
        "follow-ups": stats.dueFollowUpsCount + stats.overdueFollowUpsCount,
        outstanding: openDueCount,
        inventory: stats.lowStockMedicinesCount + stats.outOfStockMedicinesCount,
      }
    : {};

  // All groups start expanded; users can collapse any group cleanly.
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (groupId: string) => {
    setClosedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Fixed brand header */}
      <div
        className={`flex h-[68px] shrink-0 items-center border-b border-[#e5e9ec] ${
          railMode ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <Link
          href="/admin/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          onMouseEnter={
            railMode
              ? (event) => onShowTooltip("Aastha Clinic", event)
              : undefined
          }
          onMouseLeave={railMode ? onHideTooltip : undefined}
          className={`flex min-w-0 items-center rounded-lg outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#046c4b] ${
            railMode ? "justify-center" : "gap-2.5"
          }`}
          aria-label="Aastha Clinic — Dashboard"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f4f8f6] ring-1 ring-[#e2eae6]">
            <Image
              src="/images/aastha-clinic-icon.png"
              alt=""
              width={24}
              height={24}
              unoptimized
              className="size-6 select-none object-contain"
            />
          </span>
          {!railMode && (
            <span className="min-w-0 overflow-hidden">
              <span className="block truncate font-nav text-[14.5px] font-bold leading-tight tracking-[-0.015em] text-[#162123]">
                Aastha Clinic
              </span>
              <span className="mt-0.5 block truncate text-[11.5px] font-normal leading-tight text-[#647175]">
                Management System
              </span>
            </span>
          )}
        </Link>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[#526063] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scrollable navigation body */}
      <nav
        aria-label="Admin navigation"
        className={`admin-sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden py-3 ${
          railMode ? "px-2" : "px-3"
        }`}
      >
        <div className={railMode ? "space-y-3" : "space-y-4"}>
          {ADMIN_NAV_GROUPS.map((group, groupIndex) => {
            const groupHasActive = activeItem?.groupId === group.id;
            const isOpen = railMode
              ? true
              : !(closedGroups[group.id] && !groupHasActive);

            return (
              <div
                key={group.id}
                className={
                  railMode && groupIndex > 0
                    ? "border-t border-[#eef1f3] pt-3"
                    : ""
                }
              >
                {!railMode && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className="group mb-1 flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1 text-left transition-colors hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
                  >
                    <span className="font-nav text-[11px] font-semibold tracking-[0.06em] text-[#6d7a7d] uppercase group-hover:text-[#3b474a]">
                      {group.label}
                    </span>
                    <ChevronDown
                      className={`size-3.5 text-[#8a9699] transition-transform duration-200 ${
                        isOpen ? "rotate-0" : "-rotate-90"
                      }`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                )}

                <div className="admin-group-body" data-open={isOpen}>
                  <ul className="admin-group-inner space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeItem?.href === item.href;

                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={() => {
                              onHideTooltip();
                              if (isMobile) onCloseMobile();
                            }}
                            aria-current={active ? "page" : undefined}
                            aria-label={railMode ? item.label : undefined}
                            onMouseEnter={
                              railMode
                                ? (event) => onShowTooltip(item.label, event)
                                : undefined
                            }
                            onMouseLeave={railMode ? onHideTooltip : undefined}
                            onFocus={
                              railMode
                                ? (event) => onShowTooltip(item.label, event)
                                : undefined
                            }
                            onBlur={railMode ? onHideTooltip : undefined}
                            className={`group relative flex items-center rounded-lg text-[13.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[#046c4b] ${
                              railMode
                                ? "mx-auto size-10 justify-center"
                                : "min-h-[38px] gap-2.5 px-2.5 py-2 sm:min-h-[34px] sm:py-1.5"
                            } ${
                              active
                                ? "bg-[#edf6f2] font-semibold text-[#046c4b]"
                                : "font-medium text-[#3b474a] hover:bg-[#f3f6f5] hover:text-[#162123]"
                            }`}
                          >
                            <Icon
                              className={`size-[17px] shrink-0 transition-colors ${
                                active
                                  ? "text-[#046c4b]"
                                  : "text-[#6c797c] group-hover:text-[#2a3638]"
                              }`}
                              strokeWidth={active ? 2.1 : 1.75}
                              aria-hidden="true"
                            />
                            {!railMode && (
                              <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                                <span className="truncate leading-none">
                                  {item.label}
                                </span>
                                {badgeCounts[item.slug] > 0 && (
                                  <span
                                    className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                                      active
                                        ? "text-[#046c4b]"
                                        : item.slug === "inventory"
                                          ? "text-[#b45309]"
                                          : "text-[#6d7a7d]"
                                    }`}
                                  >
                                    {badgeCounts[item.slug]}
                                  </span>
                                )}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Fixed bottom profile + logout */}
      <div
        className={`shrink-0 border-t border-[#e5e9ec] bg-white ${
          railMode ? "p-2.5" : "p-3"
        }`}
      >
        {railMode ? (
          <div className="flex flex-col items-center gap-2">
            <span
              onMouseEnter={(event) =>
                onShowTooltip(`${state?.doctor.name ?? clinic.doctor} · Administrator`, event)
              }
              onMouseLeave={onHideTooltip}
              className="grid size-9 place-items-center rounded-full bg-[#edf6f2] font-nav text-[12px] font-bold text-[#046c4b] ring-1 ring-[#d1e7dd]"
            >
              {DOCTOR_INITIALS}
            </span>
            <button
              type="button"
              onClick={onRequestLogout}
              aria-label="Log out"
              onMouseEnter={(event) => onShowTooltip("Log out", event)}
              onMouseLeave={onHideTooltip}
              onFocus={(event) => onShowTooltip("Log out", event)}
              onBlur={onHideTooltip}
              className="grid size-9 cursor-pointer place-items-center rounded-lg text-[#526063] transition-colors hover:bg-[#fef3f2] hover:text-[#b42318] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
            >
              <LogOut className="size-4" strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-lg p-1.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-[#edf6f2] font-nav text-[12px] font-bold text-[#046c4b] ring-1 ring-[#d1e7dd]"
              >
                {DOCTOR_INITIALS}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold leading-tight text-[#162123]">
                  {state?.doctor.name ?? clinic.doctor}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] leading-tight text-[#647175]">
                  Administrator
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onRequestLogout}
              aria-label="Log out"
              title="Log out"
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#647175] transition-colors hover:bg-[#fef3f2] hover:text-[#b42318] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
            >
              <LogOut className="size-4" strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminSidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  onRequestLogout,
}: AdminSidebarProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useScrollLock(mobileOpen);
  useEffect(() => {
    if (!mobileOpen) return;
    // Match lg:hidden so a hidden drawer never keeps the desktop page locked.
    const desktop = window.matchMedia("(min-width: 64rem)");
    if (desktop.matches) {
      onCloseMobile();
      return;
    }
    desktop.addEventListener("change", onCloseMobile);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      desktop.removeEventListener("change", onCloseMobile);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const showTooltip = (
    label: string,
    event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>,
  ) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };

  const hideTooltip = () => setTooltip(null);

  return (
    <>
      {/* Desktop fixed collapsible sidebar */}
      <aside
        aria-label="Primary admin sidebar"
        className={`admin-sidebar-desktop fixed inset-y-0 left-0 z-30 hidden border-r border-[#e5e9ec] bg-white lg:block ${
          collapsed ? "w-[72px]" : "w-[252px]"
        }`}
      >
        <SidebarContent
          collapsed={collapsed}
          isMobile={false}
          onCloseMobile={onCloseMobile}
          onRequestLogout={onRequestLogout}
          onShowTooltip={showTooltip}
          onHideTooltip={hideTooltip}
        />
      </aside>

      {/* Mobile off-canvas drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden ${
          mobileOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!mobileOpen}
      >
        {/* Backdrop */}
        <div
          onClick={onCloseMobile}
          className={`absolute inset-0 bg-[#0d1c17]/40 backdrop-blur-[1px] transition-opacity duration-200 ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Drawer panel */}
        <aside
          aria-label="Mobile admin navigation"
          className={`relative h-full w-[268px] max-w-[85vw] border-r border-[#e5e9ec] bg-white shadow-[0_20px_50px_-20px_rgb(15_23_42/0.3)] transition-transform duration-200 ease-out ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <SidebarContent
            collapsed={false}
            isMobile={true}
            onCloseMobile={onCloseMobile}
            onRequestLogout={onRequestLogout}
            onShowTooltip={showTooltip}
            onHideTooltip={hideTooltip}
          />
        </aside>
      </div>

      {/* Portal-free fixed tooltip for collapsed desktop rail */}
      {collapsed && tooltip && (
        <div
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          className="admin-tooltip-bubble pointer-events-none fixed z-[60] hidden whitespace-nowrap rounded-md bg-[#162123] px-2.5 py-1.5 text-[12px] font-medium text-white shadow-[0_8px_20px_-6px_rgb(0_0_0/0.35)] lg:block"
        >
          {tooltip.label}
        </div>
      )}
    </>
  );
}
