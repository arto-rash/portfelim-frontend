import { test } from "node:test";
import assert from "node:assert/strict";
import { addDaysToDay, bakuDay, bakuToday, dayToDate, fmtBakuDate, fmtBakuDateTime, monthStartOfDay } from "./date";

// 21:30 UTC on the 11th is 01:30 on the 12th in Baku (UTC+4).
const LATE_UTC = "2026-10-11T21:30:00+00:00";

test("an instant's Baku day, not the UTC day", () => {
  assert.equal(bakuDay(LATE_UTC), "2026-10-12");
  assert.equal(bakuDay("2026-10-11T19:59:59Z"), "2026-10-11");
  assert.equal(bakuDay("2026-10-11T20:00:00Z"), "2026-10-12");
  assert.equal(bakuToday(new Date("2026-12-31T21:00:00Z")), "2027-01-01");
});

test("Baku formatting ignores the device zone", () => {
  assert.match(fmtBakuDate(LATE_UTC, "ru"), /12\.10\.2026/);
  assert.match(fmtBakuDateTime(LATE_UTC, "ru"), /01:30/);
  assert.match(fmtBakuDateTime(LATE_UTC, "en-GB"), /12\/10\/2026, 01:30/);
});

test("a Y-m-d day is a local date, never shifted by UTC parsing", () => {
  const d = dayToDate("2026-10-12");
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()], [2026, 9, 12, 0]);
});

test("calendar arithmetic on Y-m-d days", () => {
  assert.equal(addDaysToDay("2026-10-12", -6), "2026-10-06");
  assert.equal(addDaysToDay("2026-03-01", -1), "2026-02-28");
  assert.equal(addDaysToDay("2026-12-31", 1), "2027-01-01");
  assert.equal(monthStartOfDay("2026-10-12"), "2026-10-01");
  assert.equal(monthStartOfDay("2026-01-15", -1), "2025-12-01");
  assert.equal(addDaysToDay(monthStartOfDay("2026-03-15"), -1), "2026-02-28");
});
