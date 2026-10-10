import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AUTO,
  azOrdinal,
  baseTitle,
  defaultLanguage,
  fallbackRead,
  gradeLabel,
  layered,
  mentionedTest,
  progressStage,
  recentTopics,
  resizeMix,
  rotatingIndex,
} from "./oneBox";

test("a mix keeps its proportions at another size and adds up exactly", () => {
  assert.deepEqual(resizeMix({ mcq: 12, open: 3 }, 20), { mcq: 16, open: 4 });
  assert.deepEqual(resizeMix({ mcq: 12, open: 3 }, 15), { mcq: 12, open: 3 });
  assert.deepEqual(resizeMix({ mcq: 1, open: 1, matching: 1 }, 4), { mcq: 2, open: 1, matching: 1 });
  const r = resizeMix({ mcq: 4, true_false: 2, fill_blank: 2, matching: 1, ordering: 1, open: 2 }, 7);
  assert.equal(Object.values(r).reduce((a, n) => a + (n ?? 0), 0), 7);
  assert.deepEqual(resizeMix({ mcq: 3 }, 0), {});
});

test("grades read naturally in each language", () => {
  assert.equal(azOrdinal(1), "1-ci");
  assert.equal(azOrdinal(3), "3-cü");
  assert.equal(azOrdinal(6), "6-cı");
  assert.equal(azOrdinal(9), "9-cu");
  assert.equal(azOrdinal(10), "10-cu");
  assert.equal(azOrdinal(11), "11-ci");
  assert.equal(gradeLabel("az", "9", "Universitet"), "9-cu sinif");
  assert.equal(gradeLabel("ru", "7", "Университет"), "7 класс");
  assert.equal(gradeLabel("en", "5", "University"), "Grade 5");
  assert.equal(gradeLabel("az", "university", "Universitet"), "Universitet");
});

test("without the interpreter the sentence is the brief", () => {
  assert.deepEqual(fallbackRead("Kəsrlər, 10 sual, asan olsun"), { topic: "Kəsrlər", instructions: "Kəsrlər, 10 sual, asan olsun" });
  assert.deepEqual(fallbackRead("  Fotosintez  "), { topic: "Fotosintez", instructions: "" });
  const long = fallbackRead("Bitkilərin quruluşu və onların həyat fəaliyyəti haqqında geniş məlumat verən mövzular üzrə test");
  assert.ok(long.topic.length <= 61 && long.topic.endsWith("…"));
  assert.deepEqual(fallbackRead(""), { topic: "", instructions: "" });
});

test("the language follows material, a language subject, then the sentence", () => {
  const base = { subjectKey: null, hasMaterial: false, sentenceLanguage: null, uiLang: "az" as const };
  assert.equal(defaultLanguage({ ...base, hasMaterial: true, sentenceLanguage: "Azerbaijani" }), AUTO);
  assert.equal(defaultLanguage({ ...base, subjectKey: "subj_english", sentenceLanguage: "Azerbaijani" }), "English");
  assert.equal(defaultLanguage({ ...base, sentenceLanguage: "Russian" }), "Russian");
  assert.equal(defaultLanguage(base), "Azerbaijani");
  assert.equal(defaultLanguage({ ...base, uiLang: "en" }), "English");
});

test("recent topics come once each, without (yeni)", () => {
  const tests = [
    { title: "Kəsrlər — 6-cı sinif (yeni)" },
    { title: "Kəsrlər — 6-cı sinif" },
    { title: "Kvadratik funksiya" },
    { title: "Fotosintez" },
    { title: "Newton qanunları" },
  ];
  assert.deepEqual(recentTopics(tests), ["Kəsrlər — 6-cı sinif", "Kvadratik funksiya", "Fotosintez"]);
  assert.equal(baseTitle("Kəsrlər (yeni) (yeni)"), "Kəsrlər");
});

test("a test is pointed at by its title or by '… kimi'", () => {
  const tests = [{ title: "Kəsrlər (yeni)" }, { title: "Kəsrlər" }, { title: "Fotosintez — 6-cı sinif" }];
  assert.equal(mentionedTest("Kesrler testim kimi, amma 7-ci sinif", tests)?.title, "Kəsrlər");
  assert.equal(mentionedTest("fotosintez — 6-cı sinif, amma çətin", tests)?.title, "Fotosintez — 6-cı sinif");
  assert.equal(mentionedTest("tamam başqa mövzu", tests), null);
});

test("progress moves on with time but never past the last step", () => {
  assert.equal(progressStage(0, 12), 0);
  assert.equal(progressStage(7000, 12), 1);
  assert.equal(progressStage(50000, 12), 2);
  assert.equal(progressStage(50000, 30), 1);
  assert.equal(progressStage(10 * 60000, 12), 2);
  assert.equal(rotatingIndex(0, 4), 0);
  assert.equal(rotatingIndex(3600, 4), 1);
  assert.equal(rotatingIndex(4 * 3500, 4), 0);
});

test("layers: hand-set beats the sentence, the sentence beats the model test, empty says nothing", () => {
  const defaults = { grade: "", total: 12 as number | "", counts: null as Record<string, number> | null, topic: "" };
  assert.deepEqual(
    layered(defaults, { grade: "6", total: 10 }, { grade: "7", topic: "", counts: null }, {}),
    { grade: "7", total: 10, counts: null, topic: "" },
  );
  // A hand-set "automatic" holds against the sentence's mix.
  assert.deepEqual(
    layered(defaults, {}, { total: 15, counts: { mcq: 12, open: 3 } }, { counts: null, grade: "9" }),
    { grade: "9", total: 15, counts: null, topic: "" },
  );
});
