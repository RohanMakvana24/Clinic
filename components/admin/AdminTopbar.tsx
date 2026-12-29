"use client";

import {
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  History,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DOCTOR_AVAILABILITY_OPTIONS,
  QUICK_CREATE_ACTIONS,
  writeDoctorAvailability,
  type DoctorAvailabilityId,
} from "@/lib/admin-demo-data";
import { formatRelativeTime } from "@/lib/admin-format";
import { getAdminBreadcrumbs } from "@/lib/admin-navigation";
import type { ClinicNotification } from "@/lib/admin-types";
import { clinic } from "@/lib/clinic-data";
import { useAdminActions } from "./actions/AdminActionsProvider";
import { useClinicStore } from "./ClinicStoreProvider";
import {
  getAvailabilityConfigServerSnapshot,
  readAvailabilityConfig,
  subscribeAvailabilityConfig,
  updateTemporaryAvailability,
} from "@/lib/clinic-availability";

type AdminTopbarProps = {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobile: () => void;
  onOpenSearch: () => void;
  onRequestLogout: () => void;
  onNotify: (message: string) => void;
};

type DropdownId = "create" | "status" | "notifications" | "profile" | null;

const AVAILABILITY_EVENT = "aastha-admin-availability-change";

export function AdminTopbar({
  collapsed,
  onToggleCollapse,
  onOpenMobile,
  onOpenSearch,
  onRequestLogout,
  onNotify,
}: AdminTopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const breadcrumbs = getAdminBreadcrumbs(pathname);

  const { state, stats, actions } = useClinicStore();
  const { openPatientRegister, openBookAppointment, openQuickBilling } =
    useAdminActions();
  const [openMenu, setOpenMenu] = useState<DropdownId>(null);
  const notifications = state?.notifications ?? [];
  const actionsRef = useRef<HTMLDivElement>(null);

  const availConfig = useSyncExternalStore(
    subscribeAvailabilityConfig,
    readAvailabilityConfig,
    getAvailabilityConfigServerSnapshot,
  );
  const availabilityId = availConfig.temporary.status;
  const currentAvailability =
    DOCTOR_AVAILABILITY_OPTIONS.find((opt) => opt.id === availabilityId) ??
    DOCTOR_AVAILABILITY_OPTIONS[0];

  const unreadCount = stats.unreadNotificationsCount;

  useEffect(() => {
    if (!openMenu) return;
    const onMouseDown = (event: MouseEvent) => {
      if (
        actionsRef.current &&
        !actionsRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const toggleMenu = (id: Exclude<DropdownId, null>) => {
    setOpenMenu((prev) => (prev === id ? null : id));
  };

  const handleSelectAvailability = (nextId: DoctorAvailabilityId) => {
    const nextOption = DOCTOR_AVAILABILITY_OPTIONS.find(
      (opt) => opt.id === nextId,
    );
    writeDoctorAvailability(nextId);
    updateTemporaryAvailability({ status: nextId });
    window.dispatchEvent(new Event(AVAILABILITY_EVENT));
    setOpenMenu(null);
    if (nextOption) {
      onNotify(`Availability updated to ${nextOption.label}`);
    }
  };

  const handleToggleOnlinePause = () => {
    const nextPaused = !availConfig.temporary.onlineBookingPaused;
    updateTemporaryAvailability({ onlineBookingPaused: nextPaused });
    setOpenMenu(null);
    onNotify(
      nextPaused
        ? "Online appointment requests paused"
        : "Online appointment requests resumed",
    );
  };

  const handleMarkAllRead = () => {
    actions.markAllNotificationsRead();
    onNotify("All notifications marked as read");
  };

  const handleNotificationClick = (notif: ClinicNotification) => {
    if (notif.unread) {
      actions.markNotificationRead(notif.id);
    }
    setOpenMenu(null);
    router.push(notif.href);
  };

  return (
    <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between gap-3 border-b border-[#e5e9ec] bg-white/95 px-3 backdrop-blur-sm sm:gap-4 sm:px-6 lg:px-7">
      {/* Left: sidebar toggle + dynamic clickable breadcrumbs */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 lg:flex-initial">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Open navigation menu"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[#3b474a] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b] lg:hidden"
        >
          <Menu className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#526063] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b] lg:grid"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-[17px]" strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-[17px]" strokeWidth={1.8} aria-hidden="true" />
          )}
        </button>

        <span
          aria-hidden="true"
          className="hidden h-4 w-px shrink-0 bg-[#e2e7ea] sm:block"
        />

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 text-[13.5px]"
        >
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            const clickableHref =
              crumb.href ?? (index === 0 ? "/admin/dashboard" : undefined);

            return (
              <Fragment key={`${crumb.label}-${index}`}>
                {index > 0 && (
                  <ChevronRight
                    className="hidden size-3.5 shrink-0 text-[#9aa5a8] sm:block"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                )}
                {isLast ? (
                  <span className="truncate font-semibold text-[#162123]">
                    {crumb.label}
                  </span>
                ) : clickableHref ? (
                  <Link
                    href={clickableHref}
                    className="hidden truncate text-[#647175] transition-colors hover:text-[#046c4b] sm:inline whitespace-nowrap"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="hidden truncate text-[#647175] sm:inline whitespace-nowrap">
                    {crumb.label}
                  </span>
                )}
              </Fragment>
            );
          })}
        </nav>
      </div>

      {/* Center: Global Search command palette trigger */}
      <div className="hidden flex-1 justify-center px-2 md:flex lg:px-6">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Open global search (Ctrl+K)"
          className="group flex h-9 w-full max-w-[380px] cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-[#dce3e1] bg-[#f7f9f8] px-3 text-[13px] text-[#6d7a7d] transition-all hover:border-[#c3d0cb] hover:bg-white focus-visible:outline-2 focus-visible:outline-[#046c4b]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search
              className="size-4 shrink-0 text-[#7a878a] transition-colors group-hover:text-[#046c4b]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <span className="truncate">Search patients, IDs, appointments…</span>
          </span>
          <kbd className="hidden shrink-0 items-center gap-0.5 rounded-md border border-[#d9e0de] bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[#647175] lg:inline-flex">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Right: Actions */}
      <div ref={actionsRef} className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* Mobile search icon */}
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[#4b585b] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b] md:hidden"
        >
          <Search className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
        </button>

        {/* Quick Create dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu("create")}
            aria-expanded={openMenu === "create"}
            aria-haspopup="menu"
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#046c4b] px-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#035a3e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#046c4b] sm:px-3 whitespace-nowrap"
          >
            <Plus className="size-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            <span className="hidden sm:inline">Create</span>
            <ChevronDown
              className={`hidden size-3.5 opacity-80 transition-transform duration-150 sm:block ${
                openMenu === "create" ? "rotate-180" : ""
              }`}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>

          {openMenu === "create" && (
            <div
              role="menu"
              aria-label="Quick create actions"
              className="admin-popover absolute right-0 top-[calc(100%+8px)] z-40 w-[256px] rounded-xl border border-[#dfe5e3] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgb(2_59_41/0.22)]"
            >
              <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold text-[#6d7a7d]">
                Quick create
              </p>
              {QUICK_CREATE_ACTIONS.map((action) => {
                const Icon = action.icon;
                const drawerHandler =
                  action.id === "new-patient"
                    ? openPatientRegister
                    : action.id === "new-appointment"
                      ? () => openBookAppointment()
                      : action.id === "new-invoice"
                        ? () => openQuickBilling()
                        : null;

                if (drawerHandler) {
                  return (
                    <button
                      key={action.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        drawerHandler();
                      }}
                      className="group flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[#edf6f2]"
                    >
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-[#f3f6f5] text-[#4b585b] transition-colors group-hover:bg-white group-hover:text-[#046c4b]">
                        <Icon className="size-4" strokeWidth={1.85} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium leading-tight text-[#162123] group-hover:text-[#046c4b]">
                          {action.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#647175]">
                          {action.description}
                        </span>
                      </span>
                    </button>
                  );
                }

                return (
                  <Link
                    key={action.id}
                    href={action.href}
                    role="menuitem"
                    onClick={() => setOpenMenu(null)}
                    className="group flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors hover:bg-[#edf6f2]"
                  >
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-[#f3f6f5] text-[#4b585b] transition-colors group-hover:bg-white group-hover:text-[#046c4b]">
                      <Icon className="size-4" strokeWidth={1.85} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium leading-tight text-[#162123] group-hover:text-[#046c4b]">
                        {action.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#647175]">
                        {action.description}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Doctor Availability dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu("status")}
            aria-expanded={openMenu === "status"}
            aria-haspopup="menu"
            aria-label={`Doctor availability: ${currentAvailability.label}`}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-[#dfe5e3] bg-white px-2.5 text-[12.5px] font-medium text-[#2c383b] transition-colors hover:border-[#c3d0cb] hover:bg-[#f7f9f8] focus-visible:outline-2 focus-visible:outline-[#046c4b] whitespace-nowrap"
          >
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: currentAvailability.dotColor }}
            />
            <span className="hidden xl:inline">{currentAvailability.label}</span>
            <ChevronDown
              className={`hidden size-3.5 text-[#7a878a] transition-transform duration-150 xl:block ${
                openMenu === "status" ? "rotate-180" : ""
              }`}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>

          {openMenu === "status" && (
            <div
              role="menu"
              aria-label="Doctor availability status"
              className="admin-popover absolute right-0 top-[calc(100%+8px)] z-40 w-[236px] rounded-xl border border-[#dfe5e3] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgb(2_59_41/0.22)]"
            >
              <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold text-[#6d7a7d]">
                Clinic availability
              </p>
              {DOCTOR_AVAILABILITY_OPTIONS.map((option) => {
                const selected = option.id === availabilityId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => handleSelectAvailability(option.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      selected ? "bg-[#f3f6f5]" : "hover:bg-[#f7f9f8]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: option.dotColor }}
                      />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium leading-tight text-[#162123]">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#647175]">
                          {option.description}
                        </span>
                      </span>
                    </span>
                    {selected && (
                      <Check
                        className="size-4 shrink-0 text-[#046c4b]"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
              <div className="mt-1 border-t border-[#eef1f3] pt-1">
                <button
                  type="button"
                  onClick={handleToggleOnlinePause}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12px] font-medium text-[#2c383b] transition-colors hover:bg-[#f7f9f8]"
                >
                  <span>
                    {availConfig.temporary.onlineBookingPaused
                      ? "Resume Online Booking"
                      : "Pause Online Booking"}
                  </span>
                  <span
                    className={`size-2 rounded-full ${
                      availConfig.temporary.onlineBookingPaused
                        ? "bg-[#dc2626]"
                        : "bg-[#16a34a]"
                    }`}
                  />
                </button>
                <Link
                  href="/admin/settings/availability"
                  onClick={() => setOpenMenu(null)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[12px] font-semibold text-[#046c4b] transition-colors hover:bg-[#edf6f2]"
                >
                  <span>Manage Availability</span>
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Notifications Bell dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu("notifications")}
            aria-expanded={openMenu === "notifications"}
            aria-haspopup="menu"
            aria-label={
              unreadCount > 0
                ? `Notifications (${unreadCount} unread)`
                : "Notifications"
            }
            className="relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-transparent text-[#4b585b] transition-colors hover:border-[#e5e9ec] hover:bg-[#f3f6f5] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
          >
            <Bell className="size-[18px]" strokeWidth={1.85} aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#046c4b] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {openMenu === "notifications" && (
            <div
              role="menu"
              aria-label="Clinic notifications"
              className="admin-popover absolute right-[-44px] top-[calc(100%+8px)] z-40 flex max-h-[430px] w-[320px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-[#dfe5e3] bg-white shadow-[0_18px_40px_-14px_rgb(2_59_41/0.22)] sm:right-0 sm:w-[356px]"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#eef1f3] px-4 py-3">
                <div className="flex items-center gap-2">
                  <p className="text-[13.5px] font-semibold text-[#162123]">
                    Notifications
                  </p>
                  {unreadCount > 0 && (
                    <span className="text-[11.5px] font-medium text-[#046c4b] tabular-nums">
                      {unreadCount} unread
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={unreadCount === 0}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-[#046c4b] transition-colors hover:bg-[#edf6f2] disabled:cursor-default disabled:text-[#98a3a6] disabled:hover:bg-transparent"
                >
                  <CheckCheck className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>Mark all as read</span>
                </button>
              </div>

              <div className="admin-sidebar-scroll flex-1 overflow-y-auto divide-y divide-[#f0f3f4]">
                {notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleNotificationClick(notif)}
                    className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#f7f9f8] ${
                      notif.unread ? "bg-[#f8fcfa]" : "bg-white"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${
                        notif.unread ? "bg-[#046c4b]" : "bg-transparent"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={`truncate text-[13px] leading-tight ${
                            notif.unread
                              ? "font-semibold text-[#162123]"
                              : "font-medium text-[#3b474a]"
                          }`}
                        >
                          {notif.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#7a878a] tabular-nums">
                          {formatRelativeTime(notif.createdAt)}
                        </span>
                      </span>
                      <span className="mt-1 block text-[12px] leading-[1.45] text-[#5c696d]">
                        {notif.description}
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              <div className="shrink-0 border-t border-[#eef1f3] bg-[#fafbfb] px-4 py-2 text-center">
                <Link
                  href="/admin/activity-logs"
                  onClick={() => setOpenMenu(null)}
                  className="text-[12px] font-medium text-[#046c4b] hover:underline"
                >
                  View activity logs
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Profile dropdown */}
        <div className="relative pl-0.5 sm:pl-1">
          <button
            type="button"
            onClick={() => toggleMenu("profile")}
            aria-expanded={openMenu === "profile"}
            aria-haspopup="menu"
            aria-label="Open doctor profile menu"
            className="flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg p-1 pr-1.5 transition-colors hover:bg-[#f3f6f5] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
          >
            <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-[#edf6f2] font-nav text-[11.5px] font-bold text-[#046c4b] ring-1 ring-[#cce4d9]">
              VS
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 size-2.5 rounded-full ring-2 ring-white"
                style={{ backgroundColor: currentAvailability.dotColor }}
              />
            </span>
            <ChevronDown
              className={`hidden size-3.5 text-[#6d7a7d] transition-transform duration-150 sm:block ${
                openMenu === "profile" ? "rotate-180" : ""
              }`}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>

          {openMenu === "profile" && (
            <div
              role="menu"
              aria-label="Doctor account menu"
              className="admin-popover absolute right-0 top-[calc(100%+8px)] z-40 w-[256px] rounded-xl border border-[#dfe5e3] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgb(2_59_41/0.22)]"
            >
              <div className="border-b border-[#eef1f3] px-3 pb-3 pt-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#edf6f2] font-nav text-[13px] font-bold text-[#046c4b] ring-1 ring-[#cce4d9]">
                    VS
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold leading-tight text-[#162123]">
                      {state?.doctor.name ?? clinic.doctor}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] leading-tight text-[#647175]">
                      {clinic.degree} · Administrator
                    </p>
                  </div>
                </div>
              </div>

              <div className="py-1">
                <Link
                  href="/admin/profile"
                  role="menuitem"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123]"
                >
                  <User className="size-4 text-[#6c797c]" strokeWidth={1.85} aria-hidden="true" />
                  <span>My Profile</span>
                </Link>
                <Link
                  href="/admin/settings"
                  role="menuitem"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123]"
                >
                  <Settings className="size-4 text-[#6c797c]" strokeWidth={1.85} aria-hidden="true" />
                  <span>Clinic Settings</span>
                </Link>
                <Link
                  href="/admin/activity-logs"
                  role="menuitem"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123]"
                >
                  <History className="size-4 text-[#6c797c]" strokeWidth={1.85} aria-hidden="true" />
                  <span>Activity Logs</span>
                </Link>
                <Link
                  href="/"
                  role="menuitem"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#2c383b] transition-colors hover:bg-[#f3f6f5] hover:text-[#162123]"
                >
                  <span className="flex items-center gap-2.5">
                    <ExternalLink className="size-4 text-[#6c797c]" strokeWidth={1.85} aria-hidden="true" />
                    <span>View Website</span>
                  </span>
                </Link>
              </div>

              <div className="border-t border-[#eef1f3] pt-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    onRequestLogout();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-[#b42318] transition-colors hover:bg-[#fef3f2]"
                >
                  <LogOut className="size-4" strokeWidth={1.85} aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
