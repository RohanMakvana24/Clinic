"use client";

import {
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  FormField,
  Input,
  Select,
  SideDrawer,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import { addDaysISO, formatDate, formatRelativeTime, toISODate } from "@/lib/admin-format";
import type {
  CasePaper,
  DoctorNote,
  DoctorNoteCategory,
  FollowUp,
  Patient,
} from "@/lib/admin-types";

/* ───────────────────── FOLLOW-UPS TAB ───────────────────── */

export function FollowUpsTab({
  patient,
  followUps,
  casePapers,
  isArchived,
  onCreateFollowUp,
  onUpdateFollowUp,
}: {
  patient: Patient;
  followUps: FollowUp[];
  casePapers: CasePaper[];
  isArchived: boolean;
  onCreateFollowUp: (input: Omit<FollowUp, "id">) => void;
  onUpdateFollowUp: (id: string, patch: Partial<Omit<FollowUp, "id">>) => void;
}) {
  const [filter, setFilter] = useState<"all" | "scheduled" | "completed" | "missed">("all");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUp | null>(null);
  const [cancelTarget, setCancelTarget] = useState<FollowUp | null>(null);

  const todayISO = toISODate(new Date());

  const filtered = useMemo(() => {
    const base = [...followUps].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return base.filter((f) => {
      if (filter === "scheduled") {
        return f.status === "Upcoming" || f.status === "Due Today";
      }
      if (filter === "completed") return f.status === "Completed";
      if (filter === "missed") {
        return f.status === "Overdue" || f.status === "Cancelled";
      }
      return true;
    });
  }, [followUps, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "scheduled", label: "Scheduled" },
            { id: "completed", label: "Completed" },
            { id: "missed", label: "Missed / Cancelled" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id as typeof filter)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                filter === opt.id
                  ? "bg-[#edf6f2] text-[#046c4b]"
                  : "text-[#5c696d] hover:bg-[#f4f7f6]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          icon={Plus}
          disabled={isArchived}
          onClick={() => setScheduleOpen(true)}
        >
          Schedule Follow-up
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No follow-ups in this view"
          description={`Schedule a clinical review date for ${patient.name} to stay on top of treatment progress.`}
          action={
            !isArchived ? (
              <Button size="sm" icon={Plus} onClick={() => setScheduleOpen(true)}>
                Schedule Follow-up
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((fu) => {
            const open =
              fu.status === "Due Today" ||
              fu.status === "Upcoming" ||
              fu.status === "Overdue";
            return (
              <div
                key={fu.id}
                className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#e5e9ec] bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[12px] font-semibold text-[#046c4b]">
                      {fu.id}
                    </span>
                    <StatusBadge status={fu.status} />
                    <span className="text-[12px] font-medium text-[#475458] tabular-nums">
                      Due {formatDate(fu.dueDate)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[14px] font-semibold text-[#162123]">
                    {fu.purpose}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#5c696d]">
                    Case <span className="font-mono">{fu.caseId}</span>
                    {fu.notes ? ` · ${fu.notes}` : ""}
                  </p>
                </div>

                {open && !isArchived && (
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      icon={CheckCircle2}
                      onClick={() =>
                        onUpdateFollowUp(fu.id, { status: "Completed" })
                      }
                    >
                      Complete
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRescheduleTarget(fu)}
                    >
                      Reschedule
                    </Button>
                    <button
                      type="button"
                      aria-label={`Cancel follow-up ${fu.id}`}
                      onClick={() => setCancelTarget(fu)}
                      className="grid size-8 cursor-pointer place-items-center rounded-lg text-[#b42318] hover:bg-[#fef2f2]"
                    >
                      <XCircle className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {scheduleOpen && (
        <FollowUpFormDrawer
          title="Schedule Follow-up"
          patient={patient}
          casePapers={casePapers}
          initialDate={addDaysISO(new Date(), 14)}
          onClose={() => setScheduleOpen(false)}
          onSave={({ dueDate, purpose, caseId, notes }) => {
            const status =
              dueDate < todayISO
                ? "Overdue"
                : dueDate === todayISO
                  ? "Due Today"
                  : "Upcoming";
            onCreateFollowUp({
              patientId: patient.id,
              patientName: patient.name,
              caseId: caseId || "GENERAL",
              dueDate,
              purpose,
              status,
              notes: notes || undefined,
            });
            setScheduleOpen(false);
          }}
        />
      )}

      {rescheduleTarget && (
        <FollowUpFormDrawer
          title={`Reschedule ${rescheduleTarget.id}`}
          patient={patient}
          casePapers={casePapers}
          initialDate={rescheduleTarget.dueDate}
          initialPurpose={rescheduleTarget.purpose}
          initialCaseId={rescheduleTarget.caseId}
          initialNotes={rescheduleTarget.notes}
          onClose={() => setRescheduleTarget(null)}
          onSave={({ dueDate, purpose, notes }) => {
            const status =
              dueDate < todayISO
                ? "Overdue"
                : dueDate === todayISO
                  ? "Due Today"
                  : "Upcoming";
            onUpdateFollowUp(rescheduleTarget.id, {
              dueDate,
              purpose,
              status,
              notes: notes || undefined,
            });
            setRescheduleTarget(null);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        tone="danger"
        title="Cancel follow-up?"
        description={
          cancelTarget
            ? `Mark follow-up "${cancelTarget.purpose}" due ${formatDate(cancelTarget.dueDate)} as cancelled?`
            : ""
        }
        confirmLabel="Cancel Follow-up"
        cancelLabel="Keep"
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) {
            onUpdateFollowUp(cancelTarget.id, { status: "Cancelled" });
          }
          setCancelTarget(null);
        }}
      />
    </div>
  );
}

function FollowUpFormDrawer({
  title,
  patient,
  casePapers,
  initialDate,
  initialPurpose = "",
  initialCaseId = "",
  initialNotes = "",
  onClose,
  onSave,
}: {
  title: string;
  patient: Patient;
  casePapers: CasePaper[];
  initialDate: string;
  initialPurpose?: string;
  initialCaseId?: string;
  initialNotes?: string;
  onClose: () => void;
  onSave: (val: {
    dueDate: string;
    purpose: string;
    caseId: string;
    notes: string;
  }) => void;
}) {
  const [dueDate, setDueDate] = useState(initialDate);
  const [purpose, setPurpose] = useState(initialPurpose);
  const [caseId, setCaseId] = useState(initialCaseId || casePapers[0]?.id || "");
  const [notes, setNotes] = useState(initialNotes);
  const [error, setError] = useState("");

  const handleSubmit = () => {
    if (!dueDate) {
      setError("Select a follow-up date.");
      return;
    }
    if (purpose.trim().length < 2) {
      setError("Enter a follow-up purpose.");
      return;
    }
    onSave({
      dueDate,
      purpose: purpose.trim(),
      caseId: caseId || "GENERAL",
      notes: notes.trim(),
    });
  };

  return (
    <SideDrawer
      open={true}
      onClose={onClose}
      title={title}
      description={`Patient: ${patient.name} (${patient.id})`}
      widthClass="max-w-[440px]"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" icon={CalendarCheck2} onClick={handleSubmit}>
            Save Follow-up
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2 text-[12.5px] font-medium text-[#b42318]"
          >
            {error}
          </p>
        )}

        <FormField label="Due Date" htmlFor="fu-date" required>
          <DatePicker
            id="fu-date"
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              setError("");
            }}
          />
        </FormField>

        <FormField label="Purpose" htmlFor="fu-purpose" required>
          <Input
            id="fu-purpose"
            placeholder="e.g. Monthly constitutional review"
            value={purpose}
            onChange={(e) => {
              setPurpose(e.target.value);
              setError("");
            }}
          />
        </FormField>

        {casePapers.length > 0 && (
          <FormField label="Linked Case Paper" htmlFor="fu-case">
            <Select
              id="fu-case"
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              options={[
                { value: "", label: "General review" },
                ...casePapers.map((c) => ({
                  value: c.id,
                  label: `${c.id} — ${c.diagnosis}`,
                })),
              ]}
            />
          </FormField>
        )}

        <FormField label="Notes" htmlFor="fu-notes">
          <Textarea
            id="fu-notes"
            rows={3}
            placeholder="Optional instructions or reminders…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>
      </div>
    </SideDrawer>
  );
}

/* ───────────────────── NOTES TAB ───────────────────── */

export function NotesTab({
  patient,
  notes,
  authorName,
  isArchived,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: {
  patient: Patient;
  notes: DoctorNote[];
  authorName: string;
  isArchived: boolean;
  onAddNote: (input: Omit<DoctorNote, "id" | "createdAt">) => void;
  onUpdateNote: (id: string, patch: { content: string; category: DoctorNoteCategory }) => void;
  onDeleteNote: (id: string) => void;
}) {
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<DoctorNoteCategory>("Clinical");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState<DoctorNoteCategory>("Clinical");
  const [deleteTarget, setDeleteTarget] = useState<DoctorNote | null>(null);

  const sorted = useMemo(
    () => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notes],
  );

  const handleCreate = () => {
    if (!content.trim()) return;
    onAddNote({
      patientId: patient.id,
      content: content.trim(),
      category,
      author: authorName,
    });
    setContent("");
  };

  return (
    <div className="space-y-4">
      {/* Add note composer */}
      <section className="rounded-[14px] border border-[#e5e9ec] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14.5px] font-semibold text-[#162123]">
              Internal Doctor Notes
            </h3>
            <p className="text-[12.5px] text-[#647175]">
              Private timestamped notes visible only inside the clinic portal.
            </p>
          </div>
          <div className="w-[150px]">
            <Select
              aria-label="Note category"
              value={category}
              disabled={isArchived}
              onChange={(e) => setCategory(e.target.value as DoctorNoteCategory)}
              options={[
                { value: "Clinical", label: "Clinical" },
                { value: "Follow-up", label: "Follow-up" },
                { value: "Administrative", label: "Administrative" },
                { value: "Personal", label: "Personal" },
              ]}
            />
          </div>
        </div>
        <div className="mt-3 space-y-2.5">
          <Textarea
            rows={3}
            disabled={isArchived}
            placeholder={
              isArchived
                ? "Restore patient record to add new notes."
                : `Write an internal note for ${patient.name}…`
            }
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              icon={Plus}
              disabled={isArchived || !content.trim()}
              onClick={handleCreate}
            >
              Add Note
            </Button>
          </div>
        </div>
      </section>

      {sorted.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title="No internal notes yet"
          description={`Keep private clinical reminders or preferences linked strictly to ${patient.name}.`}
        />
      ) : (
        <div className="space-y-3">
          {sorted.map((note) => {
            const isEditing = editingId === note.id;
            return (
              <article
                key={note.id}
                className="rounded-[14px] border border-[#e5e9ec] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className="rounded-md border border-[#cde3d9] bg-[#edf6f2] px-2 py-0.5 text-[11px] font-semibold text-[#046c4b]">
                      {note.category}
                    </span>
                    <span className="font-medium text-[#162123]">{note.author}</span>
                    <span className="text-[#7a878a]">·</span>
                    <span className="text-[#647175] tabular-nums">
                      {formatRelativeTime(note.createdAt)}
                      {note.updatedAt ? " (edited)" : ""}
                    </span>
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit note ${note.id}`}
                        disabled={isArchived}
                        onClick={() => {
                          setEditingId(note.id);
                          setEditContent(note.content);
                          setEditCategory(note.category);
                        }}
                        className="grid size-7 cursor-pointer place-items-center rounded-md text-[#647175] hover:bg-[#edf6f2] hover:text-[#046c4b] disabled:opacity-40"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete note ${note.id}`}
                        onClick={() => setDeleteTarget(note)}
                        className="grid size-7 cursor-pointer place-items-center rounded-md text-[#647175] hover:bg-[#fef2f2] hover:text-[#b42318]"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2.5">
                    <div className="w-[160px]">
                      <Select
                        value={editCategory}
                        onChange={(e) =>
                          setEditCategory(e.target.value as DoctorNoteCategory)
                        }
                        options={[
                          { value: "Clinical", label: "Clinical" },
                          { value: "Follow-up", label: "Follow-up" },
                          { value: "Administrative", label: "Administrative" },
                          { value: "Personal", label: "Personal" },
                        ]}
                      />
                    </div>
                    <Textarea
                      rows={3}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={!editContent.trim()}
                        onClick={() => {
                          onUpdateNote(note.id, {
                            content: editContent.trim(),
                            category: editCategory,
                          });
                          setEditingId(null);
                        }}
                      >
                        Save Changes
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-[1.55] text-[#2c383b]">
                    {note.content}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Delete doctor note?"
        description="This internal note will be permanently removed from the patient record."
        confirmLabel="Delete Note"
        cancelLabel="Cancel"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteNote(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
