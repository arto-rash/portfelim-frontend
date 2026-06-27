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

  const headers: Record<string, string> = { Accept: "application/json" };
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
export type User = { id: number; name: string; email: string; credits: number };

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
  title: string;
  language: string;
  instructions?: string | null;
  num_mcq: number;
  num_open: number;
  status: string;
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

// ---- Endpoints ----
export const api = {
  register: (data: { name: string; email: string; password: string; password_confirmation: string }) =>
    request<{ user: User; token: string }>("/register", { method: "POST", body: data, auth: false }),

  login: (data: { email: string; password: string }) =>
    request<{ user: User; token: string }>("/login", { method: "POST", body: data, auth: false }),

  me: () => request<User>("/me"),

  logout: () => request<{ message: string }>("/logout", { method: "POST" }),

  credits: () => request<{ credits: number; transactions: CreditTransaction[] }>("/credits"),

  listSets: () => request<QuestionSet[]>("/question-sets"),

  getSet: (id: number) => request<QuestionSet>(`/question-sets/${id}`),

  createSet: (formData: FormData) =>
    request<QuestionSet>("/question-sets", { method: "POST", formData }),

  updateSet: (id: number, data: { title?: string; language?: string; questions: Question[] }) =>
    request<QuestionSet>(`/question-sets/${id}`, { method: "PUT", body: data }),

  deleteSet: (id: number) =>
    request<{ message: string }>(`/question-sets/${id}`, { method: "DELETE" }),
};

export async function downloadPdf(id: number, kind: "test" | "answers", filename: string) {
  const token = getToken();
  const res = await fetch(`${API_URL}/question-sets/${id}/pdf/${kind}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new ApiError("Could not download PDF", res.status);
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
