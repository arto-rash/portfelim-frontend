"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { RequireAuth } from "@/components/RequireAuth";

const LANGUAGES = ["English", "Azerbaijani", "Turkish", "Russian", "Arabic", "French", "German", "Spanish"];

function NewExam() {
  const router = useRouter();
  const { user, refresh } = useAuth();

  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("English");
  const [numMcq, setNumMcq] = useState(5);
  const [numOpen, setNumOpen] = useState(3);
  const [instructions, setInstructions] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cost = Math.max(1, numMcq + numOpen);
  const notEnough = (user?.credits ?? 0) < cost;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (numMcq + numOpen < 1) {
      setError("Request at least one question.");
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("language", language);
      fd.append("num_mcq", String(numMcq));
      fd.append("num_open", String(numOpen));
      if (instructions) fd.append("instructions", instructions);
      files.forEach((f) => fd.append("files[]", f));

      const set = await api.createSet(fd);
      await refresh();
      router.push(`/sets/${set.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setError(Object.values(err.errors).flat().join(" "));
      } else {
        setError(err instanceof ApiError ? err.message : "Generation failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">New exam</h1>
      <p className="mt-1 text-sm text-slate-500">
        Upload your material, choose how many questions you want, and the AI will draft an editable exam.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

        <div>
          <label className="block text-sm font-medium text-slate-700">Exam title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Biology — Chapter 4 Quiz"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Test language</label>
          <input
            type="text"
            list="languages"
            required
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
          <datalist id="languages">
            {LANGUAGES.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Multiple-choice questions</label>
            <input
              type="number"
              min={0}
              max={50}
              value={numMcq}
              onChange={(e) => setNumMcq(Math.max(0, Number(e.target.value)))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Open questions</label>
            <input
              type="number"
              min={0}
              max={50}
              value={numOpen}
              onChange={(e) => setNumOpen(Math.max(0, Number(e.target.value)))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Teaching material <span className="font-normal text-slate-400">(images or PDF)</span>
          </label>
          <input
            type="file"
            multiple
            accept="image/*,application/pdf"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className="mt-1 w-full rounded-lg border border-dashed border-slate-300 px-3 py-6 text-sm text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-indigo-700"
          />
          {files.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-slate-500">
              {files.map((f, i) => (
                <li key={i}>📎 {f.name}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Extra instructions <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={3}
            placeholder="e.g. Focus on chapter 4, target 9th-grade level, mix easy and hard questions."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-sm">
          <span className="text-slate-600">
            Cost: <strong>{cost} credit{cost === 1 ? "" : "s"}</strong> · You have {user?.credits ?? 0}
          </span>
          {notEnough && <span className="text-red-600">Not enough credits</span>}
        </div>

        <button
          type="submit"
          disabled={submitting || notEnough}
          className="w-full rounded-lg bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? "AI is reading your material… this can take up to a minute" : "Generate exam"}
        </button>
      </form>
    </div>
  );
}

export default function NewExamPage() {
  return (
    <RequireAuth>
      <NewExam />
    </RequireAuth>
  );
}
