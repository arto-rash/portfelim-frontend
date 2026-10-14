import { test } from "node:test";
import assert from "node:assert/strict";
import { azOrdinal, passageRangeText, passageRunOf, passageRuns } from "./passages";

test("az ordinals follow the last spoken word", () => {
  const got = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 20, 30, 40, 50, 60, 70, 80, 90, 100, 1000].map(azOrdinal);
  assert.deepEqual(got, ["1-ci", "2-ci", "3-cü", "4-cü", "5-ci", "6-cı", "7-ci", "8-ci", "9-cu", "10-cu", "13-cü", "20-ci", "30-cu", "40-cı", "50-ci", "60-cı", "70-ci", "80-ci", "90-cı", "100-cü", "1000-ci"]);
});

test("runs group consecutive questions with the same text, spaces aside", () => {
  const qs = [{ passage: "" }, { passage: "A" }, { passage: " A\n" }, { passage: "A" }, { passage: null }, { passage: "A" }, { passage: "B" }];
  assert.deepEqual([...passageRuns(qs)], [[1, 3], [5, 5], [6, 6]]);
  assert.deepEqual(passageRunOf(qs, 2), { from: 2, to: 4 });
  assert.equal(passageRunOf(qs, 0), null);
});

test("range text", () => {
  assert.equal(passageRangeText("{n_ord} sual bu mətnə aiddir.", "{from}–{to_ord} suallar bu mətnə aiddir.", 10, 13), "10–13-cü suallar bu mətnə aiddir.");
  assert.equal(passageRangeText("{n_ord} sual bu mətnə aiddir.", "{from}–{to_ord} suallar bu mətnə aiddir.", 9, 9), "9-cu sual bu mətnə aiddir.");
});
