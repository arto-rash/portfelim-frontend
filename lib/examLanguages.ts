import type { MessageKey } from "@/lib/i18n";

/**
 * The languages an exam or a material can be written in.
 *
 * `value` stays the English name because it is what reaches the model as the
 * target language; only the label follows the interface language, so a teacher
 * reading the Azerbaijani UI picks "Rus" rather than "Russian". Shared by the
 * exam builder and the material builder so the two lists cannot drift.
 */
export const EXAM_LANGUAGES: { value: string; key: MessageKey }[] = [
  { value: "Azerbaijani", key: "lang_azerbaijani" },
  { value: "Russian", key: "lang_russian" },
  { value: "English", key: "lang_english" },
  { value: "Turkish", key: "lang_turkish" },
  { value: "Arabic", key: "lang_arabic" },
  { value: "French", key: "lang_french" },
  { value: "German", key: "lang_german" },
  { value: "Spanish", key: "lang_spanish" },
];
