import type { Figure, ImageFigure } from "./figures/types";
import type { Interpretation } from "./oneBox";
import { readStoredLang } from "@/lib/langStorage";
import { saveBlob } from "@/lib/download";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const TOKEN_KEY = "fa_token";

// A sign-in without "Məni xatırla" lives in sessionStorage: the browser forgets it when it closes.
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string, remember = true) {
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  (remember ? sessionStorage : localStorage).removeItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

// The UI language — sent as Accept-Language so the API localizes
// validation/error messages to match. Read through langStorage so it sees the
// cookie shared with jabish.az, not just this origin's localStorage.
function currentLang(): string {
  return readStoredLang();
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;
  /** The whole error body, for the few answers that carry more than a message. */
  data?: Record<string, unknown>;
  constructor(message: string, status: number, errors?: Record<string, string[]>, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
  /** Passed to fetch. Use "no-store" to bypass a cached copy. */
  cache?: RequestCache;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, formData, auth = true, cache } = options;

  const headers: Record<string, string> = { Accept: "application/json", "Accept-Language": currentLang() };
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  let payload: BodyInit | undefined;
  if (formData) {
    payload = formData; // browser sets multipart boundary
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_URL}${path}`, { method, headers, body: payload, cache });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      data.message || `Request failed (${res.status})`,
      res.status,
      data.errors,
      data,
    );
  }

  return data as T;
}

// ---- Types ----
export type Role = "teacher" | "staff" | "student";

export type OrgRole = "admin" | "teacher";

export type OrgMemberStatus = "pending" | "active" | "suspended";

export type OrgMembership = {
  id: number;
  name: string;
  slug: string;
  org_role: OrgRole;
  status: OrgMemberStatus;
};

export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
  school?: string | null;
  organization?: string | null;
  credits: number;
  is_admin: boolean;
  /** Null until the confirmation link is clicked; Google accounts arrive set. */
  email_verified_at?: string | null;
  org_memberships?: OrgMembership[];
  /** The team's own account: its browser is marked so analytics skips it. */
  analytics_ignore?: boolean;
  /** Founding teacher number (first 25 to publish): AI tools free for life. */
  founding_member_no?: number | null;
  /** Set when an admin is viewing the app as this user ("log in as"). */
  impersonated_by?: { id: number; name: string } | null;
  /** False for a Google-only account: deleting it confirms with Google. */
  has_password?: boolean;
};

/** The Teachers' Day founding-teacher spots. */
export type FoundingSpots = { limit: number; taken: number; left: number };

export type Organization = {
  id: number;
  name: string;
  slug: string;
  about: string | null;
  location: string | null;
  website: string | null;
  has_logo: boolean;
  plan: "trial" | "active";
  plan_until: string | null;
  plan_active: boolean;
  members_count: number;
  my_role: OrgRole;
  is_owner: boolean;
  invite_code: string | null;
};

export type OrgMember = {
  id: number;
  name: string;
  email: string;
  role: Role;
  org_role: OrgRole;
  status: OrgMemberStatus;
  is_owner: boolean;
  joined_at: string | null;
  profile_slug: string | null;
  headline: string | null;
};

export type OrgOverview = {
  members: number;
  teachers: number;
  admins: number;
  pending_requests: number;
  open_jobs: number;
  applications: number;
  exams: number;
};

export type PublicOrg = {
  name: string;
  slug: string;
  about: string | null;
  location: string | null;
  website: string | null;
  has_logo: boolean;
  members_count: number;
  jobs: {
    id: number;
    title: string;
    subject: string | null;
    location: string | null;
    employment_type: string | null;
    salary: string | null;
    created_at: string;
  }[];
  teachers: {
    slug: string;
    name: string;
    headline: string | null;
    subjects: string[];
    has_avatar: boolean;
    is_premium: boolean;
  }[];
};

export type QuestionType = "mcq" | "open" | "true_false" | "fill_blank" | "matching" | "ordering";

export type BloomLevel = "remember" | "understand" | "apply" | "analyze" | "evaluate" | "create";

export type Difficulty = "easy" | "medium" | "hard" | "olympiad";

export type AssessmentType = "diagnostic" | "formative" | "summative" | "exam_prep" | "homework" | "competition";

export type MatchPair = { l: string; r: string };

export type QuestionMeta = {
  bloom?: BloomLevel;
  difficulty?: Difficulty;
  skill?: string;
  accept?: string[];
  /** The answer check after generation: the key was confirmed by running the code. */
  verified?: "run" | "stats" | "calc" | "matrix" | "music";
  /** …and corrected to what the code really prints. */
  key_fixed?: boolean;
  /** The AI solved it again and confidently disagrees with the key: the teacher decides. */
  check_key?: boolean;
  /** The AI's answer, in words, shown with the check_key note. */
  key_suggestion?: string;
  /** The answer check found more than one right option: their letters. */
  ambiguous?: string[];
  /** A fill-in answered by writing notes on its music figure (the key is notes: "G4", "C4+E4+G4", "5:3"). */
  music_input?: "stave" | "piano" | "guitar";
  /** An open question answered in the parts of its Venn figure (the answer: {"a": "…", "ab": "…"} as text). */
  venn_input?: boolean;
  /** …and the model answer, part by part. */
  venn_key?: Partial<Record<"a" | "b" | "c" | "ab" | "ac" | "bc" | "abc" | "none", string[]>>;
  /** A matching question on a library diagram: students place the parts' names on its numbers (the pairs come from the figure). */
  diagram_match?: boolean;
};

export type Question = {
  id?: number;
  type: QuestionType;
  position?: number;
  prompt: string;
  passage?: string | null;
  /** A graph or solid drawn under the prompt (lib/figures). */
  figure?: Figure | null;
  /** One per option, aligned with `options` (mcq/true_false): choices that are figures. */
  option_figures?: (Figure | null)[] | null;
  /** Shown only in the answer key and to the teacher. */
  answer_figure?: Figure | null;
  /** string[] for mcq/true_false/ordering; MatchPair[] for matching; [] otherwise */
  options: string[] | MatchPair[];
  answer: string;
  explanation?: string | null;
  meta?: QuestionMeta | null;
  points: number;
};

export type Blueprint = {
  counts: Partial<Record<QuestionType, number>>;
  bloom?: Partial<Record<BloomLevel, number>>;
  /** Share of practical questions, 0–100; absent = model's judgment. */
  practice_pct?: number;
  use_passage?: boolean;
  use_curriculum?: boolean;
};

export type CurriculumLookup = {
  available: boolean;
  subject?: string | null;
  grade?: number;
  topic_count?: number;
  sample_topics?: string[];
};

/** Where a set being made has got to: plan the questions, write them, find pictures, check the answers. */
export type SetProgress = {
  stage: "plan" | "write" | "pictures" | "check";
  done: number;
  total: number;
};

export type QuestionSet = {
  id: number;
  group_id: string | null;
  variant_number: number;
  purpose?: "exam" | "homework";
  title: string;
  subject?: string | null;
  grade?: string | null;
  curriculum?: string | null;
  /** A standardized exam slug (backend config/exams.php), e.g. "ielts". */
  exam?: string | null;
  assessment_type?: AssessmentType | null;
  difficulty?: Difficulty | null;
  blueprint?: Blueprint | null;
  language: string;
  instructions?: string | null;
  /** The last AI refine instruction, kept so the panel can show what was asked. */
  refine_instruction?: string | null;
  /** True while the pre-refine questions are still restorable. */
  can_undo_refine?: boolean;
  num_mcq: number;
  num_open: number;
  status: "processing" | "completed" | "failed" | string;
  error_message?: string | null;
  /** On the test page: the test's variants, this one included (none when it has no others). */
  siblings?: { id: number; variant_number: number; status: string; error_message?: string | null }[];
  credits_spent: number;
  model_used?: string | null;
  questions_count?: number;
  /** In the list: how many of each type the set has (only the non-zero ones). */
  type_counts?: Partial<Record<QuestionType, number>> | null;
  /** While the set is being made: the step it is on and how far it has got. Null when not known. */
  progress?: SetProgress | null;
  questions?: Question[];
  created_at: string;
};

export type CreditTransaction = {
  id: number;
  amount: number;
  type: string;
  description: string | null;
  balance_after: number;
  created_at: string;
};

export type Resource = {
  id: number;
  user_id: number;
  organization_id?: number | null;
  shared_by?: string | null;
  title: string | null;
  kind: "file" | "url";
  source_url: string | null;
  original_name: string;
  mime_type: string;
  size: number;
  is_global: boolean;
  created_at: string;
};

export type MaterialKind = "lesson_plan" | "worksheet" | "notes";

export type Material = {
  id: number;
  title: string;
  kind: MaterialKind;
  language: string;
  status: "processing" | "completed" | "failed" | string;
  error_message: string | null;
  credits_spent: number;
  organization_id: number | null;
  classroom_ids?: number[];
  created_at: string;
};

export type StudentMaterial = {
  id: number;
  title: string;
  kind: MaterialKind;
  language: string;
  teacher: string | null;
  classrooms: string[];
  created_at: string;
};

export type MaterialDetail = Material & {
  instructions: string | null;
  content: string | null;
  content_html: string | null;
};

export type OrgLibrary = {
  documents: {
    id: number;
    title: string | null;
    kind: "file" | "url";
    original_name: string;
    source_url: string | null;
    size: number;
    shared_by: string | null;
    is_mine: boolean;
    created_at: string;
  }[];
  materials: {
    id: number;
    title: string;
    kind: MaterialKind;
    language: string;
    shared_by: string | null;
    is_mine: boolean;
    created_at: string;
  }[];
};

export type Quiz = {
  id: number;
  group_id: string;
  classroom_id?: number | null;
  classroom?: { id: number; name: string } | null;
  kind?: "exam" | "homework";
  title: string;
  code: string;
  is_open: boolean;
  password_required?: boolean;
  show_results?: boolean;
  ai_grading?: boolean;
  opens_at?: string | null;
  expires_at: string | null;
  duration_minutes?: number | null;
  submissions_count?: number;
  submissions?: QuizSubmission[];
  /** Papers checked from photos (/check): never open online. */
  photo?: boolean;
  /** Started, not handed in yet, time not up (results only). */
  writing?: { id: number; student_name: string; started_at: string }[];
  created_at: string;
} & Partial<Record<FairPlayKey, boolean>>;

/** Settings that make an online quiz fairer (each student's own order, one attempt, full screen). */
export const FAIR_PLAY = ["shuffle_options", "shuffle_questions", "one_attempt", "fullscreen"] as const;
export type FairPlayKey = (typeof FAIR_PLAY)[number];

export type QuestionStats = {
  id: number;
  position: number;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
  points: number;
  skill: string | null;
  answered: number;
  blank: number;
  /** Share of the points earned, %; null until anyone's answer counts (open questions wait for grading). */
  correct: number | null;
  /** How many chose each option (choice questions). */
  choices: number[] | null;
  correct_index: number | null;
  /** The wrong option most students fell for, if a real share did. */
  trap: number | null;
  discrimination: number | null;
  flags: ("hard" | "easy" | "suspicious")[];
};

export type QuizAnalysis = {
  summary: {
    submitted: number;
    started: number;
    average: number | null;
    median: number | null;
    highest: number | null;
    lowest: number | null;
    median_seconds: number | null;
    distribution: number[];
  };
  variants: { question_set_id: number; variant_number: number; submissions: number; average: number | null; questions: QuestionStats[] }[];
  skills: { skill: string; correct: number; questions: number }[];
};

/** What the quiz page noticed during an attempt: a sign for the teacher, reported by the browser. */
export type Integrity = {
  leaves: number;
  away_seconds?: number;
  pastes?: number;
  fullscreen_exits?: number;
  events?: { t: number; type: "leave" | "back" | "paste" | "fs_exit" }[];
};

export type StudentAssignment = {
  id: number;
  title: string;
  kind: "exam" | "homework";
  classroom: string | null;
  teacher: string | null;
  status: "upcoming" | "open" | "closed" | "submitted" | "graded";
  started: boolean;
  opens_at: string | null;
  expires_at: string | null;
  show_results: boolean;
  submission_id: number | null;
  submitted_at: string | null;
  total?: number;
  total_max?: number;
  fully_graded?: boolean;
};

export type StudentSubmissionDetail = {
  id: number;
  quiz_title: string | null;
  kind: "exam" | "homework" | null;
  score: number;
  max_score: number;
  submitted_at: string | null;
  total: number;
  total_max: number;
  fully_graded: boolean;
  questions: {
    id: number;
    type: QuestionType;
    prompt: string;
    passage?: string | null;
    figure?: Figure | null;
    option_figures?: (Figure | null)[] | null;
    answer_figure?: Figure | null;
    options: string[] | MatchPair[];
    points: number;
    correct_index: number | null;
    correct_answer: string | null;
    explanation: string | null;
    student_index: number | null;
    student_text: string | null;
    left?: string[];
    student_list?: (string | null)[] | null;
    correct_list?: string[] | null;
    earned?: number | null;
    is_correct: boolean | null;
    awarded: number | null;
    feedback?: string | null;
    meta?: QuestionMeta | null;
  }[];
};

export type SubmissionQuestion = {
  id: number;
  type: QuestionType;
  prompt: string;
  passage?: string | null;
  figure?: Figure | null;
  option_figures?: (Figure | null)[] | null;
  answer_figure?: Figure | null;
  meta?: QuestionMeta | null;
  options: string[] | MatchPair[];
  points: number;
  correct_index: number | null;
  correct_answer: string;
  explanation: string | null;
  student_index: number | null;
  student_text: string | null;
  /** matching: left column · empty otherwise */
  left?: string[];
  /** matching: chosen right texts by left row · ordering: student's sequence */
  student_list?: (string | null)[] | null;
  /** matching: correct right texts by left row · ordering: correct sequence */
  correct_list?: string[] | null;
  /** auto-graded points earned (all objective types) */
  earned?: number | null;
  is_correct: boolean | null;
  awarded: number | null;
  ai_score?: number | null;
  ai_feedback?: string | null;
  effective?: number | null;
};

export type SubmissionDetail = {
  id: number;
  student_name: string;
  score: number;
  max_score: number;
  total: number;
  total_max: number;
  fully_graded: boolean;
  submitted_at: string | null;
  started_at?: string | null;
  integrity?: Integrity | null;
  ai_grade_status?: "queued" | "done" | "failed" | null;
  questions: SubmissionQuestion[];
};

export type QuizSubmission = {
  id: number;
  student_name: string;
  score: number;
  max_score: number;
  total?: number;
  total_max?: number;
  fully_graded?: boolean;
  question_set_id: number;
  submitted_at: string | null;
  created_at: string;
  integrity?: Integrity | null;
};

export type PublicQuestion = {
  id: number;
  type: QuestionType;
  prompt: string;
  passage?: string | null;
  figure?: Figure | null;
  option_figures?: (Figure | null)[] | null;
  /** mcq/tf: choices · matching: shuffled right column · ordering: shuffled items */
  options: string[];
  /** matching only: the left column, in fixed order */
  left?: string[];
  points: number;
  /** fill_blank whose answer is a matrix: typed row by row */
  matrix?: boolean;
  /** fill_blank answered by writing notes on the question's own stave, piano or guitar */
  music_input?: "stave" | "piano" | "guitar" | null;
  /** open question answered in the parts of its Venn figure */
  venn_input?: boolean;
  /** matching on a diagram: names placed on its numbers */
  diagram_match?: boolean;
};

/** Answer wire format per type: index (choice), text (open/fill), positions (matching/ordering). */
export type QuizAnswerValue = number | string | number[];

/** One question of a photographed paper, as read and graded. */
export type PaperItem = {
  n: number;
  qid?: number;
  type: QuestionType | "unknown";
  question: string;
  /** Letters the question offers (choice questions of the teacher's own test). */
  options?: string[];
  student_answer: string;
  correct_answer: string;
  earned: number;
  max: number;
  /** How sure the reading is, 0–1. */
  confidence: number;
  /** "key": graded by the test's answer key; "ai": by the AI's own judgement. */
  by: "key" | "ai";
  note?: string;
};

export type PhotoPaper = {
  id: number;
  student_name: string | null;
  status: "reading" | "ready" | "failed";
  pages: number;
  items: PaperItem[];
  score: number | null;
  max_score: number | null;
  /** Questions read with little certainty — worth a look. */
  unsure: number;
  error: string | null;
  created_at: string;
};

export type PhotoCheck = {
  id: number;
  title: string;
  question_set_id: number | null;
  quiz_id: number | null;
  /** Graded by the test's answer key (a Jabish test), or by the AI's own answers. */
  by_key: boolean;
  /** Credits per page (0 while free). */
  per_page: number;
  papers: PhotoPaper[];
};

/** A question in the bank, with the test it lives in. */
export type BankQuestion = Question & {
  id: number;
  question_set_id: number;
  question_set: Pick<QuestionSet, "id" | "title" | "subject" | "grade" | "variant_number" | "group_id" | "purpose"> & { created_at: string };
};

export type BankTest = Pick<QuestionSet, "id" | "title" | "subject" | "grade" | "variant_number" | "group_id"> & { questions_count: number; created_at: string };

export type BankFilters = { set?: number; q?: string; subject?: string; grade?: string; type?: QuestionType | ""; skill?: string; figure?: boolean; exclude_set?: number; page?: number };

export type Paginated<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

export type Certificate = {
  id: number;
  title: string;
  issuer: string | null;
  issued_on: string | null;
  file_path?: string | null;
  original_name?: string | null;
  has_file?: boolean;
};

export type WorkExperience = {
  id: number;
  workplace: string;
  position: string;
  start_date: string;
  end_date: string | null;
  is_current: boolean;
  description: string | null;
};

/** One of config('teaching.modes') on the backend. */
export type TeachingMode = "online" | "teacher_place" | "student_place";

export type RateUnit = "hour" | "lesson" | "month";

export type TeacherRate = {
  mode: TeachingMode;
  /** How the teacher sells: per hour, per lesson, or a monthly abonement. */
  unit: RateUnit;
  price_azn: string;
  /** Lesson length in minutes; set for lesson and month units. */
  duration_minutes: number | null;
  /** How many lessons the month buys; month unit only. */
  lessons_per_month: number | null;
  /** The normalized per-hour figure comparisons run on (server-derived). */
  hourly_azn?: string;
};

/** Contact channels. Only `phone` is required to publish. */
export type TeacherContacts = {
  phone: string | null;
  whatsapp: string | null;
  telegram: string | null;
  contact_email: string | null;
  instagram: string | null;
  facebook: string | null;
  linkedin: string | null;
};

export type TeacherProfile = {
  id: number;
  slug: string;
  /** Set when publishing claimed (or already held) a founding-teacher spot. */
  founding_member_no?: number | null;
  headline: string | null;
  bio: string | null;
  /** Slugs from the taxonomy, not free text — see api.taxonomy(). */
  subjects: string[];
  grades: string[];
  languages: string[];
  /** Empty means "not stated", which the directory reads as not-a-yes. */
  dayparts: string[];
  /** Preparation program slugs; empty means none stated. */
  programs: string[];
  city: string | null;
  district: string | null;
  rates: TeacherRate[];
  /** Present on the owner's own payload only; public ones carry has_* flags. */
  contacts: TeacherContacts;
  listing: { is_free: boolean; price_azn: number; until: string | null };
  avatar_path: string | null;
  cv_path: string | null;
  cv_original_name: string | null;
  is_public: boolean;
  is_premium: boolean;
  premium_until: string | null;
  certificates?: Certificate[];
  experiences?: WorkExperience[];
};

export type TaxonomyOption = { slug: string; label: string };

export type Taxonomy = {
  subjects: TaxonomyOption[];
  grades: TaxonomyOption[];
  /** Medium of instruction — what language the lesson is taught in. */
  languages: TaxonomyOption[];
  /** Coarse availability: seher / gunorta / axsam. */
  dayparts: TaxonomyOption[];
  /** Preparation programs, flat; each carries its display group. */
  programs: (TaxonomyOption & { group: string })[];
  /** The groups, in display order, for pickers' section headers. */
  program_groups: TaxonomyOption[];
  modes: TaxonomyOption[];
  cities: TaxonomyOption[];
  districts: Record<string, TaxonomyOption[]>;
  in_person_modes: string[];
};

export type TeacherCard = {
  slug: string;
  name: string;
  headline: string | null;
  subjects: string[];
  grades: string[];
  languages: string[];
  dayparts: string[];
  programs: string[];
  city: string | null;
  district: string | null;
  modes: string[];
  /** One entry per mode on offer, cheapest first. */
  rates: TeacherRate[];
  min_price_azn: string | null;
  has_avatar: boolean;
  is_premium: boolean;
};

export type PremiumState = {
  active: boolean;
  until: string | null;
  price_azn: number;
};

export type BlogPostSummary = {
  id: number;
  slug: string;
  title: string;
  excerpt: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type BlogPost = BlogPostSummary & { body: string };

export type BlogPostInput = {
  title: string;
  excerpt?: string | null;
  body: string;
  published: boolean;
};

export type AdminOverview = {
  users: {
    total: number;
    teachers: number;
    staff: number;
    students: number;
    admins: number;
    new_this_week: number;
  };
  orgs: { total: number; active_plans: number };
  content: ContentStats & { exams_7d: number; quizzes: number; public_profiles: number; global_resources: number };
  jobs: { open: number; total: number; applications: number };
  premium: { active: number; price_azn: number; mrr_azn: number };
  revenue: { total_azn: number; this_month_azn: number };
  recent_users: { id: number; name: string; email: string; role: Role; created_at: string; avatar_slug?: string | null }[];
};

export type AdminOrg = {
  id: number;
  name: string;
  slug: string;
  owner: { name: string; email: string } | null;
  members_count: number;
  plan: "trial" | "active";
  plan_until: string | null;
  plan_active: boolean;
  created_at: string;
};

/** One exam (its variants counted inside) in the admin's list of all exams. */
export type AdminExam = {
  id: number;
  title: string;
  instructions: string | null;
  subject: string | null;
  grade: string | null;
  purpose: string;
  status: string;
  error_message: string | null;
  questions: number;
  variants: number;
  created_at: string;
  user: { id: number; name: string; email: string; is_admin: boolean; avatar_slug?: string | null } | null;
};

/** One exam opened by the admin: every variant with its questions, read-only. */
export type AdminExamDetail = {
  id: number;
  title: string;
  instructions: string | null;
  subject: string | null;
  grade: string | null;
  purpose: string;
  language: string | null;
  created_at: string;
  user: { id: number; name: string; email: string; avatar_slug?: string | null } | null;
  variants: {
    id: number;
    variant_number: number | null;
    status: string;
    error_message: string | null;
    refine_instruction: string | null;
    questions: (Question & { id: number })[];
  }[];
};

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  /** The teacher profile whose photo stands for this user; null without one. */
  avatar_slug?: string | null;
  /** The teacher's profile is open to the public. */
  profile_public?: boolean;
  role: Role;
  is_admin: boolean;
  /** ISO timestamp when the account was suspended; null while active. */
  deactivated_at: string | null;
  /** Set while the user's own deletion request waits out its grace period. */
  deletion_at?: string | null;
  credits: number;
  /** Exams (variant groups), and the variant rows they're made of. */
  exams_count: number;
  variants_count: number;
  jobs_count: number;
  created_at: string;
  last_seen_at?: string | null;
  /** Own, test and friends' accounts, left out of the admin numbers. */
  exclude_from_stats?: boolean;
};

/** Fields an admin may change on an account. All optional: the API is partial. */
export type AdminUserUpdate = Partial<{
  name: string;
  email: string;
  email_verified: boolean;
  role: Role;
  is_admin: boolean;
  exclude_from_stats: boolean;
  credits: number;
  school: string | null;
  organization: string | null;
  referral_code: string | null;
  password: string;
}>;

export type TeacherContactField =
  | "phone"
  | "whatsapp"
  | "telegram"
  | "contact_email"
  | "instagram"
  | "facebook"
  | "linkedin";

/** The public profile's own fields, as the admin edits them. */
export type AdminTeacherProfileUpdate = Partial<
  {
    slug: string;
    headline: string | null;
    bio: string | null;
    city: string | null;
    district: string | null;
    is_public: boolean;
    premium_until: string | null;
    listing_until: string | null;
  } & Record<TeacherContactField, string | null>
>;

/** Everything a user has made, for the admin user page — newest first. */
export type AdminUserContent = {
  exams: {
    title: string;
    subject: string | null;
    grade: string | null;
    purpose: string;
    instructions: string | null;
    created_at: string | null;
    variants: {
      id: number;
      variant_number: number;
      status: string;
      questions: number;
      credits_spent: number;
      refine_instruction: string | null;
      updated_at: string | null;
    }[];
  }[];
  materials: { id: number; title: string; kind: string; status: string; created_at: string | null; updated_at: string | null }[];
  quizzes: {
    id: number;
    title: string;
    kind: string;
    classroom: string | null;
    is_open: boolean;
    opens_at: string | null;
    expires_at: string | null;
    submissions: number;
    created_at: string | null;
  }[];
  classrooms: { id: number; name: string; subject: string | null; students: number; created_at: string | null }[];
  roster: { id: number; name: string; email: string | null; phone: string | null; created_at: string | null }[];
  lessons: { id: number; title: string | null; student: string | null; starts_at: string | null; recurs_weekly: boolean }[];
  documents: { id: number; title: string; kind: string | null; original_name: string | null; size: number | null; created_at: string | null }[];
  job_applications: { id: number; job: string | null; status: string; created_at: string | null }[];
  job_posts: { id: number; title: string; status: string; applications: number; created_at: string | null }[];
  sessions: { id: number; impersonation: boolean; created_at: string | null; last_used_at: string | null; expires_at: string | null }[];
  visits: {
    started_at: string | null;
    site: string | null;
    landing: string | null;
    views: number;
    utm_source: string | null;
    utm_medium: string | null;
    referrer: string | null;
    device: string | null;
    city: string | null;
  }[];
};

/**
 * What teachers made, counted as people count it: an exam is one group of
 * variants. Homework sets, shared online tests and class homework apart.
 */
export type ContentStats = {
  exams: number;
  exam_variants: number;
  questions: number;
  refined: number;
  failed: number;
  homework_sets: number;
  shared_tests: number;
  homework: number;
  submissions: number;
  materials: number;
};

/** Everything the admin user page shows about one account. */
export type AdminUserDetail = {
  user: {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    avatar_slug?: string | null;
    role: Role;
    is_admin: boolean;
    exclude_from_stats?: boolean;
    deactivated_at: string | null;
    deletion_at?: string | null;
    credits: number;
    founding_member_no: number | null;
    founding_member_at: string | null;
    school: string | null;
    organization: string | null;
    referral_code: string | null;
    referrals_count: number;
    referred_by: { id: number; name: string; email: string } | null;
    /** How they sign in. The credentials themselves are never sent. */
    google_linked: boolean;
    has_password: boolean;
    created_at: string;
    updated_at: string | null;
    /** Newest session row, so null means they have never signed in. */
    last_seen_at: string | null;
    last_ip: string | null;
    last_user_agent: string | null;
  };
  counts: ContentStats & {
    quizzes: number;
    materials: number;
    lessons: number;
    classrooms: number;
    roster_students: number;
    job_posts: number;
    job_applications: number;
  };
  teacher_profile: {
    id: number;
    slug: string;
    headline: string | null;
    bio: string | null;
    city: string | null;
    district: string | null;
    is_public: boolean;
    is_premium: boolean;
    premium_until: string | null;
    listing_until: string | null;
    has_avatar: boolean;
    has_cv: boolean;
    cv_original_name: string | null;
    subjects: string[];
    grades: string[];
    languages: string[];
    dayparts: string[];
    programs: string[];
    /** Only the channels actually filled in. */
    contacts: Partial<Record<
      "phone" | "whatsapp" | "telegram" | "contact_email" | "instagram" | "facebook" | "linkedin",
      string
    >>;
    rates: TeacherRate[];
  } | null;
  organizations: {
    id: number;
    name: string;
    slug: string;
    org_role: OrgRole;
    status: string;
    joined_at: string | null;
  }[];
  credit_transactions: {
    id: number;
    amount: number;
    type: string;
    description: string | null;
    balance_after: number;
    created_at: string | null;
  }[];
  purchases: {
    count: number;
    total_azn: string;
    recent: {
      id: number;
      kind: string;
      reference: string | null;
      credits: number;
      amount_azn: string;
      description: string | null;
      created_at: string | null;
    }[];
  };
};

export type AdminJob = {
  id: number;
  title: string;
  organization: string;
  status: "open" | "closed";
  is_open: boolean;
  applications_count: number;
  created_at: string;
};

export type CreditPack = {
  id: string;
  credits: number;
  bonus: number;
  total: number;
  price_azn: number;
  popular: boolean;
  best_value: boolean;
};

export type ReferralStatus = {
  code: string;
  invited: number;
  max: number;
  credits_per_referral: number;
  credits_earned: number;
  referrals: { name: string; joined_at: string | null }[];
};

export type RevenueRow = {
  id: number;
  kind: "credits" | "premium" | "org_plan";
  reference: string | null;
  credits: number | null;
  amount_azn: number;
  description: string | null;
  user: { name: string; email: string } | null;
  created_at: string;
};

export type RevenueReport = {
  summary: { total_azn: number; count: number };
  by_day: { day: string; total_azn: number; count: number }[];
  purchases: Paginated<RevenueRow>;
};

export type AnalyticsSite = "all" | "landing" | "app";

export type AnalyticsDimension =
  | "pages"
  | "entry_pages"
  | "referrers"
  | "utm_sources"
  | "utm_campaigns"
  | "devices"
  | "browsers"
  | "os"
  | "countries"
  | "cities"
  | "languages"
  | "teachers";

export type AnalyticsSummary = {
  pageviews: number;
  visits: number;
  visitors: number;
  users: number;
  signups: number;
  views_per_visit: number;
  bounce_rate: number;
  avg_visit_seconds: number;
};

/** One row of a breakdown; `label` is set where the key needs a name (teachers). */
export type AnalyticsBreakdownRow = {
  key: string;
  label?: string | null;
  pageviews: number;
  visitors: number;
  contact_reveals?: number;
};

/** One visit that arrived with a UTM tag: when, from where, and how far it went. */
export type AnalyticsUtmVisit = {
  /** ISO instant of the visit's first tagged view. */
  at: string;
  source: string;
  medium: string | null;
  campaign: string | null;
  site: "landing" | "app";
  landing: string;
  views: number;
  signed_in: boolean;
  device: string | null;
  country: string | null;
  city: string | null;
};

export type AnalyticsReport = {
  range: { from: string; to: string; days: number };
  /** Day (Y-m-d) from which visitor identity and location are exact; null if always. */
  accurate_since: string | null;
  summary: AnalyticsSummary & { live_visitors: number };
  /** The window of equal length just before `range`, for deltas. */
  previous: AnalyticsSummary;
  /** "hour" when the range is one day: then `series` is its 24 hours. */
  granularity?: "hour" | "day";
  series: {
    day: string;
    hour?: string;
    pageviews: number;
    visits: number;
    visitors: number;
    users: number;
    signups: number;
  }[];
  breakdowns: Record<AnalyticsDimension, AnalyticsBreakdownRow[]>;
  /** The latest ten UTM-tagged visits; `adminAnalyticsUtmVisits` pages through all. */
  utm_visits: AnalyticsUtmVisit[];
  events: { contact_reveal: number };
};

export type RecentSet = {
  id: number;
  group_id: string | null;
  title: string;
  language: string;
  variant_count: number;
  processing: boolean;
  failed: boolean;
  created_at: string;
};

export type TeacherOverview = {
  credits: number;
  premium: PremiumState;
  today_lessons: LessonOccurrence[];
  week_lessons_count: number;
  exams: {
    total: number;
    processing: number;
    recent: RecentSet[];
  };
  homework: {
    total: number;
    processing: number;
    recent: RecentSet[];
  };
  quizzes: { total: number; ungraded_submissions: number };
  applications: {
    total: number;
    pending: number;
    accepted: number;
    recent: {
      id: number;
      status: ApplicationStatus;
      created_at: string;
      job: { id: number; title: string; organization: string } | null;
    }[];
  };
  /** missing: what keeps the profile hidden (TeacherProfile::stillMissing keys). */
  profile: { exists: boolean; is_public: boolean; slug: string | null; missing?: string[] };
};

export type EmploymentType = "full_time" | "part_time" | "contract" | "tutoring";
export type ApplicationStatus = "pending" | "reviewed" | "accepted" | "rejected";

export type JobPost = {
  id: number;
  title: string;
  subject: string | null;
  description?: string;
  location: string | null;
  employment_type: EmploymentType | null;
  salary: string | null;
  status?: "open" | "closed";
  organization?: string;
  organization_slug?: string | null;
  is_open?: boolean;
  applications_count?: number;
  expires_at: string | null;
  created_at: string;
};

export type PublicJobDetail = JobPost & {
  description: string;
  organization: string;
  is_open: boolean;
  is_owner: boolean;
  has_applied: boolean;
  application_status: ApplicationStatus | null;
};

export type Applicant = {
  id: number;
  name: string;
  email: string;
  cover_message: string | null;
  status: ApplicationStatus;
  created_at: string;
  profile_slug: string | null;
  headline: string | null;
};

export type MyApplication = {
  id: number;
  status: ApplicationStatus;
  cover_message: string | null;
  created_at: string;
  job: { id: number; title: string; organization: string; is_open: boolean } | null;
};

export type RosterStudent = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  linked_user_id: number | null;
  lessons_count?: number;
};

export type Classroom = {
  id: number;
  name: string;
  subject: string | null;
  join_code: string;
  students_count?: number;
  created_at: string;
};

export type ClassroomDetail = Classroom & {
  students: { id: number; name: string; email: string | null; linked: boolean }[];
};

export type StudentClass = {
  id: number;
  name: string;
  subject: string | null;
  teacher: string;
  students_count: number;
};

export type Lesson = {
  id: number;
  roster_student_id: number;
  title: string;
  notes: string | null;
  starts_at: string;
  ends_at: string;
  recurs_weekly: boolean;
  recurrence_until: string | null;
  student?: { id: number; name: string };
};

export type LessonOccurrence = {
  lesson_id: number;
  title: string;
  notes: string | null;
  student: { id: number; name: string; linked_user_id: number | null };
  starts_at: string;
  ends_at: string;
  recurs_weekly: boolean;
  series_starts_at: string;
  series_ends_at: string;
  recurrence_until: string | null;
};

export type PublicTeacherProfile = {
  slug: string;
  name: string;
  school: string | null;
  headline: string | null;
  bio: string | null;
  subjects: string[];
  location: string | null;
  is_public: boolean;
  is_premium: boolean;
  has_avatar: boolean;
  has_cv: boolean;
  cv_original_name: string | null;
  certificates: Certificate[];
  experiences: WorkExperience[];
};

// ---- Endpoints ----
export const api = {
  register: (data: {
    name: string;
    email: string;
    role: Role;
    school?: string | null;
    organization?: string | null;
    password: string;
    password_confirmation: string;
    ref?: string;
  }) => request<{ user: User; token: string }>("/register", { method: "POST", body: data, auth: false }),

  login: (data: { email: string; password: string; remember?: boolean }) =>
    request<{ user: User; token: string; deletion_cancelled?: boolean }>("/login", { method: "POST", body: data, auth: false }),

  /** Mails a reset link; answers the same whether or not the address has an account. */
  forgotPassword: (email: string) =>
    request<{ message: string }>("/forgot-password", { method: "POST", body: { email }, auth: false }),

  resetPassword: (data: { token: string; email: string; password: string; password_confirmation: string }) =>
    request<{ message: string }>("/reset-password", { method: "POST", body: data, auth: false }),

  /** Exchanges a Google ID token for a session. Signs up on first use. */
  googleSignIn: (data: { credential: string; ref?: string; remember?: boolean }) =>
    request<{ user: User; token: string; created: boolean; deletion_cancelled?: boolean }>("/auth/google", {
      method: "POST",
      body: data,
      auth: false,
    }),

  me: () => request<User>("/me"),

  /** Schedules this account for deletion (see /delete-account). */
  deleteAccount: (proof: { password: string } | { credential: string }) =>
    request<{ purge_at: string | null }>("/account", { method: "DELETE", body: proof }),

  updateProfile: (data: {
    name: string;
    school?: string | null;
    organization?: string | null;
    password?: string;
    password_confirmation?: string;
    current_password?: string;
  }) => request<User>("/profile", { method: "PATCH", body: data }),

  logout: () => request<{ message: string }>("/logout", { method: "POST" }),

  credits: () => request<{ credits: number; transactions: CreditTransaction[] }>("/credits"),

  referralStatus: () => request<ReferralStatus>("/referrals"),

  creditPacks: () => request<{ packs: CreditPack[] }>("/credits/packs"),

  purchaseCredits: (pack: string) =>
    request<{ credits: number }>("/credits/purchase", { method: "POST", body: { pack } }),

  listResources: () => request<Resource[]>("/resources"),

  createResource: (formData: FormData) =>
    request<Resource>("/resources", { method: "POST", formData }),

  deleteResource: (id: number) =>
    request<{ message: string }>(`/resources/${id}`, { method: "DELETE" }),

  listSets: (purpose?: "exam" | "homework") =>
    request<QuestionSet[]>(`/question-sets${purpose ? `?purpose=${purpose}` : ""}`),

  getSet: (id: number) => request<QuestionSet>(`/question-sets/${id}`),

  // ---- Photo check ----
  photoChecks: () => request<{ id: number; title: string; question_set_id: number | null; papers_count: number; created_at: string }[]>("/photo-checks"),
  startPhotoCheck: (data: { question_set_id?: number; title?: string }) => request<PhotoCheck>("/photo-checks", { method: "POST", body: data }),
  photoCheck: (id: number) => request<PhotoCheck>(`/photo-checks/${id}`),
  /** One student's pages; read in the background (poll photoCheck). */
  addPhotoPaper: (id: number, pages: Blob[], name?: string) => {
    const form = new FormData();
    pages.forEach((p, i) => form.append("pages[]", p, `page-${i + 1}.jpg`));
    if (name) form.append("name", name);
    return request<PhotoPaper>(`/photo-checks/${id}/papers`, { method: "POST", formData: form });
  },
  updatePhotoPaper: (id: number, paperId: number, data: { student_name?: string | null; items?: { n: number; student_answer?: string; earned?: number }[] }) =>
    request<PhotoPaper>(`/photo-checks/${id}/papers/${paperId}`, { method: "PATCH", body: data }),
  retryPhotoPaper: (id: number, paperId: number) => request<PhotoPaper>(`/photo-checks/${id}/papers/${paperId}/retry`, { method: "POST" }),
  deletePhotoPaper: (id: number, paperId: number) => request<{ message: string }>(`/photo-checks/${id}/papers/${paperId}`, { method: "DELETE" }),

  // ---- Question bank ----
  questionBank: (f: BankFilters) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== "" && v !== false) q.set(k, v === true ? "1" : String(v));
    return request<Paginated<BankQuestion>>(`/question-bank?${q}`);
  },
  /** The teacher's finished tests, to browse the bank by. */
  questionBankTests: (subject?: string, excludeSet?: number) => {
    const q = new URLSearchParams();
    if (subject) q.set("subject", subject);
    if (excludeSet) q.set("exclude_set", String(excludeSet));
    return request<BankTest[]>(`/question-bank/tests?${q}`);
  },
  questionBankFacets: () => request<{ subjects: string[]; grades: string[]; skills: string[]; total: number }>("/question-bank/facets"),
  /** Copies of the chosen questions, at the end of a test. */
  addQuestionsToSet: (setId: number, questionIds: number[]) =>
    request<QuestionSet>(`/question-sets/${setId}/add-questions`, { method: "POST", body: { question_ids: questionIds } }),
  /** A new test made of copies of the chosen questions. */
  newSetFromQuestions: (title: string, questionIds: number[]) =>
    request<QuestionSet>("/question-bank/new-set", { method: "POST", body: { title, question_ids: questionIds } }),


  createSet: (formData: FormData) =>
    request<{ group_id: string; variants: QuestionSet[] }>("/question-sets", {
      method: "POST",
      formData,
    }),

  /** Voice input: a 16 kHz WAV (see lib/voiceRecording) back as text. */
  transcribe: (formData: FormData) => request<{ text: string }>("/transcribe", { method: "POST", formData }),

  /** The new-exam page's sentence read into the form's fields (see lib/oneBox.ts). */
  interpretExam: (text: string, locale: string, purpose: "exam" | "homework") =>
    request<Interpretation>("/question-sets/interpret", { method: "POST", body: { text, locale, purpose } }),

  curriculumLookup: (subject: string, grade: number, curriculum: string) =>
    request<CurriculumLookup>(
      `/curriculum/lookup?subject=${encodeURIComponent(subject)}&grade=${grade}&curriculum=${encodeURIComponent(curriculum)}`,
    ),

  updateSet: (id: number, data: { title?: string; language?: string; questions: Question[] }) =>
    request<QuestionSet>(`/question-sets/${id}`, { method: "PUT", body: data }),

  deleteSet: (id: number) =>
    request<{ message: string }>(`/question-sets/${id}`, { method: "DELETE" }),

  retrySet: (id: number) =>
    request<QuestionSet>(`/question-sets/${id}/retry`, { method: "POST" }),

  /**
   * Rewrite a finished exam from one instruction; the set returns to "processing".
   * An instruction asking for new variants ("ещё вариант") leaves the exam as it
   * is and answers with the new variants instead. With onlyVariants, an edit is
   * answered {kind: "edit"} and not started, so the page can confirm it first.
   */
  refineSet: (id: number, instruction: string, onlyVariants = false) =>
    request<QuestionSet | { group_id: string; variants: QuestionSet[] } | { kind: "edit" } | { kind: "answers_apart" }>(`/question-sets/${id}/refine`, {
      method: "POST",
      body: onlyVariants ? { instruction, only_variants: true } : { instruction },
    }),

  /** One or more new parallel variants of a finished exam, in its group. */
  newVariant: (id: number, count = 1) =>
    request<{ group_id: string; variants: QuestionSet[] }>(`/question-sets/${id}/variant`, { method: "POST", body: { count } }),

  /** Put back the questions as they were before the last refine. One step only. */
  undoRefine: (id: number) =>
    request<QuestionSet>(`/question-sets/${id}/undo-refine`, { method: "POST" }),

  // ---- Quizzes (teacher) ----
  shareGroup: (
    group: string,
    options?: {
      classroom_id?: number | null;
      expires_in_minutes?: number | null;
      expires_at?: string | null;
      opens_at?: string | null;
      duration_minutes?: number | null;
      password_required?: boolean | null;
      show_results?: boolean | null;
      ai_grading?: boolean | null;
    } & Partial<Record<FairPlayKey, boolean | null>>,
  ) =>
    request<Quiz>(`/groups/${group}/share`, {
      method: "POST",
      body: {
        classroom_id: options?.classroom_id ?? null,
        expires_in_minutes: options?.expires_in_minutes ?? null,
        expires_at: options?.expires_at ?? null,
        opens_at: options?.opens_at ?? null,
        duration_minutes: options?.duration_minutes ?? null,
        password_required: options?.password_required ?? null,
        show_results: options?.show_results ?? null,
        ai_grading: options?.ai_grading ?? null,
        ...Object.fromEntries(FAIR_PLAY.map((k) => [k, options?.[k] ?? null])),
      },
    }),

  listQuizzes: (kind?: "exam" | "homework") =>
    request<Quiz[]>(`/quizzes${kind ? `?kind=${kind}` : ""}`),

  studentAssignments: () => request<StudentAssignment[]>("/student/assignments"),

  studentSubmission: (id: number) =>
    request<StudentSubmissionDetail>(`/student/submissions/${id}`),

  quizResults: (id: number) => request<Quiz>(`/quizzes/${id}`),

  /** The class's numbers, question by question (backend QuizAnalysis). */
  quizAnalysis: (id: number) => request<QuizAnalysis>(`/quizzes/${id}/analysis`),

  quizSubmission: (quizId: number, submissionId: number) =>
    request<SubmissionDetail>(`/quizzes/${quizId}/submissions/${submissionId}`),

  gradeSubmission: (quizId: number, submissionId: number, grades: Record<number, number>) =>
    request<{ grades: Record<number, number>; total: number; total_max: number; fully_graded: boolean }>(
      `/quizzes/${quizId}/submissions/${submissionId}`,
      { method: "PATCH", body: { grades } },
    ),

  toggleQuiz: (id: number, is_open: boolean) =>
    request<Quiz>(`/quizzes/${id}`, { method: "PATCH", body: { is_open } }),

  retryAiGrading: (quizId: number, submissionId: number) =>
    request<{ ai_grade_status: string }>(`/quizzes/${quizId}/submissions/${submissionId}/ai-grade`, {
      method: "POST",
    }),

  deleteQuiz: (id: number) => request<{ message: string }>(`/quizzes/${id}`, { method: "DELETE" }),

  /** Remove one attempt, so the student can take a one-attempt quiz again. */
  deleteSubmission: (quizId: number, submissionId: number) =>
    request<{ message: string }>(`/quizzes/${quizId}/submissions/${submissionId}`, { method: "DELETE" }),

  // ---- Quiz (public) — /quiz/{id} + password. The token is attached when
  // present so a logged-in student's submission lands in their history;
  // without a token the flow is identical to before (anonymous).
  quizInfo: (id: number) =>
    request<{
      title: string;
      kind: "exam" | "homework";
      open: boolean;
      expired: boolean;
      opens_at: string | null;
      not_yet_open: boolean;
      expires_at: string | null;
      duration_minutes: number | null;
      password_required: boolean;
      requires_login: boolean;
      show_results: boolean;
      one_attempt?: boolean;
      fullscreen?: boolean;
    }>(`/public/quiz/${id}`),

  /** `device`: this browser's id, so reopening the page resumes the attempt (and one-attempt quizzes know it). */
  quizStart: (id: number, name: string, password: string, device?: string) =>
    request<{
      token: string;
      title: string;
      resumed?: boolean;
      student_name?: string;
      deadline_at?: string | null;
      questions: PublicQuestion[];
      // 409 body when already submitted (thrown as ApiError instead)
    }>(`/public/quiz/${id}/start`, {
      method: "POST",
      body: { name: name || null, password: password || null, device: device || null },
    }),

  quizSubmit: (id: number, token: string, answers: Record<number, QuizAnswerValue>, integrity?: Integrity) =>
    request<{ score?: number; max_score?: number; submitted?: boolean }>(`/public/quiz/${id}/submit`, {
      method: "POST",
      body: { token, answers, integrity: integrity ?? null },
    }),

  // ---- Admin ----
  adminStats: () =>
    request<{ users: number; sets: number; global_resources: number }>("/admin/stats"),

  adminResources: () => request<Resource[]>("/admin/resources"),

  adminCreateResource: (formData: FormData) =>
    request<Resource>("/admin/resources", { method: "POST", formData }),

  adminDeleteResource: (id: number) =>
    request<{ message: string }>(`/admin/resources/${id}`, { method: "DELETE" }),

  // ---- Admin blog ----
  adminPosts: () => request<{ posts: BlogPostSummary[] }>("/admin/posts"),

  adminPost: (id: number) => request<{ post: BlogPost }>(`/admin/posts/${id}`),

  adminCreatePost: (data: BlogPostInput) =>
    request<{ post: BlogPost }>("/admin/posts", { method: "POST", body: data }),

  adminUpdatePost: (id: number, data: BlogPostInput) =>
    request<{ post: BlogPost }>(`/admin/posts/${id}`, { method: "PATCH", body: data }),

  adminDeletePost: (id: number) =>
    request<{ message: string }>(`/admin/posts/${id}`, { method: "DELETE" }),

  resendVerificationEmail: () =>
    request<{ message: string }>("/email/resend", { method: "POST" }),

  adminOverview: () => request<AdminOverview>("/admin/overview"),

  adminRevenue: (params: { from?: string; to?: string; kind?: string; page?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.from) search.set("from", params.from);
    if (params.to) search.set("to", params.to);
    if (params.kind) search.set("kind", params.kind);
    if (params.page) search.set("page", String(params.page));
    const qs = search.toString();
    return request<RevenueReport>(`/admin/revenue${qs ? `?${qs}` : ""}`);
  },

  adminAnalytics: (params: { from?: string; to?: string; site?: AnalyticsSite } = {}) => {
    const search = new URLSearchParams();
    if (params.from) search.set("from", params.from);
    if (params.to) search.set("to", params.to);
    if (params.site && params.site !== "all") search.set("site", params.site);
    const qs = search.toString();
    return request<AnalyticsReport>(`/admin/analytics${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  },

  adminAnalyticsBreakdown: (params: {
    dimension: AnalyticsDimension;
    from?: string;
    to?: string;
    site?: AnalyticsSite;
    page?: number;
  }) => {
    const search = new URLSearchParams({ dimension: params.dimension });
    if (params.from) search.set("from", params.from);
    if (params.to) search.set("to", params.to);
    if (params.site && params.site !== "all") search.set("site", params.site);
    if (params.page) search.set("page", String(params.page));
    return request<Paginated<AnalyticsBreakdownRow>>(`/admin/analytics/breakdown?${search.toString()}`, {
      cache: "no-store",
    });
  },

  adminAnalyticsUtmVisits: (params: { from?: string; to?: string; site?: AnalyticsSite; page?: number }) => {
    const search = new URLSearchParams();
    if (params.from) search.set("from", params.from);
    if (params.to) search.set("to", params.to);
    if (params.site && params.site !== "all") search.set("site", params.site);
    if (params.page) search.set("page", String(params.page));
    return request<Paginated<AnalyticsUtmVisit>>(`/admin/analytics/utm-visits?${search.toString()}`, {
      cache: "no-store",
    });
  },

  adminExam: (id: number) => request<AdminExamDetail>(`/admin/exams/${id}`),
  adminExams: (params: { q?: string; purpose?: string; status?: string; page?: number } = {}) => {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) search.set(k, String(v));
    const qs = search.toString();
    return request<Paginated<AdminExam>>(`/admin/exams${qs ? `?${qs}` : ""}`);
  },
  adminUsers: (params: { q?: string; role?: string; sort?: string; page?: number; perPage?: string } = {}) => {
    const search = new URLSearchParams();
    if (params.q) search.set("q", params.q);
    if (params.role) search.set("role", params.role);
    if (params.sort) search.set("sort", params.sort);
    if (params.page) search.set("page", String(params.page));
    if (params.perPage) search.set("per_page", params.perPage);
    const qs = search.toString();
    return request<Paginated<AdminUser>>(`/admin/users${qs ? `?${qs}` : ""}`);
  },

  adminUser: (id: number) => request<AdminUserDetail>(`/admin/users/${id}`),

  /** Edit account fields. Send only what changed; the reply is the refreshed detail. */
  adminUpdateUser: (id: number, data: AdminUserUpdate) =>
    request<AdminUserDetail>(`/admin/users/${id}`, { method: "PATCH", body: data }),

  adminDeleteUser: (id: number) =>
    request<{ message: string }>(`/admin/users/${id}`, { method: "DELETE" }),

  /** Suspend (active: false) or restore an account — reversible, unlike delete. */
  adminSetUserActive: (id: number, active: boolean) =>
    request<{ deactivated_at: string | null }>(`/admin/users/${id}/active`, {
      method: "PATCH",
      body: { active },
    }),

  adminJobs: (page = 1) => request<Paginated<AdminJob>>(`/admin/jobs?page=${page}`),

  adminDeleteJob: (id: number) =>
    request<{ message: string }>(`/admin/jobs/${id}`, { method: "DELETE" }),

  adminOrgs: (params: { q?: string; page?: number } = {}) => {
    const search = new URLSearchParams();
    if (params.q) search.set("q", params.q);
    if (params.page) search.set("page", String(params.page));
    const qs = search.toString();
    return request<Paginated<AdminOrg>>(`/admin/orgs${qs ? `?${qs}` : ""}`);
  },

  adminUserContent: (id: number) => request<AdminUserContent>(`/admin/users/${id}/content`, { cache: "no-store" }),

  adminUpdateTeacherProfile: (id: number, data: AdminTeacherProfileUpdate) =>
    request<AdminUserDetail>(`/admin/users/${id}/teacher-profile`, { method: "PATCH", body: data }),

  /** A short-lived token for viewing the app as this user. */
  adminImpersonate: (id: number) => request<{ token: string }>(`/admin/users/${id}/impersonate`, { method: "POST" }),

  stopImpersonation: () => request<{ message: string }>("/impersonation/stop", { method: "POST" }),

  adminActivateOrgPlan: (id: number, months: number) =>
    request<{ id: number; plan: string; plan_until: string | null; plan_active: boolean }>(
      `/admin/orgs/${id}/plan`,
      { method: "POST", body: { months } },
    ),

  adminDeleteOrg: (id: number) =>
    request<{ message: string }>(`/admin/orgs/${id}`, { method: "DELETE" }),

  // ---- Teacher profile (own) ----
  teacherProfile: () => request<TeacherProfile>("/teacher-profile"),

  updateTeacherProfile: (data: {
    headline?: string | null;
    bio?: string | null;
    city?: string | null;
    district?: string | null;
    subjects?: string[];
    /** Free-text subjects to create; the server capitalises and slugs them. */
    new_subjects?: string[];
    grades?: string[];
    /** Like subjects and grades, sending these replaces the whole selection. */
    languages?: string[];
    dayparts?: string[];
    programs?: string[];
    /** Sending this replaces the whole rate set — a mode without a rate is withdrawn. */
    rates?: { mode: TeachingMode; price_azn: number }[];
    phone?: string | null;
    whatsapp?: string | null;
    telegram?: string | null;
    contact_email?: string | null;
    instagram?: string | null;
    facebook?: string | null;
    linkedin?: string | null;
    is_public?: boolean;
  }) => request<TeacherProfile>("/teacher-profile", { method: "PATCH", body: data }),

  /** Subject/grade/city/mode vocabulary, localised by Accept-Language. */
  /**
   * The teaching vocabulary.
   *
   * Pass fresh: true straight after creating a subject. The response carries
   * max-age=60, so an ordinary refetch is served from the browser's cache and
   * still will not contain what was just added — leaving its chip showing the
   * raw slug ("3d-modellesdirme") instead of the label.
   */
  taxonomy: (opts: { fresh?: boolean } = {}) =>
    request<Taxonomy>("/public/taxonomy", {
      auth: false,
      cache: opts.fresh ? "no-store" : undefined,
    }),

  /** Pictures for question figures (FigurePictureController). */
  uploadFigurePicture: (formData: FormData) => request<ImageFigure>("/figures/pictures", { method: "POST", formData }),
  searchFigurePictures: (q: string) =>
    request<{ id: string; title: string; preview: string; credit: NonNullable<ImageFigure["credit"]> }[]>(
      `/figures/pictures/search?q=${encodeURIComponent(q)}`,
    ),
  importFigurePicture: (id: string) => request<ImageFigure>("/figures/pictures/import", { method: "POST", body: { id } }),

  uploadAvatar: (formData: FormData) =>
    request<TeacherProfile>("/teacher-profile/avatar", { method: "POST", formData }),

  deleteAvatar: () => request<TeacherProfile>("/teacher-profile/avatar", { method: "DELETE" }),

  uploadCv: (formData: FormData) =>
    request<TeacherProfile>("/teacher-profile/cv", { method: "POST", formData }),

  deleteCv: () => request<TeacherProfile>("/teacher-profile/cv", { method: "DELETE" }),

  createCertificate: (formData: FormData) =>
    request<Certificate>("/teacher-profile/certificates", { method: "POST", formData }),

  deleteCertificate: (id: number) =>
    request<{ message: string }>(`/teacher-profile/certificates/${id}`, { method: "DELETE" }),

  createExperience: (data: Omit<WorkExperience, "id">) =>
    request<WorkExperience>("/teacher-profile/experiences", { method: "POST", body: data }),

  updateExperience: (id: number, data: Omit<WorkExperience, "id">) =>
    request<WorkExperience>(`/teacher-profile/experiences/${id}`, { method: "PATCH", body: data }),

  deleteExperience: (id: number) =>
    request<{ message: string }>(`/teacher-profile/experiences/${id}`, { method: "DELETE" }),

  // ---- Public teachers ----
  publicTeachers: (
    params: {
      q?: string;
      page?: number;
      premium?: boolean;
      subject?: string;
      grade?: string;
      language?: string;
      daypart?: string;
      program?: string;
      city?: string;
      district?: string;
      mode?: string;
      price_min?: string;
      price_max?: string;
      sort?: string;
    } = {},
  ) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === "premium") continue;
      if (value !== undefined && value !== "") search.set(key, String(value));
    }
    if (params.premium) search.set("premium", "1");
    const qs = search.toString();
    return request<Paginated<TeacherCard>>(`/public/teachers${qs ? `?${qs}` : ""}`, { auth: false });
  },

  publicTeacher: (slug: string) =>
    request<PublicTeacherProfile>(`/public/teachers/${slug}`),

  // ---- Public job board ----
  publicJobs: (params: { q?: string; subject?: string; location?: string; type?: string; page?: number } = {}) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) search.set(key, String(value));
    }
    const qs = search.toString();
    return request<Paginated<JobPost>>(`/public/jobs${qs ? `?${qs}` : ""}`, { auth: false });
  },

  publicJob: (id: number) => request<PublicJobDetail>(`/public/jobs/${id}`),

  // ---- Teacher: applications ----
  applyToJob: (jobId: number, coverMessage?: string) =>
    request<MyApplication>(`/jobs/${jobId}/apply`, {
      method: "POST",
      body: { cover_message: coverMessage || null },
    }),

  myApplications: () => request<MyApplication[]>("/my-applications"),

  withdrawApplication: (id: number) =>
    request<{ message: string }>(`/my-applications/${id}`, { method: "DELETE" }),

  // ---- Qurum (organization) space ----
  myOrgs: () => request<OrgMembership[]>("/org"),

  org: (id: number) => request<Organization>(`/org/${id}`),

  orgOverview: (id: number) => request<OrgOverview>(`/org/${id}/overview`),

  updateOrg: (
    id: number,
    data: { name?: string; about?: string | null; location?: string | null; website?: string | null },
  ) => request<Organization>(`/org/${id}`, { method: "PATCH", body: data }),

  orgMembers: (id: number) => request<OrgMember[]>(`/org/${id}/members`),

  addOrgMember: (orgId: number, email: string) =>
    request<{ id: number; name: string; email: string; status: OrgMemberStatus }>(
      `/org/${orgId}/members`,
      { method: "POST", body: { email } },
    ),

  updateOrgMember: (
    orgId: number,
    userId: number,
    changes: { org_role?: OrgRole; status?: "active" | "suspended" },
  ) =>
    request<{ message: string }>(`/org/${orgId}/members/${userId}`, {
      method: "PATCH",
      body: changes,
    }),

  removeOrgMember: (orgId: number, userId: number) =>
    request<{ message: string }>(`/org/${orgId}/members/${userId}`, { method: "DELETE" }),

  leaveOrg: (orgId: number) =>
    request<{ message: string }>(`/org/${orgId}/membership`, { method: "DELETE" }),

  regenerateOrgInvite: (orgId: number) =>
    request<{ invite_code: string }>(`/org/${orgId}/invite/regenerate`, { method: "POST" }),

  uploadOrgLogo: (orgId: number, formData: FormData) =>
    request<Organization>(`/org/${orgId}/logo`, { method: "POST", formData }),

  deleteOrgLogo: (orgId: number) =>
    request<Organization>(`/org/${orgId}/logo`, { method: "DELETE" }),

  publicOrg: (slug: string) => request<PublicOrg>(`/public/orgs/${slug}`, { auth: false }),

  orgInviteInfo: (code: string) =>
    request<{ name: string; slug: string; location: string | null; members_count: number }>(
      `/org-invites/${code}`,
      { auth: false },
    ),

  joinOrgInvite: (code: string) =>
    request<{
      organization: { id: number; name: string; slug: string };
      status: OrgMemberStatus;
      message: string;
    }>(`/org-invites/${code}/join`, { method: "POST" }),

  // ---- Qurum: job posts ----
  orgJobs: (orgId: number) => request<JobPost[]>(`/org/${orgId}/jobs`),

  createJob: (orgId: number, data: Partial<JobPost>) =>
    request<JobPost>(`/org/${orgId}/jobs`, { method: "POST", body: data }),

  updateJob: (orgId: number, id: number, data: Partial<JobPost>) =>
    request<JobPost>(`/org/${orgId}/jobs/${id}`, { method: "PATCH", body: data }),

  deleteJob: (orgId: number, id: number) =>
    request<{ message: string }>(`/org/${orgId}/jobs/${id}`, { method: "DELETE" }),

  jobApplicants: (orgId: number, id: number) =>
    request<{ post: JobPost; applications: Applicant[] }>(`/org/${orgId}/jobs/${id}/applications`),

  setApplicationStatus: (orgId: number, jobId: number, applicationId: number, status: ApplicationStatus) =>
    request<Applicant>(`/org/${orgId}/jobs/${jobId}/applications/${applicationId}`, {
      method: "PATCH",
      body: { status },
    }),

  // ---- Teacher: AI materials ----
  materials: () => request<Material[]>("/materials"),

  createMaterial: (formData: FormData) =>
    request<Material>("/materials", { method: "POST", formData }),

  material: (id: number) => request<MaterialDetail>(`/materials/${id}`),

  updateMaterial: (id: number, data: { title?: string; content?: string | null }) =>
    request<Material>(`/materials/${id}`, { method: "PATCH", body: data }),

  deleteMaterial: (id: number) =>
    request<{ message: string }>(`/materials/${id}`, { method: "DELETE" }),

  shareMaterial: (id: number, organizationId: number | null) =>
    request<Material>(`/materials/${id}/share`, {
      method: "PATCH",
      body: { organization_id: organizationId },
    }),

  shareMaterialClasses: (id: number, classroomIds: number[]) =>
    request<Material>(`/materials/${id}/classes`, {
      method: "PATCH",
      body: { classroom_ids: classroomIds },
    }),

  studentMaterials: () => request<StudentMaterial[]>("/student/materials"),

  studentMaterial: (id: number) =>
    request<{
      id: number;
      title: string;
      kind: MaterialKind;
      language: string;
      teacher: string | null;
      content_html: string;
      created_at: string;
    }>(`/student/materials/${id}`),

  shareResource: (id: number, organizationId: number | null) =>
    request<Resource>(`/resources/${id}/share`, {
      method: "PATCH",
      body: { organization_id: organizationId },
    }),

  orgLibrary: (orgId: number) => request<OrgLibrary>(`/org/${orgId}/library`),

  orgLibraryMaterial: (orgId: number, materialId: number) =>
    request<{
      id: number;
      title: string;
      kind: MaterialKind;
      language: string;
      shared_by: string | null;
      content_html: string;
      created_at: string;
    }>(`/org/${orgId}/library/materials/${materialId}`),

  // ---- Teacher: classes ----
  classrooms: () => request<Classroom[]>("/classrooms"),

  createClassroom: (data: { name: string; subject?: string | null }) =>
    request<Classroom>("/classrooms", { method: "POST", body: data }),

  classroom: (id: number) => request<ClassroomDetail>(`/classrooms/${id}`),

  updateClassroom: (id: number, data: { name?: string; subject?: string | null }) =>
    request<Classroom>(`/classrooms/${id}`, { method: "PATCH", body: data }),

  deleteClassroom: (id: number) =>
    request<{ message: string }>(`/classrooms/${id}`, { method: "DELETE" }),

  addClassStudent: (
    classId: number,
    data: { roster_student_id?: number; name?: string; email?: string | null },
  ) =>
    request<{ id: number; name: string; email: string | null; linked: boolean }>(
      `/classrooms/${classId}/students`,
      { method: "POST", body: data },
    ),

  removeClassStudent: (classId: number, rosterStudentId: number) =>
    request<{ message: string }>(`/classrooms/${classId}/students/${rosterStudentId}`, {
      method: "DELETE",
    }),

  regenerateClassCode: (classId: number) =>
    request<{ join_code: string }>(`/classrooms/${classId}/code/regenerate`, { method: "POST" }),

  classInviteInfo: (code: string) =>
    request<{ name: string; subject: string | null; teacher: string }>(`/class-invites/${code}`, {
      auth: false,
    }),

  joinClass: (code: string) =>
    request<{ classroom: { id: number; name: string; teacher: string }; message: string }>(
      `/class-invites/${code}/join`,
      { method: "POST" },
    ),

  studentClasses: () => request<StudentClass[]>("/student/classes"),

  // ---- Teacher: roster + calendar ----
  roster: () => request<RosterStudent[]>("/roster"),

  createRosterStudent: (data: { name: string; email?: string | null; phone?: string | null; notes?: string | null }) =>
    request<RosterStudent>("/roster", { method: "POST", body: data }),

  updateRosterStudent: (id: number, data: { name: string; email?: string | null; phone?: string | null; notes?: string | null }) =>
    request<RosterStudent>(`/roster/${id}`, { method: "PATCH", body: data }),

  deleteRosterStudent: (id: number) =>
    request<{ message: string }>(`/roster/${id}`, { method: "DELETE" }),

  lessons: (from: string, to: string) =>
    request<LessonOccurrence[]>(`/lessons?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  studentLessons: (from: string, to: string) =>
    request<LessonOccurrence[]>(
      `/student/lessons?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),

  createLesson: (data: Partial<Lesson>) =>
    request<Lesson>("/lessons", { method: "POST", body: data }),

  updateLesson: (id: number, data: Partial<Lesson>) =>
    request<Lesson>(`/lessons/${id}`, { method: "PATCH", body: data }),

  deleteLesson: (id: number) =>
    request<{ message: string }>(`/lessons/${id}`, { method: "DELETE" }),

  // ---- Teacher dashboard + premium ----
  teacherOverview: () => request<TeacherOverview>("/teacher/overview"),

  foundingSpots: () => request<FoundingSpots>("/public/founding-spots"),

  activatePremium: () =>
    request<{ premium: PremiumState }>("/premium/activate", { method: "POST" }),

  // ---- Student dashboard ----
  studentOverview: () =>
    request<{
      lessons: {
        title: string;
        teacher: string;
        starts_at: string;
        ends_at: string;
        recurs_weekly: boolean;
      }[];
      submissions: {
        id: number;
        quiz_title: string | null;
        score: number;
        max_score: number;
        submitted_at: string;
      }[];
    }>("/student/overview"),
};

/** Absolute URL for a public qurum logo (plain <img src>). */
export function publicOrgLogoUrl(slug: string): string {
  return `${API_URL}/public/orgs/${slug}/logo`;
}

/** Absolute URL for a public profile file (avatar images use plain <img src>). */
/** A question picture's public address (content-hashed, cached for good). */
export function figurePictureUrl(file: string): string {
  return `${API_URL}/public/figures/${file}`;
}

/** A user's profile photo for <Avatar src>, null without one (initials then). */
export function avatarSrc(slug: string | null | undefined): string | null {
  return slug ? publicTeacherFileUrl(slug, "avatar") : null;
}

export function publicTeacherFileUrl(slug: string, kind: "avatar" | "cv" | { certificate: number }): string {
  if (typeof kind === "object") return `${API_URL}/public/teachers/${slug}/certificates/${kind.certificate}`;
  return `${API_URL}/public/teachers/${slug}/${kind}`;
}

/** Download a public profile file, sending the token so owners can preview. */
export function downloadPublicTeacherFile(
  slug: string,
  kind: "cv" | { certificate: number },
  filename: string,
) {
  const path =
    typeof kind === "object"
      ? `/public/teachers/${slug}/certificates/${kind.certificate}`
      : `/public/teachers/${slug}/cv`;
  return downloadFromUrl(path, filename, filename);
}

async function downloadFromUrl(path: string, filename: string, errLabel: string) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new ApiError(`Could not download ${errLabel}`, res.status);
  // Phones get the Share sheet (Save to Files, WhatsApp…); desktops a download.
  await saveBlob(await res.blob(), filename);
}

/** A page of a photographed paper, for the teacher to look at: an object URL. */
export async function photoPage(checkId: number, paperId: number, page: number): Promise<string> {
  const token = getToken();
  const res = await fetch(`${API_URL}/photo-checks/${checkId}/papers/${paperId}/pages/${page}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new ApiError("Could not load the page", res.status);
  return URL.createObjectURL(await res.blob());
}

/** An uploaded resource (or, with thumb, a small preview of an image), as an object URL. */
export async function resourceFileUrl(id: number, thumb = false): Promise<string> {
  const token = getToken();
  const res = await fetch(`${API_URL}/resources/${id}/file${thumb ? "?thumb=1" : ""}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new ApiError("Could not load the file", res.status);
  return URL.createObjectURL(await res.blob());
}

/** An uploaded resource, saved or shared (phones get the Share sheet). */
export function downloadResource(id: number, filename: string) {
  return downloadFromUrl(`/resources/${id}/file`, filename, filename);
}

/** A quiz's results as an Excel file. */
export function downloadQuizExcel(id: number, filename: string) {
  return downloadFromUrl(`/quizzes/${id}/export`, filename, "Excel");
}

export function downloadExport(
  id: number,
  format: "pdf" | "docx",
  kind: "test" | "answers",
  filename: string,
) {
  return downloadFromUrl(`/question-sets/${id}/${format}/${kind}`, filename, format.toUpperCase());
}

export function downloadGroupZip(group: string, format: "pdf" | "docx", filename: string) {
  return downloadFromUrl(`/groups/${group}/download/${format}`, filename, "ZIP");
}

export function downloadMaterialExport(id: number, format: "pdf" | "docx", filename: string) {
  return downloadFromUrl(`/materials/${id}/${format}`, filename, format.toUpperCase());
}
