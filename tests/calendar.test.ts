import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parts,
  toAD,
  monthLength,
  occurrence,
  remindersFor,
  validateEvent,
  type PatroEvent,
} from "../src/lib/calendar";
import { importEvents } from "../src/lib/storage";
import { calendarText } from "../src/lib/ics";
const event: PatroEvent = {
  id: "test",
  name: "Birthday",
  kind: "Birthday",
  calendar: "BS",
  month: 8,
  day: 10,
  annual: true,
  timezone: "Asia/Kathmandu",
  time: "09:00",
  reminders: [
    { amount: 1, unit: "months" },
    { amount: 1, unit: "weeks" },
    { amount: 0, unit: "days" },
  ],
  notes: "",
  updatedAt: "2026-11-26T00:00:00Z",
};
test("reference date maps to 10 Mangsir 2083", () => {
  assert.deepEqual(parts("2026-11-26", "BS"), {
    year: 2083,
    month: 8,
    day: 10,
  });
  assert.equal(toAD({ year: 2083, month: 8, day: 10 }, "BS"), "2026-11-26");
});
test("BS dates round-trip across supported years and month boundaries", () => {
  for (let year = 2000; year <= 2090; year++)
    for (let month = 1; month <= 12; month++) {
      const day = monthLength(year, month, "BS");
      const p = { year, month, day };
      assert.deepEqual(parts(toAD(p, "BS"), "BS"), p);
    }
});
test("annual recurrence preserves BS rather than repeating converted AD date", () => {
  const next = occurrence(event, "2026-11-27");
  assert.ok(next);
  assert.deepEqual(parts(next, "BS"), { year: 2084, month: 8, day: 10 });
});
test("AD leap birthday clamps to February 28 in non-leap year", () => {
  assert.equal(
    occurrence({ ...event, calendar: "AD", month: 2, day: 29 }, "2025-01-01"),
    "2025-02-28",
  );
});
test("one-time events do not recur", () => {
  assert.equal(
    occurrence({ ...event, annual: false, year: 2083 }, "2026-11-27"),
    null,
  );
});
test("month reminders follow the celebration calendar", () => {
  const reminders = remindersFor(event, "2026-11-26");
  assert.deepEqual(parts(reminders[0].day, "BS"), {
    year: 2083,
    month: 7,
    day: 10,
  });
  assert.equal(reminders[1].day, "2026-11-19");
  assert.equal(reminders[2].instant, "2026-11-26T03:15:00Z");
});
test("DST reminder uses first valid time for spring-forward gap", () => {
  const reminders = remindersFor(
    {
      ...event,
      calendar: "AD",
      timezone: "America/New_York",
      time: "02:30",
      reminders: [{ amount: 0, unit: "days" }],
    },
    "2026-03-08",
  );
  assert.equal(reminders[0].instant, "2026-03-08T07:30:00Z");
});
test("malformed imports and unsafe photos are rejected", () => {
  assert.throws(() => validateEvent({ ...event, timezone: "invalid" }));
  assert.throws(() =>
    validateEvent({ ...event, photo: "https://tracking.example/photo.jpg" }),
  );
  assert.throws(() => validateEvent({ ...event, day: 99 }));
  assert.throws(() => importEvents('{"version":2,"events":[]}', []));
});
test("backup imports preserve existing event IDs", () => {
  const merged = importEvents(
    JSON.stringify({ version: 1, events: [{ ...event, name: "Changed" }] }),
    [event],
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, "Birthday");
});
test("calendar exports explicit future occurrences and alarm instants", () => {
  const text = calendarText([event]);
  assert.equal((text.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.ok(text.includes("BEGIN:VALARM"));
  assert.ok(!text.includes("RRULE"));
});
