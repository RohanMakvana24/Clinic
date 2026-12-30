import test from "node:test";
import assert from "node:assert/strict";
import { dailyAccess, dailyPages } from "../lib/simple-clinic.ts";

test("simple clinic keeps advanced pages out of both daily workspaces", () => {
  for (const role of ["Doctor", "Receptionist"]) {
    for (const page of [
      "pharmacy",
      "purchases",
      "inventory",
      "analytics",
      "staff",
      "print-center",
      "activity-logs",
      "website",
      "cases/new",
      "refunds",
    ]) {
      assert.equal(dailyAccess(role, page), false);
    }
    assert(dailyAccess(role, "prescriptions/RX-1/print"));
  }
  assert.equal(dailyPages.length, 10);
  assert(dailyPages.every((page) => dailyAccess("Doctor", page)));
});

test("nurse has front desk, collections and follow-ups without clinical editing", () => {
  assert.deepEqual(
    dailyPages.filter((page) => dailyAccess("Receptionist", page)),
    ["dashboard", "appointments", "patients", "queue", "follow-ups", "billing"],
  );
  for (const page of [
    "prescriptions/RX-1/edit",
    "billing/services",
    "profile",
    "settings/availability",
  ]) {
    assert.equal(dailyAccess("Receptionist", page), false);
  }
});
