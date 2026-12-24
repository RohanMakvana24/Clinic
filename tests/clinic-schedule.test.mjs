import { test } from "node:test";
import assert from "node:assert/strict";
import {
  schedule,
  availability,
  rajkotTime,
  daySchedule,
  angles,
  arc,
  timeLabel,
} from "../lib/clinic-schedule.ts";
const verified = { ...schedule, scheduleVerified: true };
const at = (time, day = "2026-12-26") =>
  rajkotTime(Date.parse(day + "T" + time + ":00+05:30"));
test("Rajkot calendar, noon, midnight and fractional hands", () => {
  const midnight = rajkotTime(Date.parse("2026-12-26T18:30:00Z"));
  assert.equal(midnight.day, 6);
  assert.equal(timeLabel(midnight.minute), "12:00 AM");
  assert.equal(timeLabel(at("12:00").minute), "12:00 PM");
  assert.deepEqual(angles(720, 0), { hour: 0, minute: 0, second: 0 });
  const a = angles(180, 30500);
  assert.ok(a.second > Math.PI && a.hour > Math.PI / 2 && a.minute > 0);
  assert.equal(arc(schedule.weekly[0][0]).start, 1.5 * Math.PI);
  assert.equal(arc(schedule.weekly[0][0]).length, 0.75 * Math.PI);
});
test("no live claims before verification", () => {
  for (const t of ["02:00", "11:00", "15:00", "19:15"])
    assert.equal(availability(at(t)).title, "Indicative Clinic Timings");
});
test("session boundaries are inclusive at start and exclusive at end", () => {
  for (const [time, title] of Object.entries({
    "08:59": "Clinic Closed",
    "09:00": "Clinic Open",
    "13:29": "Clinic Open",
    "13:30": "Between Consultations",
    "16:59": "Between Consultations",
    "17:00": "Clinic Open",
    "21:29": "Clinic Open",
    "21:30": "Clinic Closed",
  })) {
    assert.equal(availability(at(time), verified).title, title, time);
  }
  assert.match(availability(at("13:30"), verified).message, /5:00 PM/);
  assert.match(
    availability(at("21:30"), verified).message,
    /tomorrow at 9:00 AM/,
  );
});
test("Sunday, closures, special hours and year rollover", () => {
  const sun = at("13:30", "2026-12-27");
  assert.equal(daySchedule(sun, 0).sessions.length, 1);
  assert.equal(availability(sun, verified).title, "Clinic Closed");
  assert.match(availability(sun, verified).message, /tomorrow/);
  const changed = {
    ...verified,
    exceptions: {
      "2026-12-28": [],
      "2026-12-29": [{ name: "Morning", start: 600, end: 690 }],
    },
  };
  assert.match(availability(sun, changed).message, /Tuesday.*10:00 AM/);
  assert.equal(
    availability(at("10:45", "2026-12-29"), changed).active.name,
    "Morning",
  );
  assert.equal(daySchedule(at("23:59", "2026-12-31"), 1).date, "2027-01-01");
});
