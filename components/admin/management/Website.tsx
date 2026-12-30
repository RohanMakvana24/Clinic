import { useState } from "react";
import Link from "next/link";
import { Eye, Save } from "lucide-react";
import { clinic } from "@/lib/clinic-data";
import {
  FAQS,
  PATIENT_REVIEWS_ROW_1,
  PATIENT_REVIEWS_ROW_2,
} from "@/lib/site-copy";
import { SERVICES } from "@/lib/services-data";
import { draftKey, parseDraft, saveDraft, type Draft } from "@/lib/site-draft";
import { timeLabel } from "@/lib/clinic-schedule";
import { useSchedule } from "@/components/SitePreview";
import { Dialog } from "../pharmacy/Controls";
type Field = [string, string, string];
const groups: Record<string, Field[]> = {
  "Clinic details": [
    ["doctor", "Doctor", clinic.doctor],
    ["degree", "Qualification", clinic.degree],
    ["address", "Address", clinic.address],
    ["announcement", "Announcement", ""],
  ],
  Services: SERVICES.flatMap<Field>((s) => [
    ["service." + s.id + ".title", s.number + " · Title", s.title],
    ["service." + s.id + ".description", "Description", s.description],
  ]),
  FAQs: FAQS.flatMap<Field>((f) => [
    ["faq." + f.id + ".q", f.label + " · Question", f.q],
    ["faq." + f.id + ".a", "Answer", f.a],
  ]),
  Reviews: [...PATIENT_REVIEWS_ROW_1, ...PATIENT_REVIEWS_ROW_2].flatMap<Field>(
    (r, i) => [
      [
        "review." + i + ".authorName",
        "Review " + (i + 1) + " · Display name",
        r.authorName,
      ],
      ["review." + i + ".quote", "Quote", r.quote],
    ],
  ),
};
function read() {
  let raw = null;
  try {
    raw = localStorage.getItem(draftKey);
    return { raw, data: parseDraft(raw), error: "" };
  } catch {
    return {
      raw,
      data: {} as Draft,
      error:
        "Cannot read this draft. Revert to original content or check browser storage.",
    };
  }
}
export function Website() {
  const [saved, store] = useState(read),
    [changes, set] = useState(saved.data),
    [message, say] = useState(""),
    [error, fail] = useState(saved.error),
    [confirm, ask] = useState(false);
  const config = useSchedule();
  const dirty = JSON.stringify(changes) !== JSON.stringify(saved.data);
  function save(revert: boolean) {
    try {
      const data = revert
        ? {}
        : Object.fromEntries(
            Object.entries(changes).filter(([, v]) => v.trim()),
          );
      const raw = saveDraft(localStorage, saved.raw, revert ? null : data);
      store({ raw, data, error: "" });
      set(data);
      fail("");
      say(
        revert
          ? "Original content restored."
          : "Draft saved. Open the preview to review your changes.",
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Unable to save draft.");
    } finally {
      ask(false);
    }
  }
  return (
    <>
      <section>
        <header>
          <h2>Local draft</h2>
          <a href="/?preview=clinic" target="_blank" rel="noopener noreferrer">
            <Eye size={16} />
            Preview saved draft
          </a>
        </header>
        <p>
          Only preview tabs in this browser show saved edits. Clear a field to
          restore its original text. Use fictional content only.
        </p>
        {Object.entries(groups).map(([name, fields], i) => (
          <details
            key={name}
            open={i === 0}
            className="border-t border-emerald-100 py-4"
          >
            <summary className="cursor-pointer font-semibold">{name}</summary>
            <div className="ph-fields">
              {fields.map(([key, label, original]) => {
                const long = original.length > 70 || key === "announcement";
                const props = {
                  placeholder: original || "Optional message for visitors",
                  value: changes[key] ?? original,
                  maxLength: long ? 1000 : 140,
                  onChange: (
                    e: React.ChangeEvent<
                      HTMLInputElement | HTMLTextAreaElement
                    >,
                  ) => {
                    const next = { ...changes, [key]: e.target.value };
                    if (e.target.value === original) delete next[key];
                    set(next);
                    say("");
                  },
                };
                return (
                  <label key={key} className={long ? "col-span-full" : ""}>
                    {label}
                    {long ? (
                      <textarea rows={3} {...props} />
                    ) : (
                      <input {...props} />
                    )}
                  </label>
                );
              })}
            </div>
          </details>
        ))}
      </section>
      <section>
        <header>
          <h2>Booking hours · IST</h2>
          <Link href="/admin/settings/availability">Edit shared schedule</Link>
        </header>
        {config.weekly.map((day) => (
          <p key={day.dayIndex}>
            {day.dayName} ·{" "}
            {day.enabled && day.sessions.length
              ? day.sessions
                  .map((s) => timeLabel(s.start) + " – " + timeLabel(s.end))
                  .join(", ")
              : "Closed"}
          </p>
        ))}
      </section>
      <section className="sticky bottom-2 z-10 shadow-md">
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <header>
          <small>
            {dirty
              ? "Unsaved changes"
              : Object.keys(saved.data).length + " saved edits"}
          </small>
          <div className="ph-actions">
            <button onClick={() => ask(true)}>Revert all</button>
            <button
              disabled={!dirty}
              onClick={() => {
                set(saved.data);
                fail(saved.error);
                say("");
              }}
            >
              Discard edits
            </button>
            <button
              className="primary"
              disabled={!dirty || !!saved.error}
              onClick={() => save(false)}
            >
              <Save size={15} />
              Save draft
            </button>
          </div>
        </header>
      </section>
      {confirm && (
        <Dialog
          title="Restore original website content?"
          close={() => ask(false)}
        >
          <p>
            This removes saved and unsaved text edits. The shared schedule stays
            unchanged.
          </p>
          <footer>
            <button onClick={() => ask(false)}>Cancel</button>
            <button onClick={() => save(true)}>Restore originals</button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
