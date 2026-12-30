import test from "node:test";
import assert from "node:assert/strict";
import { allowed } from "../lib/admin-roles.ts";
import { parseDraft, saveDraft, draftKey } from "../lib/site-draft.ts";

test("role workspaces restrict direct routes and print centers", () => {
  for (const role of ["Receptionist", "Pharmacist"]) {
    for (const path of [
      "print-center",
      "billing/new",
      "settings",
      "patients",
      "appointments/new",
      "staff",
      "print-templates",
      "pharmacyx",
    ])
      assert.equal(allowed(role, "/admin/" + path), false);
  }
  assert(allowed("Receptionist", "/admin/appointments/"));
  assert(allowed("Receptionist", "/admin/queue"));
  assert(!allowed("Receptionist", "/admin/pharmacy"));
  assert(allowed("Pharmacist", "/admin/pharmacy/dispensing"));
  assert(allowed("Doctor", "/admin/print-center"));
});
test("draft saves text only and rejects stale writes and invalid formats", () => {
  const records = new Map([["unrelated", "safe"]]);
  const storage = {
    getItem: (k) => records.get(k) ?? null,
    setItem: (k, v) => records.set(k, v),
    removeItem: (k) => records.delete(k),
  };
  const edits = {
    doctor: "Sample",
    "service.acute-care.title": "Demo",
    "faq.visit.q": "Demo?",
    "review.0.quote": "Example",
  };
  const raw = saveDraft(storage, null, edits);
  assert.deepEqual(parseDraft(raw), edits);
  assert.throws(() => saveDraft(storage, null, null), /another tab/);
  for (const input of [
    "bad",
    "[]",
    '{"doctor":12}',
    '{"html":"x"}',
    '{"__proto__":"x"}',
  ])
    assert.throws(() => parseDraft(input));
  saveDraft(storage, raw, null);
  assert.equal(records.has(draftKey), false);
  assert.equal(records.get("unrelated"), "safe");
});
