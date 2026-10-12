import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AUTO,
  azOrdinal,
  baseTitle,
  defaultLanguage,
  subjectLanguage,
  fallbackRead,
  figureTick,
  gradeLabel,
  hintTicks,
  layered,
  mentionedTest,
  liveStage,
  progressFraction,
  progressStage,
  secondsLeft,
  recentTopics,
  resizeMix,
  rotatingIndex,
  withStarter,
  type Interpretation,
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

test("Azərbaycan dili is written in Azerbaijani, even from a Russian sentence", () => {
  const base = { subjectKey: null, hasMaterial: false, sentenceLanguage: null, uiLang: "az" as const };
  // "тест по азербайджанскому языку, 5 класс" used to give a Russian test.
  assert.equal(defaultLanguage({ ...base, subjectKey: "subj_azlang", sentenceLanguage: "Russian", uiLang: "ru" }), "Azerbaijani");
  assert.equal(defaultLanguage({ ...base, subjectKey: "subj_azlang", sentenceLanguage: "Russian", sector: "ru" }), "Azerbaijani");
  // Literature is not pinned: Russian and English literature classes exist.
  assert.equal(defaultLanguage({ ...base, subjectKey: "subj_azlit", sentenceLanguage: "Russian" }), "Russian");
  assert.equal(defaultLanguage({ ...base, subjectKey: "subj_azlit", sentenceLanguage: "Russian", sector: "az" }), "Russian");
  assert.equal(defaultLanguage({ ...base, subjectKey: "subj_azlit", sentenceLanguage: "Azerbaijani" }), "Azerbaijani");
  // Material still decides when there is some.
  assert.equal(defaultLanguage({ ...base, subjectKey: "subj_azlang", hasMaterial: true }), AUTO);
});

test("a named sector sets the language of other subjects", () => {
  const base = { subjectKey: "subj_physics" as const, hasMaterial: false, sentenceLanguage: "Azerbaijani", uiLang: "az" as const };
  assert.equal(defaultLanguage({ ...base, sector: "ru" }), "Russian");
  assert.equal(defaultLanguage({ ...base, sentenceLanguage: "Russian", sector: "az" }), "Azerbaijani");
  assert.equal(defaultLanguage({ ...base, sector: "en" }), "English");
  assert.equal(defaultLanguage({ ...base, sector: "" }), "Azerbaijani");
  // A language subject keeps its own language in any sector.
  assert.equal(subjectLanguage("subj_english", "ru"), "English");
  assert.equal(subjectLanguage("subj_russian", "az"), "Russian");
  assert.equal(subjectLanguage("subj_math", null), null);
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

test("real progress: steps, bar and time left come from the server's counts", () => {
  assert.equal(liveStage({ stage: "plan", done: 0, total: 0 }), 0);
  assert.equal(liveStage({ stage: "pictures", done: 1, total: 3 }), 1);
  assert.equal(liveStage({ stage: "check", done: 0, total: 20 }), 2);
  const write = (done: number) => progressFraction({ stage: "write", done, total: 20 });
  assert.ok(write(0) < write(12) && write(12) < write(20));
  assert.ok(write(20) < progressFraction({ stage: "check", done: 0, total: 20 }));
  assert.ok(progressFraction({ stage: "check", done: 20, total: 20 }) < 1);
  // No speed yet before the first questions land.
  assert.equal(secondsLeft({ stage: "plan", done: 0, total: 0 }, 4000), null);
  assert.equal(secondsLeft({ stage: "write", done: 0, total: 20 }, 9000), null);
  // Half the bar in 15 s → about 15 s more, rounded up to 5.
  const left = secondsLeft({ stage: "write", done: 10, total: 20 }, 15000);
  assert.ok(left !== null && left >= 15 && left <= 30 && left % 5 === 0);
  assert.equal(secondsLeft({ stage: "check", done: 20, total: 20 }, 30000), 5);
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

const reading = (fields: Partial<Interpretation>): Interpretation => ({
  understood: true, subject: null, exam: null, exam_subject: null, grade: null, topic: null, variants: null, total: null,
  counts: null, difficulty: null, assessment_type: null, purpose: null, language: null, sentence_language: null,
  reference_set_ids: [], references: [], instructions: null, needs: null, ...fields,
});

test("variants come from the sentence, and a hand-set number wins", () => {
  const defaults = { variants: 1 as number | "", total: 12 as number | "" };
  const read = { variants: 2, total: 5 };
  assert.deepEqual(layered(defaults, {}, read, {}), { variants: 2, total: 5 });
  assert.deepEqual(layered(defaults, {}, read, { variants: 3 }), { variants: 3, total: 5 });
  // A sentence with no variants leaves the default.
  assert.deepEqual(layered(defaults, {}, { variants: undefined }, {}), { variants: 1, total: 12 });
});

test("the hint ticks what the reading says, and nothing it does not", () => {
  const all = { subject: false, topic: false, count: false, variants: false, difficulty: false, lang: false };
  assert.deepEqual(hintTicks(null), all);
  // Not understood (interpreter down): nothing is claimed.
  assert.deepEqual(hintTicks({ ...reading({ topic: "Kəsrlər" }), understood: false }), all);
  assert.deepEqual(
    hintTicks(reading({ subject: "subj_math", grade: "11", topic: "Интегралы", variants: 2, total: 5, counts: { open: 5 }, difficulty: "hard" })),
    { subject: true, topic: true, count: true, variants: true, difficulty: true, lang: false },
  );
  // A subject without a grade is half of "Fənn və sinif"; one variant is the default.
  assert.deepEqual(hintTicks(reading({ subject: "subj_math", variants: 1, language: "Russian" })), { ...all, lang: true });
  // An exam is subject and topic; a model test is the topic.
  assert.deepEqual(hintTicks(reading({ exam: "buraxilis-11" })), { ...all, subject: true, topic: true });
  assert.equal(hintTicks(null, true).topic, true);
});

test("the figure item follows what the test is about, ticked when asked", () => {
  assert.equal(figureTick(null), null);
  assert.equal(figureTick(reading({ subject: "subj_geography" })), null); // an older backend says nothing
  assert.deepEqual(figureTick(reading({ subject: "subj_geography", figure_hint: "map" })), { kind: "map", asked: false });
  assert.deepEqual(figureTick(reading({ topic: "Həzm sistemi", figure_hint: "picture", figures_asked: true })), {
    kind: "picture",
    asked: true,
  });
  // Python, fractions: no figure item at all.
  assert.equal(figureTick(reading({ course: "Python", figure_hint: null })), null);
  // Not understood: nothing offered; an unknown kind is ignored.
  assert.equal(figureTick({ ...reading({ figure_hint: "graphs" }), understood: false }), null);
  assert.equal(figureTick(reading({ figure_hint: "video" as never })), null);
  // Tapping it adds the starter after a comma.
  assert.equal(withStarter("Coğrafiya, 7-ci sinif", "xəritə ilə"), "Coğrafiya, 7-ci sinif, xəritə ilə");
});

test("a starter is added after a comma", () => {
  assert.equal(withStarter("", "2 variant"), "2 variant");
  assert.equal(withStarter("Kəsrlər  ", "2 variant"), "Kəsrlər, 2 variant");
  assert.equal(withStarter("Kəsrlər,", "2 variant"), "Kəsrlər, 2 variant");
});
