"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  CalendarPlus,
  CopyPlus,
  FileEdit,
  GitCompare,
  History,
  Lock,
  Pill,
  Printer,
  Receipt,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import {
  comparePrescriptions,
  formatItemDuration,
  formatItemInstructionsSummary,
  formatRxNumber,
} from "@/lib/admin-rx";
import { formatDate } from "@/lib/admin-format";
import { ScheduleFollowUpDrawer } from "@/components/admin/follow-ups/ScheduleFollowUpDrawer";

type Props = {
  id: string;
};

export function RxDetailsClient({ id }: Props) {
  const router = useRouter();
  const { state, ready, actions } = useClinicStore();
  const { notify } = useAdminActions();

  const [compareId, setCompareId] = useState("");
  const [repeatModalOpen, setRepeatModalOpen] = useState(false);
  const [repeatSelectedIds, setRepeatSelectedIds] = useState<string[]>([]);
  const [repeatIncludeAdvice, setRepeatIncludeAdvice] = useState(true);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [revisionReason, setRevisionReason] = useState("");
  const [revisionAdviceNote, setRevisionAdviceNote] = useState("");
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [followUpDrawerOpen, setFollowUpDrawerOpen] = useState(false);

  const rx = useMemo(
    () => (state?.digitalPrescriptions ?? []).find((r) => r.id === id),
    [state, id],
  );

  const patient = useMemo(
    () => (rx ? state?.patients.find((p) => p.id === rx.patientId) : undefined),
    [state, rx],
  );

  const otherPatientRx = useMemo(
    () =>
      rx
        ? (state?.digitalPrescriptions ?? []).filter(
            (r) => r.patientId === rx.patientId && r.id !== rx.id,
          )
        : [],
    [state, rx],
  );

  const compareTarget = useMemo(
    () => otherPatientRx.find((r) => r.id === compareId),
    [otherPatientRx, compareId],
  );

  const comparisonRows = useMemo(() => {
    if (!rx || !compareTarget) return [];
    return comparePrescriptions(compareTarget, rx);
  }, [rx, compareTarget]);

  const revisions = useMemo(
    () =>
      rx
        ? (state?.prescriptionRevisions ?? []).filter((rev) => rev.prescriptionId === rx.id)
        : [],
    [state, rx],
  );

  if (!ready) {
    return (
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-8 text-center text-[13px] text-[#64747d]">
        Loading prescription...
      </div>
    );
  }

  if (!rx) {
    return (
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-10">
        <EmptyState
          icon={Pill}
          title="Prescription not found"
          description="The requested prescription record could not be located."
          action={
            <Link href="/admin/prescriptions">
              <Button>Back to Prescriptions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  function openRepeatModal() {
    if (!rx) return;
    setRepeatSelectedIds(rx.items.map((i) => i.id));
    setRepeatIncludeAdvice(true);
    setRepeatModalOpen(true);
  }

  function handleConfirmRepeat() {
    if (!rx) return;
    const allNums = (state?.digitalPrescriptions ?? []).map((r) => r.prescriptionNumber);
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const nextNum = formatRxNumber(allNums, Number(todayIso.slice(0, 4)) || 2026);
    const copiedItems = rx.items
      .filter((i) => repeatSelectedIds.includes(i.id))
      .map((i) => ({
        ...i,
        id: `rxi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        snapshotUpdatedAt: undefined,
      }));
    const newDraft = actions.saveDigitalRxDraft({
      ...rx,
      id: nextNum,
      prescriptionNumber: nextNum,
      sourcePrescriptionId: rx.id,
      date: todayIso,
      time: now.toTimeString().slice(0, 5),
      status: "Draft",
      revision: 1,
      items: copiedItems,
      advice: repeatIncludeAdvice ? { ...rx.advice } : { includeInPrint: true },
      followUpPlan: { mode: "none", bookAppointment: false },
      finalizedAt: undefined,
      cancelledAt: undefined,
      cancelReason: undefined,
      archivedAt: undefined,
      archiveReason: undefined,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
    setRepeatModalOpen(false);
    notify(`Created draft ${newDraft.prescriptionNumber} from ${rx.prescriptionNumber}.`);
    router.push(`/admin/prescriptions/${newDraft.id}/edit`);
  }

  function handleRevise() {
    if (!rx) return;
    if (!revisionReason.trim()) {
      notify("Enter a revision reason.", "error");
      return;
    }
    actions.reviseDigitalRx({
      prescriptionId: rx.id,
      reason: revisionReason,
      updatedSummary: revisionAdviceNote.trim()
        ? "Updated general advice note"
        : "Formal revision recorded",
      applyPatch: (current) => ({
        ...current,
        advice: revisionAdviceNote.trim()
          ? { ...current.advice, general: revisionAdviceNote.trim() }
          : current.advice,
      }),
    });
    setRevisionModalOpen(false);
    setRevisionReason("");
    setRevisionAdviceNote("");
    notify("Revision recorded while preserving previous snapshot.");
  }

  function handleCancel() {
    if (!rx) return;
    if (!cancelReason.trim()) {
      notify("Enter a cancellation reason.", "error");
      return;
    }
    actions.cancelDigitalRx(rx.id, cancelReason);
    setCancelModalOpen(false);
    setCancelReason("");
    notify(`Cancelled ${rx.prescriptionNumber}.`);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Pill}
        title={rx.prescriptionNumber}
        description={`${rx.patientName} (${rx.patientId}) · ${formatDate(rx.date)}${rx.time ? ` ${rx.time}` : ""} · ${rx.category} · ${rx.printLanguage}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {["Finalized", "Revised"].includes(rx.status) && (
              <Link href={`/admin/pharmacy/dispensing/${encodeURIComponent(rx.id)}`}>Dispense medicines</Link>
            )}
            <Link href="/admin/prescriptions">
              <Button variant="secondary">
                <ArrowLeft className="h-3.5 w-3.5" />
                Directory
              </Button>
            </Link>
            {rx.status === "Draft" && (
              <Link href={`/admin/prescriptions/${rx.id}/edit`}>
                <Button variant="secondary">
                  <FileEdit className="h-3.5 w-3.5" />
                  Edit Draft
                </Button>
              </Link>
            )}
            <Button variant="secondary" onClick={openRepeatModal}>
              <CopyPlus className="h-3.5 w-3.5" />
              Repeat Rx
            </Button>
            {(rx.status === "Finalized" || rx.status === "Revised") && (
              <Button
                variant="secondary"
                onClick={() => {
                  setRevisionAdviceNote(rx.advice.general ?? "");
                  setRevisionModalOpen(true);
                }}
              >
                <History className="h-3.5 w-3.5" />
                Record Revision
              </Button>
            )}
            <Button variant="secondary" onClick={() => setFollowUpDrawerOpen(true)}>
              <CalendarPlus className="h-3.5 w-3.5" />
              Schedule Follow-up
            </Button>
            <Link href={`/admin/billing/new?patientId=${rx.patientId}&rxId=${rx.id}`}>
              <Button variant="secondary">
                <Receipt className="h-3.5 w-3.5" />
                Bill Visit / Medicines
              </Button>
            </Link>
            <Link href={`/admin/prescriptions/${rx.id}/print`}>
              <Button>
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
            </Link>
          </div>
        }
      />

      {/* Header Metadata Card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={rx.status} showDot />
              <span className="rounded bg-[#f0f4f5] px-2 py-0.5 text-[11px] font-semibold text-[#475861]">
                Revision {rx.revision}
              </span>
              {rx.sourcePrescriptionId && (
                <Link
                  href={`/admin/prescriptions/${rx.sourcePrescriptionId}`}
                  className="rounded bg-[#eef7f6] px-2 py-0.5 text-[11px] font-semibold text-[#0c4f49] hover:underline"
                >
                  Repeated from {rx.sourcePrescriptionId}
                </Link>
              )}
            </div>
            <div className="flex items-center gap-2">
              {rx.status !== "Cancelled" && (
                <Button variant="ghost" onClick={() => setCancelModalOpen(true)}>
                  <XCircle className="h-3.5 w-3.5 text-red-600" />
                  Cancel
                </Button>
              )}
              {rx.archivedAt ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    actions.archiveDigitalRx(rx.id, false);
                    notify("Prescription restored.");
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </Button>
              ) : (
                <Button variant="ghost" onClick={() => setArchiveConfirmOpen(true)}>
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </Button>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-4">
            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                Patient
              </span>
              <Link
                href={`/admin/patients/${rx.patientId}`}
                className="font-bold text-[#0f766e] hover:underline"
              >
                {rx.patientName}
              </Link>
            </div>
            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                Linked Case
              </span>
              {rx.caseId ? (
                <Link
                  href={`/admin/cases/${rx.caseId}`}
                  className="font-semibold text-[#0f766e] hover:underline"
                >
                  {rx.caseNumber || rx.caseId}
                </Link>
              ) : (
                "—"
              )}
            </div>
            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                Doctor
              </span>
              <span className="font-medium text-[#111e24]">{rx.assignedDoctor}</span>
            </div>
            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#64747d]">
                Next Follow-up
              </span>
              {rx.followUpPlan.followUpId ? (
                <Link
                  href={`/admin/follow-ups/${rx.followUpPlan.followUpId}`}
                  className="font-semibold text-[#0f766e] hover:underline"
                >
                  {rx.followUpPlan.date ? formatDate(rx.followUpPlan.date) : "View"}
                </Link>
              ) : rx.followUpPlan.date ? (
                formatDate(rx.followUpPlan.date)
              ) : (
                "—"
              )}
            </div>
          </div>
          {rx.cancelReason && (
            <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-[12px] text-red-700">
              <strong>Cancelled reason:</strong> {rx.cancelReason}
            </div>
          )}
        </div>

        {/* Recorded Allergies Snapshot */}
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64747d]">
            Patient Allergies
          </p>
          <p
            className={`mt-1 text-[13.5px] font-semibold ${
              patient?.allergies?.trim() ? "text-red-700" : "text-[#475861]"
            }`}
          >
            {patient?.allergies?.trim() || "Allergy information not recorded."}
          </p>
          {patient && (
            <p className="mt-2 text-[12px] text-[#64747d]">
              {patient.age} yrs / {patient.gender} · {patient.phone}
            </p>
          )}
        </div>
      </div>

      {/* Prescribed Items Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        <div className="border-b border-[#e5e9ec] px-4 py-3">
          <h2 className="text-[14px] font-bold text-[#111e24]">
            Medicines ({rx.items.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="bg-[#f8fafb] text-[11px] font-bold uppercase tracking-wider text-[#64747d]">
              <tr>
                <th className="px-4 py-2.5">#</th>
                <th className="px-4 py-2.5">Medicine / Formulation</th>
                <th className="px-4 py-2.5">Strength / Potency</th>
                <th className="px-4 py-2.5">Instructions</th>
                <th className="px-4 py-2.5 text-right">Duration</th>
              </tr>
            </thead>
            <tbody>
              {rx.items.map((item, idx) => (
                <tr key={item.id} className="border-t border-[#eef2f4]">
                  <td className="px-4 py-3 text-[#64747d]">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#111e24]">{item.medicineName}</p>
                    <p className="text-[11.5px] text-[#64747d]">
                      {item.formulation}
                      {item.route ? ` · ${item.route}` : ""}
                      {item.dosageAmount
                        ? ` · ${item.dosageAmount} ${item.dosageUnit ?? ""}`
                        : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">{item.strengthOrPotency || "—"}</td>
                  <td className="px-4 py-3 text-[#33464f]">
                    {formatItemInstructionsSummary(item)}
                    {item.remarks && (
                      <p className="mt-0.5 text-[11px] text-[#64747d]">{item.remarks}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {formatItemDuration(item)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Advice + Private Internal Notes (Doctor Workspace Only) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <h2 className="mb-2 text-[14px] font-bold text-[#111e24]">
            Patient-Visible Advice
          </h2>
          <div className="space-y-1.5 text-[13px] text-[#33464f]">
            {rx.advice.general && (
              <p>
                <strong>General:</strong> {rx.advice.general}
              </p>
            )}
            {rx.advice.dietary && (
              <p>
                <strong>Dietary:</strong> {rx.advice.dietary}
              </p>
            )}
            {rx.advice.lifestyle && (
              <p>
                <strong>Lifestyle:</strong> {rx.advice.lifestyle}
              </p>
            )}
            {rx.advice.precautions && (
              <p>
                <strong>Precautions:</strong> {rx.advice.precautions}
              </p>
            )}
            {!rx.advice.general &&
              !rx.advice.dietary &&
              !rx.advice.lifestyle &&
              !rx.advice.precautions && (
                <p className="text-[#8a979e]">No advice recorded.</p>
              )}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#f1d5a7] bg-[#fffaf0] p-4">
          <h2 className="mb-2 flex items-center gap-1.5 text-[14px] font-bold text-[#7c4f0a]">
            <Lock className="h-3.5 w-3.5" />
            Internal Doctor Notes (Doctor-Only)
          </h2>
          <p className="whitespace-pre-line text-[13px] text-[#5e3d0a]">
            {rx.internalNotes?.trim() || "No private internal notes recorded."}
          </p>
          <p className="mt-2 text-[11px] text-[#9b6c22]">
            Excluded from patient preview, printouts, CSV exports, and global search.
          </p>
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[14px] font-bold text-[#111e24]">
            <GitCompare className="h-4 w-4 text-[#0f766e]" />
            Compare with Another Prescription
          </h2>
          <Select
            value={compareId}
            onChange={(e) => setCompareId(e.target.value)}
            className="w-64"
          >
            <option value="">Select previous Rx to compare...</option>
            {otherPatientRx.map((r) => (
              <option key={r.id} value={r.id}>
                {r.prescriptionNumber} ({formatDate(r.date)})
              </option>
            ))}
          </Select>
        </div>

        {compareTarget && (
          <div className="mt-3 overflow-x-auto rounded-[10px] border border-[#dce3e7]">
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-[#f8fafb] text-[10.5px] font-bold uppercase tracking-wider text-[#64747d]">
                <tr>
                  <th className="px-3 py-2">Medicine</th>
                  <th className="px-3 py-2">Change</th>
                  <th className="px-3 py-2">Previous ({compareTarget.prescriptionNumber})</th>
                  <th className="px-3 py-2">Current ({rx.prescriptionNumber})</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.medicineName} className="border-t border-[#eef2f4]">
                    <td className="px-3 py-2 font-semibold">{row.medicineName}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                          row.status === "Added"
                            ? "bg-emerald-50 text-emerald-700"
                            : row.status === "Removed"
                              ? "bg-red-50 text-red-700"
                              : row.status === "Changed"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-[#f0f4f5] text-[#586a73]"
                        }`}
                      >
                        {row.status}
                        {row.changedFields.length > 0
                          ? ` (${row.changedFields.join(", ")})`
                          : ""}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[#475861]">
                      {row.previous
                        ? `${row.previous.strengthOrPotency || ""} ${formatItemDuration(row.previous)}`
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-[#111e24]">
                      {row.current
                        ? `${row.current.strengthOrPotency || ""} ${formatItemDuration(row.current)}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Revision History */}
      {revisions.length > 0 && (
        <div className="rounded-[14px] border border-[#e5e9ec] bg-white p-4">
          <h2 className="mb-3 flex items-center gap-2 text-[14px] font-bold text-[#111e24]">
            <History className="h-4 w-4 text-[#0f766e]" />
            Revision History ({revisions.length})
          </h2>
          <div className="space-y-2.5">
            {revisions.map((rev) => (
              <div
                key={rev.id}
                className="rounded-[10px] border border-[#dce3e7] bg-[#f8fafb] p-3 text-[12.5px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#111e24]">
                    {rev.id} · Rev {rev.revisionNumber}
                  </span>
                  <span className="text-[11.5px] text-[#64747d]">
                    {formatDate(rev.createdAt.slice(0, 10))} · {rev.changedBy}
                  </span>
                </div>
                <p className="mt-1 text-[#33464f]">
                  <strong>Reason:</strong> {rev.reason}
                </p>
                <p className="text-[11.5px] text-[#64747d]">
                  Previous snapshot preserved: {rev.previousSnapshot.items.length} medicines ·{" "}
                  {rev.updatedSummary}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Repeat Modal */}
      <Modal
        open={repeatModalOpen}
        onClose={() => setRepeatModalOpen(false)}
        title="Repeat Prescription into New Draft"
        description="Select which entries to copy. This always creates a NEW editable draft — never alters the original."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRepeatModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={repeatSelectedIds.length === 0}
              onClick={handleConfirmRepeat}
            >
              Create New Draft
            </Button>
          </div>
        }
      >
        <div className="space-y-2.5">
          {rx.items.map((item) => {
            const checked = repeatSelectedIds.includes(item.id);
            return (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-3 rounded-[9px] border border-[#dce3e7] px-3 py-2 text-[13px]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setRepeatSelectedIds([...repeatSelectedIds, item.id]);
                    } else {
                      setRepeatSelectedIds(repeatSelectedIds.filter((x) => x !== item.id));
                    }
                  }}
                  className="h-4 w-4 rounded text-[#0f766e]"
                />
                <span>
                  <strong>{item.medicineName}</strong>
                  {item.strengthOrPotency ? ` (${item.strengthOrPotency})` : ""}
                </span>
              </label>
            );
          })}
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-[12.5px] text-[#475861]">
            <input
              type="checkbox"
              checked={repeatIncludeAdvice}
              onChange={(e) => setRepeatIncludeAdvice(e.target.checked)}
              className="h-4 w-4 rounded text-[#0f766e]"
            />
            Also copy patient-visible advice
          </label>
        </div>
      </Modal>

      {/* Revision Modal */}
      <Modal
        open={revisionModalOpen}
        onClose={() => setRevisionModalOpen(false)}
        title="Record Prescription Revision"
        description="Preserves the current snapshot in the revision history before updating."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRevisionModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRevise}>Save Revision</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField label="Reason for Revision" required>
            <Textarea
              rows={2}
              value={revisionReason}
              onChange={(e) => setRevisionReason(e.target.value)}
              placeholder="e.g. Updated patient-visible instruction wording"
            />
          </FormField>
          <FormField label="Updated General Advice (Optional)">
            <Textarea
              rows={2}
              value={revisionAdviceNote}
              onChange={(e) => setRevisionAdviceNote(e.target.value)}
            />
          </FormField>
        </div>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Prescription"
        description="Cancelled prescriptions remain preserved for audit traceability."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelModalOpen(false)}>
              Back
            </Button>
            <Button variant="danger" onClick={handleCancel}>
              Confirm Cancel
            </Button>
          </div>
        }
      >
        <FormField label="Cancellation Reason" required>
          <Textarea
            rows={2}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancellation"
          />
        </FormField>
      </Modal>

      <ConfirmDialog
        open={archiveConfirmOpen}
        onCancel={() => setArchiveConfirmOpen(false)}
        title="Archive Prescription?"
        description="Archived prescriptions stay preserved and can be restored anytime."
        confirmLabel="Archive"
        onConfirm={() => {
          actions.archiveDigitalRx(rx.id, true);
          setArchiveConfirmOpen(false);
          notify("Prescription archived.");
        }}
      />

      <ScheduleFollowUpDrawer
        open={followUpDrawerOpen}
        onClose={() => setFollowUpDrawerOpen(false)}
        initialPatientId={rx.patientId}
        initialCaseId={rx.caseId}
        initialVisitId={rx.visitId}
        initialPrescriptionId={rx.id}
      />
    </div>
  );
}
