/**
 * Business and legal details shown on the Terms of Use and Privacy Policy pages.
 *
 * This is the single place to edit those details — the pages read from here.
 * Before publishing, confirm every value marked "CONFIRM" against your own
 * records and, ideally, have a qualified Azerbaijani lawyer review the result.
 * None of this file is legal advice.
 */

export const OPERATOR = {
  /** Public/product name. */
  brand: "Jabish",

  /**
   * CONFIRM — the exact legal entity that operates Jabish and acts as the
   * "operator" (data controller) under the Azerbaijani Law "On Personal Data".
   * Replace with your registered name, e.g. "Individual entrepreneur Name
   * Surname" or "Jabish LLC".
   */
  legalName: "Jabish",

  /** CONFIRM — one-line description of the entity behind the service. */
  entityDescription:
    "the operator of the Jabish platform, established in the Republic of Azerbaijan",

  /** CONFIRM — registered / contact postal address. */
  address: "Baku, Republic of Azerbaijan",

  country: "the Republic of Azerbaijan",

  /** City whose courts have jurisdiction — see Terms, "Governing law". */
  forumCity: "Baku",
} as const;

export const CONTACT = {
  /** CONFIRM these inboxes actually exist on jabish.az before launch. */
  general: "support@jabish.az",
  privacy: "privacy@jabish.az",
  website: "https://jabish.az",
} as const;

export const LEGAL_DATES = {
  lastUpdated: "4 September 2026",
  effective: "8 July 2026",
} as const;

/**
 * The minimum age to create your own account. Students below this age may use
 * Jabish only through their school/teacher or with a parent/guardian's
 * consent (see the "Children and students" / "Eligibility" sections). Adjust to
 * the threshold you decide on with counsel.
 */
export const MIN_SELF_REGISTRATION_AGE = 16;

/**
 * Third parties that process data on our behalf ("subprocessors"), kept in one
 * place so the Privacy Policy and any processing register stay in sync. Update
 * whenever you add, remove, or swap a provider.
 */
export const SUBPROCESSORS: { name: string; purpose: string }[] = [
  {
    name: "OpenRouter and the AI model providers it routes to (currently Google, for the Gemini models)",
    purpose:
      "generating exam and homework questions from uploaded material and grading open-ended answers",
  },
  {
    name: "Cloudflare (R2 object storage)",
    purpose:
      "storing uploaded files – teaching materials, images, PDFs, profile photos, CVs, organization logos – and encrypted backups",
  },
  {
    name: "Resend",
    purpose: "sending account, verification, and notification emails",
  },
  {
    name: "DigitalOcean",
    purpose: "cloud hosting for our application servers and database",
  },
  {
    name: "Vercel",
    purpose:
      "hosting our websites and deriving the coarse location used in our aggregated site analytics",
  },
  {
    name: "Optical character recognition providers (e.g. Mistral, Cloudflare), where used",
    purpose: "extracting text from scanned PDFs when that feature is used",
  },
];
