const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const TOKEN_KEY = "fa_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// The UI language (persisted by lib/i18n) — sent as Accept-Language so the API
// localizes validation/error messages to match.
function currentLang(): string {
  if (typeof window === "undefined") return "az";
  return localStorage.getItem("fa_lang") || "az";
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;
  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, formData, auth = true } = options;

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

  const res = await fetch(`${API_URL}${path}`, { method, headers, body: payload });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      data.message || `Request failed (${res.status})`,
      res.status,
      data.errors,
    );
  }

  return data as T;
}

// ---- Types ----
export type User = {
  id: number;
  name: string;
  email: string;
  school?: string | null;
  credits: number;
  is_admin: boolean;
};

export type Question = {
  id?: number;
  type: "mcq" | "open";
  position?: number;
  prompt: string;
  options: string[];
  answer: string;
  explanation?: string | null;
  points: number;
};

export type QuestionSet = {
  id: number;
  group_id: string | null;
  variant_number: number;
  title: string;
  language: string;
  instructions?: string | null;
  num_mcq: number;
  num_open: number;
  status: "processing" | "completed" | "failed" | string;
  error_message?: string | null;
  credits_spent: number;
  model_used?: string | null;
  questions_count?: number;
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
  title: string | null;
  kind: "file" | "url";
  source_url: string | null;
  original_name: string;
  mime_type: string;
  size: number;
  is_global: boolean;
  created_at: string;
};

export type Quiz = {
  id: number;
  group_id: string;
  title: string;
  code: string;
  is_open: boolean;
  expires_at: string | null;
  submissions_count?: number;
  submissions?: QuizSubmission[];
  created_at: string;
};

export type SubmissionQuestion = {
  id: number;
  type: "mcq" | "open";
  prompt: string;
  options: string[];
  points: number;
  correct_index: number | null;
  correct_answer: string;
  explanation: string | null;
  student_index: number | null;
  student_text: string | null;
  is_correct: boolean | null;
  awarded: number | null;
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
};

export type PublicQuestion = {
  id: number;
  type: "mcq" | "open";
  prompt: string;
  options: string[];
  points: number;
};

// ---- Endpoints ----
export const api = {
  register: (data: {
    name: string;
    email: string;
    school?: string | null;
    password: string;
    password_confirmation: string;
  }) => request<{ user: User; token: string }>("/register", { method: "POST", body: data, auth: false }),

  login: (data: { email: string; password: string }) =>
    request<{ user: User; token: string }>("/login", { method: "POST", body: data, auth: false }),

  me: () => request<User>("/me"),

  updateProfile: (data: {
    name: string;
    school?: string | null;
    password?: string;
    password_confirmation?: string;
    current_password?: string;
  }) => request<User>("/profile", { method: "PATCH", body: data }),

  logout: () => request<{ message: string }>("/logout", { method: "POST" }),

  credits: () => request<{ credits: number; transactions: CreditTransaction[] }>("/credits"),

  topupCredits: (amount: number) =>
    request<{ credits: number }>("/credits/topup", { method: "POST", body: { amount } }),

  listResources: () => request<Resource[]>("/resources"),

  createResource: (formData: FormData) =>
    request<Resource>("/resources", { method: "POST", formData }),

  deleteResource: (id: number) =>
    request<{ message: string }>(`/resources/${id}`, { method: "DELETE" }),

  listSets: () => request<QuestionSet[]>("/question-sets"),

  getSet: (id: number) => request<QuestionSet>(`/question-sets/${id}`),

  createSet: (formData: FormData) =>
    request<{ group_id: string; variants: QuestionSet[] }>("/question-sets", {
      method: "POST",
      formData,
    }),

  updateSet: (id: number, data: { title?: string; language?: string; questions: Question[] }) =>
    request<QuestionSet>(`/question-sets/${id}`, { method: "PUT", body: data }),

  deleteSet: (id: number) =>
    request<{ message: string }>(`/question-sets/${id}`, { method: "DELETE" }),

  // ---- Quizzes (teacher) ----
  shareGroup: (group: string, expiry?: { minutes?: number | null; at?: string | null }) =>
    request<Quiz>(`/groups/${group}/share`, {
      method: "POST",
      body: { expires_in_minutes: expiry?.minutes ?? null, expires_at: expiry?.at ?? null },
    }),

  listQuizzes: () => request<Quiz[]>("/quizzes"),

  quizResults: (id: number) => request<Quiz>(`/quizzes/${id}`),

  quizSubmission: (quizId: number, submissionId: number) =>
    request<SubmissionDetail>(`/quizzes/${quizId}/submissions/${submissionId}`),

  gradeSubmission: (quizId: number, submissionId: number, grades: Record<number, number>) =>
    request<{ grades: Record<number, number>; total: number; total_max: number; fully_graded: boolean }>(
      `/quizzes/${quizId}/submissions/${submissionId}`,
      { method: "PATCH", body: { grades } },
    ),

  toggleQuiz: (id: number, is_open: boolean) =>
    request<Quiz>(`/quizzes/${id}`, { method: "PATCH", body: { is_open } }),

  deleteQuiz: (id: number) => request<{ message: string }>(`/quizzes/${id}`, { method: "DELETE" }),

  // ---- Quiz (public, no auth) — /quiz/{id} + password ----
  quizInfo: (id: number) =>
    request<{ title: string; open: boolean; expired: boolean }>(`/public/quiz/${id}`, { auth: false }),

  quizStart: (id: number, name: string, password: string) =>
    request<{ token: string; title: string; questions: PublicQuestion[] }>(
      `/public/quiz/${id}/start`,
      { method: "POST", body: { name, password }, auth: false },
    ),

  quizSubmit: (id: number, token: string, answers: Record<number, number | string>) =>
    request<{ score: number; max_score: number }>(`/public/quiz/${id}/submit`, {
      method: "POST",
      body: { token, answers },
      auth: false,
    }),

  // ---- Admin ----
  adminStats: () =>
    request<{ users: number; sets: number; global_resources: number }>("/admin/stats"),

  adminResources: () => request<Resource[]>("/admin/resources"),

  adminCreateResource: (formData: FormData) =>
    request<Resource>("/admin/resources", { method: "POST", formData }),

  adminDeleteResource: (id: number) =>
    request<{ message: string }>(`/admin/resources/${id}`, { method: "DELETE" }),
};

async function downloadFromUrl(path: string, filename: string, errLabel: string) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new ApiError(`Could not download ${errLabel}`, res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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
