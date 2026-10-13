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
  lastUpdated: "13 October 2026",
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
  { name: "Hetzner (Germany)", purpose: "the servers that run Jabish, its database, and uploaded files" },
  { name: "Cloudflare", purpose: "nightly backups (R2, kept 30 days) and DNS" },
  { name: "Vercel", purpose: "hosting the websites; coarse location for site analytics" },
  {
    name: "OpenRouter and the AI model provider it routes to (currently Google, Gemini models)",
    purpose: "preparing tests and materials, checking open answers, and reading photographed student work",
  },
  { name: "Resend", purpose: "sending account and notification emails" },
  { name: "Google", purpose: "Sign in with Google, when a user chooses it" },
  { name: "Serper and Openverse", purpose: "picture search for questions (search words only)" },
  { name: "CodeCogs", purpose: "rendering math formulas as images for downloads (formula only)" },
];
