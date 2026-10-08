/**
 * Feature flags for the AI-first relaunch.
 *
 * The platform features below are BUILT and kept in the codebase, but hidden
 * while the product focuses on the AI creators (tests, homework, resources).
 * Flip a flag to true to bring a feature back — nav items, dashboard cards,
 * and marketing sections check these.
 */
export const FEATURES = {
  /** Classes, student rosters, and the lessons calendar. */
  classes: false,
  /** Student accounts and the student app. */
  students: false,
  /** Organizations (qurums): members, library, plans. */
  orgs: false,
  /** Job board, applications, and hiring. */
  jobs: false,
  /**
   * The teacher's own public-profile editor and premium placement.
   *
   * The public directory itself is no longer served by this app — it lives on
   * the marketing site, where it can be server-rendered and indexed (this app
   * renders an auth skeleton during SSR, so a crawler saw nothing). Use
   * siteUrl() from lib/links for links to it.
   */
  profiles: true,
  /**
   * Referral programme (invite & earn).
   *
   * Off for as long as `credits` is off. The whole offer is denominated in
   * credits — "earn 20 per teacher who joins" — and with the balance hidden
   * there is nowhere for that reward to land. Promising something and then
   * hiding the account it pays into is worse than not offering it.
   *
   * The credits themselves are still granted server-side, and invite links
   * already shared still work, so nobody who invited a colleague loses what
   * they earned. Turn this back on with `credits` and it is all still there.
   */
  referrals: false,
  /**
   * Credit billing: balances, the cost of a generation, and buying more.
   *
   * Off during the free-usage period, when AI generation is unmetered and a
   * banner says so. Showing a balance beside "unlimited" only invites the
   * question of which one is true, so the counters go with the top-up button.
   *
   * Paired with CREDITS_FREE on the API, which is what actually decides whether
   * anyone is charged — flip both together, or the app hides a cost teachers
   * are still paying.
   */
  credits: false,
  /**
   * Premium placement purchase (the "Premium olun" card).
   *
   * Off for now. The backend endpoint that grants premium is gated by the
   * mirrored config('features.premium') flag — flip both together, or the
   * hidden button becomes a free premium for anyone who calls the API.
   * Teachers who already activated keep their badge until it expires.
   */
  premium: false,
  /**
   * Figures in questions: graphs and 3D solids (lib/figures).
   *
   * Off until it ships, and only switched on by an env var, so a local build
   * can try it without the live app changing. Mirrors config('features.figures')
   * on the API, which decides whether the AI is asked for figures.
   */
  figures: process.env.NEXT_PUBLIC_FEATURE_FIGURES === "1",
} as const;
