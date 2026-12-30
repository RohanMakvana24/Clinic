import test from "node:test";
import assert from "node:assert/strict";
import {
  caseTerms,
  dailyAccess,
  dailyPages,
  mobileMatches,
} from "../lib/simple-clinic.ts";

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
  assert.equal(dailyPages.length, 11);
  assert(dailyAccess("Doctor", "medicines"));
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

test("reception can find masked patient records without matching unrelated mobiles", () => {
  assert(mobileMatches("+91 98•••• 1234", "9876541234"));
  assert(mobileMatches("+91 98•••• 1234", "+91 9876541234"));
  assert(!mobileMatches("+91 98•••• 1234", "9776541234"));
  assert(!mobileMatches("9876541234", "9855551234"));
  assert(!mobileMatches("+91 98•••• 1234", "CASE-1234"));
});

test("half fee includes the last valid day and expires without resetting on return visits", () => {
  assert.equal(caseTerms("2026-12-30", "2027-01-05", 7, 50000).fee, 25000);
  assert.equal(caseTerms("2026-12-30", "2027-01-06", 7, 50000).fee, 50000);
  assert.equal(caseTerms("2026-12-30", "2027-01-06", 8, 50000).fee, 25000);
  assert.equal(caseTerms(undefined, "2027-01-06", 8, 50000).fee, 50000);
});
