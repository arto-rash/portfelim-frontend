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
  /** Public teacher profiles + directory (and premium placement). */
  profiles: false,
  /** Referral programme (invite & earn). */
  referrals: true,
} as const;
