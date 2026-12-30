"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AdminToast, type ToastVariant } from "@/components/admin/AdminToast";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { formatINR } from "@/lib/admin-format";
import { subscribeOnlineRequestArrivals } from "@/lib/admin-store";
import type { EnrichedAppointmentRow } from "@/lib/admin-appointments";
import type { PrintDocType } from "@/lib/admin-print";
import { PrintCenterModal } from "@/components/admin/print/PrintCenterModal";
import { PatientDetailsDrawer } from "./PatientDetailsDrawer";
import { RescheduleAppointmentModal } from "../appointments/RescheduleAppointmentModal";
import { QuickBillingDrawer } from "./QuickBillingDrawer";
import { QuickPatientDrawer } from "./QuickPatientDrawer";

type ActiveDrawer =
  | { type: "patient-register" }
  | { type: "reschedule"; appointmentId: string }
  | { type: "patient-details"; patientId: string }
  | {
      type: "quick-billing";
      initialPatientId?: string;
      initialAppointmentId?: string;
      initialFee?: number;
    }
  | null;

type PrintCenterOptions = {
  docType?: PrintDocType;
  patientIds?: string[];
  appointmentId?: string;
  tokenId?: string;
  registerAppointments?: EnrichedAppointmentRow[];
  registerLabel?: string;
  blankForm?: boolean;
};

type AdminActionsContextValue = {
  openPatientRegister: () => void;
  openRescheduleAppointment: (appointmentId: string) => void;
  openPatientDetails: (patientId: string) => void;
  openQuickBilling: (opts?: {
    initialPatientId?: string;
    initialAppointmentId?: string;
    initialFee?: number;
  }) => void;
  openPrintCenter: (opts?: PrintCenterOptions) => void;
  notify: (message: string, variant?: ToastVariant) => void;
};

const AdminActionsContext = createContext<AdminActionsContextValue>({
  openPatientRegister: () => {},
  openRescheduleAppointment: () => {},
  openPatientDetails: () => {},
  openQuickBilling: () => {},
  openPrintCenter: () => {},
  notify: () => {},
});

export function AdminActionsProvider({ children }: { children: ReactNode }) {
  const { state, actions } = useClinicStore();
  const [drawer, setDrawer] = useState<ActiveDrawer>(null);
  const rescheduleTarget = drawer?.type === "reschedule"
    ? state?.appointments.find((a) => a.id === drawer.appointmentId)
    : undefined;
  const [printModal, setPrintModal] = useState<PrintCenterOptions | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    variant: ToastVariant;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const notify = useCallback(
    (message: string, variant: ToastVariant = "success") => {
      setToast({ message, variant });
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 3200);
    },
    [],
  );

  // Instant toast when a patient submits an online request in another tab
  useEffect(() => {
    return subscribeOnlineRequestArrivals(({ appointmentId, patientName }) => {
      notify(
        `New online request ${appointmentId} from ${patientName}`,
        "info",
      );
    });
  }, [notify]);

  const openPatientRegister = useCallback(() => {
    setDrawer({ type: "patient-register" });
  }, []);

  const openRescheduleAppointment = useCallback((appointmentId: string) => {
    setDrawer({
      type: "reschedule",
      appointmentId,
    });
  }, []);

  const openPatientDetails = useCallback((patientId: string) => {
    setDrawer({ type: "patient-details", patientId });
  }, []);

  const openQuickBilling = useCallback(
    (opts?: {
      initialPatientId?: string;
      initialAppointmentId?: string;
      initialFee?: number;
    }) => {
      setDrawer({
        type: "quick-billing",
        initialPatientId: opts?.initialPatientId,
        initialAppointmentId: opts?.initialAppointmentId,
        initialFee: opts?.initialFee,
      });
    },
    [],
  );

  const openPrintCenter = useCallback((opts?: PrintCenterOptions) => {
    setPrintModal(opts ?? {});
  }, []);

  const handleStartConsultationForPatient = useCallback(
    (patientId: string) => {
      if (!state) return;
      const patient = state.patients.find((p) => p.id === patientId);
      if (!patient) return;

      const todayAppt = state.appointments.find(
        (a) =>
          a.patientId === patientId &&
          a.status !== "Cancelled" &&
          a.status !== "Completed" &&
          a.status !== "No Show",
      );

      if (todayAppt) {
        actions.updateAppointment(todayAppt.id, { status: "In Consultation" });
        const existingToken = state.queueTokens.find(
          (q) =>
            q.appointmentId === todayAppt.id ||
            (q.patientId === patientId &&
              (q.status === "Waiting" || q.status === "In Consultation")),
        );
        if (existingToken) {
          actions.updateQueueToken(existingToken.id, { status: "In Consultation" });
        } else {
          const now = new Date();
          actions.createQueueToken({
            patientId: patient.id,
            patientName: patient.name,
            appointmentId: todayAppt.id,
            checkedInAt: `${String(now.getHours()).padStart(2, "0")}:${String(
              now.getMinutes(),
            ).padStart(2, "0")}`,
            session: now.getHours() < 15 ? "Morning" : "Evening",
            priority: "Normal",
            status: "In Consultation",
          });
        }
        notify(`Started consultation with ${patient.name}`);
      } else {
        notify("Open a walk-in case from Patients.", "info");
      }
      setDrawer(null);
    },
    [state, actions, notify],
  );

  const value = useMemo<AdminActionsContextValue>(
    () => ({
      openPatientRegister,
      openRescheduleAppointment,
      openPatientDetails,
      openQuickBilling,
      openPrintCenter,
      notify,
    }),
    [
      openPatientRegister,
      openRescheduleAppointment,
      openPatientDetails,
      openQuickBilling,
      openPrintCenter,
      notify,
    ],
  );

  return (
    <AdminActionsContext.Provider value={value}>
      {children}

      {drawer?.type === "patient-register" && (
        <QuickPatientDrawer
          onClose={() => setDrawer(null)}
          onViewExisting={(id) => setDrawer({ type: "patient-details", patientId: id })}
          onError={(msg) => notify(msg, "error")}
          onSaved={(patient) => {
            notify(`Registered ${patient.name} (${patient.id})`);
            setDrawer(null);
          }}
        />
      )}

      {rescheduleTarget && (
        <RescheduleAppointmentModal
          appointment={rescheduleTarget}
          onClose={() => setDrawer(null)}
          onRescheduled={(date, time) => {
            notify(`Rescheduled ${rescheduleTarget.patientName} to ${date} at ${time}`);
            setDrawer(null);
          }}
        />
      )}

      {drawer?.type === "patient-details" && (
        <PatientDetailsDrawer
          patientId={drawer.patientId}
          onClose={() => setDrawer(null)}

          onStartConsultation={handleStartConsultationForPatient}
          onGenerateBill={(id) =>
            setDrawer({ type: "quick-billing", initialPatientId: id })
          }
          onPrintPatient={(id) =>
            setPrintModal({ docType: "id-card", patientIds: [id] })
          }
        />
      )}

      {drawer?.type === "quick-billing" && (
        <QuickBillingDrawer
          initialPatientId={drawer.initialPatientId}
          initialAppointmentId={drawer.initialAppointmentId}
          initialFee={drawer.initialFee}
          onClose={() => setDrawer(null)}
          onError={(msg) => notify(msg, "error")}
          onSaved={(inv, payment) => {
            notify(
              payment
                ? `Saved ${inv.id} · Received ${formatINR(payment.amount)} via ${payment.method}`
                : `Generated invoice ${inv.id} (${inv.status})`,
            );
          }}
        />
      )}

      {printModal && (
        <PrintCenterModal
          initialDocType={printModal.docType}
          initialPatientIds={printModal.patientIds}
          initialAppointmentId={printModal.appointmentId}
          initialTokenId={printModal.tokenId}
          initialRegisterAppointments={printModal.registerAppointments}
          initialRegisterLabel={printModal.registerLabel}
          initialBlankForm={printModal.blankForm}
          onClose={() => setPrintModal(null)}
        />
      )}

      {toast && (
        <AdminToast
          message={toast.message}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </AdminActionsContext.Provider>
  );
}

export function useAdminActions(): AdminActionsContextValue {
  return useContext(AdminActionsContext);
}
