import { formatDate, formatTime } from "./admin-format";
import type {
  Appointment,
  AppointmentStatus,
  AppointmentStatusEvent,
  BookingSource,
  Patient,
  QueueToken,
} from "./admin-types";

export const APPOINTMENT_FILTER_TABS: ReadonlyArray<{
  id: "ALL" | AppointmentStatus;
  label: string;
}> = [
  { id: "ALL", label: "All" },
  { id: "Requested", label: "Requested" },
  { id: "Confirmed", label: "Confirmed" },
  { id: "Checked In", label: "Checked In" },
  { id: "Waiting", label: "Waiting" },
  { id: "In Consultation", label: "In Consultation" },
  { id: "Completed", label: "Completed" },
  { id: "Cancelled", label: "Cancelled" },
  { id: "No Show", label: "No Show" },
];

export const CANCELLATION_REASON_CATEGORIES = [
  "Doctor unavailable",
  "Patient request",
  "Emergency",
  "Duplicate booking",
  "Invalid request",
  "Other",
] as const;

export const CANCEL_REASON_PRESETS = CANCELLATION_REASON_CATEGORIES;

export function resolveBookingSource(appt: Appointment): BookingSource {
  if (appt.source) return appt.source;
  if (appt.mode === "Online") return "Online";
  return "Walk-in";
}

export function getSessionFromTime(time24: string): "Morning" | "Evening" {
  const hour = Number(time24.split(":")[0]);
  return Number.isFinite(hour) && hour < 15 ? "Morning" : "Evening";
}

export type AppointmentActionKey =
  | "view"
  | "confirm"
  | "check_in"
  | "generate_token"
  | "start_consultation"
  | "complete"
  | "reschedule"
  | "print_slip"
  | "cancel"
  | "no_show"
  | "view_patient";

/**
 * Returns only the clinically & operationally valid actions for an appointment's
 * current status, preventing invalid transitions or duplicate tokens.
 */
export function getValidAppointmentActions(
  status: AppointmentStatus,
  hasActiveToken: boolean,
): AppointmentActionKey[] {
  switch (status) {
    case "Requested":
      return ["view", "confirm", "reschedule", "print_slip", "cancel", "view_patient"];
    case "Scheduled":
      return [
        "view",
        "confirm",
        "check_in",
        "reschedule",
        "print_slip",
        "cancel",
        "no_show",
        "view_patient",
      ];
    case "Confirmed":
      return [
        "view",
        "check_in",
        ...(hasActiveToken ? [] : (["generate_token"] as AppointmentActionKey[])),
        "start_consultation",
        "reschedule",
        "print_slip",
        "cancel",
        "no_show",
        "view_patient",
      ];
    case "Checked In":
      return [
        "view",
        ...(hasActiveToken ? [] : (["generate_token"] as AppointmentActionKey[])),
        "start_consultation",
        "reschedule",
        "print_slip",
        "cancel",
        "no_show",
        "view_patient",
      ];
    case "Waiting":
      return [
        "view",
        ...(hasActiveToken ? [] : (["generate_token"] as AppointmentActionKey[])),
        "start_consultation",
        "reschedule",
        "print_slip",
        "cancel",
        "no_show",
        "view_patient",
      ];
    case "In Consultation":
      return ["view", "complete", "print_slip", "view_patient"];
    case "No Show":
      return ["view", "reschedule", "print_slip", "view_patient"];
    case "Completed":
    case "Cancelled":
    default:
      return ["view", "print_slip", "view_patient"];
  }
}

export function getStatusActionLabel(status: AppointmentStatus): string {
  switch (status) {
    case "Requested":
      return "Request Submitted";
    case "Scheduled":
      return "Appointment Scheduled";
    case "Confirmed":
      return "Appointment Confirmed";
    case "Checked In":
      return "Checked In";
    case "Waiting":
      return "Added to Queue";
    case "In Consultation":
      return "Consultation Started";
    case "Completed":
      return "Consultation Completed";
    case "Cancelled":
      return "Appointment Cancelled";
    case "No Show":
      return "Marked No Show";
    default:
      return status;
  }
}

export function buildAppointmentHistory(
  appt: Appointment,
): AppointmentStatusEvent[] {
  if (appt.statusHistory && appt.statusHistory.length > 0) {
    return [...appt.statusHistory]
      .map((ev) => ({
        ...ev,
        action: ev.action ?? getStatusActionLabel(ev.status),
      }))
      .sort((a, b) => a.at.localeCompare(b.at));
  }
  const source = resolveBookingSource(appt);
  const events: AppointmentStatusEvent[] = [
    {
      status: appt.status === "Requested" ? "Requested" : "Scheduled",
      action:
        appt.status === "Requested" ? "Request Submitted" : "Appointment Scheduled",
      at: appt.submittedAt ?? `${appt.createdAt}T09:00:00.000Z`,
      note: `Booked via ${source}`,
      by: appt.status === "Requested" ? appt.patientName : appt.doctorName,
      patientVisible: true,
    },
  ];
  if (appt.status !== "Requested" && appt.status !== "Scheduled") {
    events.push({
      status: appt.status,
      action: appt.rejectReason
        ? "Appointment Rejected"
        : getStatusActionLabel(appt.status),
      at: `${appt.date}T${appt.time.slice(0, 5)}:00.000Z`,
      note:
        appt.status === "Cancelled" && (appt.rejectReason || appt.cancelReason)
          ? appt.rejectReason ?? appt.cancelReason
          : `Status updated to ${appt.status}`,
      by: appt.doctorName,
      patientVisible: true,
    });
  }
  return events;
}

export type EnrichedAppointmentRow = Appointment & {
  patient: Patient | null;
  patientPhone: string;
  sourceResolved: BookingSource;
  sessionResolved: "Morning" | "Evening";
  token: QueueToken | null;
  tokenNumber: number | null;
};

export function exportAppointmentsToCSV(
  filename: string,
  rows: EnrichedAppointmentRow[],
) {
  const escape = (val: string | number | null | undefined) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    "Appointment ID",
    "Patient ID",
    "Patient Name",
    "Mobile",
    "Date",
    "Time",
    "Session",
    "Visit Type",
    "Booking Source",
    "Consultation Fee (INR)",
    "Token Number",
    "Status",
    "Reason",
    "Cancel Reason",
  ];

  const lines = [
    headers.map(escape).join(","),
    ...rows.map((r) =>
      [
        r.id,
        r.patientId,
        r.patientName,
        r.patientPhone,
        formatDate(r.date),
        formatTime(r.time),
        r.sessionResolved,
        r.type,
        r.sourceResolved,
        r.fee,
        r.tokenNumber !== null ? `#${String(r.tokenNumber).padStart(2, "0")}` : "",
        r.status,
        r.reason,
        r.cancelReason ?? "",
      ]
        .map(escape)
        .join(","),
    ),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
