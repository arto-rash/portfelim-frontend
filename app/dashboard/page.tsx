"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type QuestionSet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { RequireAuth } from "@/components/RequireAuth";

function Dashboard() {
  const { user } = useAuth();
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSets(await api.listSets());
    } catch {
      setError("Could not load your exams.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete(id: number) {
    if (!confirm("Delete this exam? This cannot be undone.")) return;
    await api.deleteSet(id);
    setSets((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Your exams</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.credits ?? 0} credits remaining
          </p>
        </div>
        <Link
          href="/new"
          className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
        >
          + New exam
        </Link>
      </div>

      {loading ? (
        <p className="mt-10 text-slate-400">Loading…</p>
      ) : error ? (
        <p className="mt-10 text-red-600">{error}</p>
      ) : sets.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-slate-600">You haven&apos;t created any exams yet.</p>
          <Link
            href="/new"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            Create your first exam
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sets.map((set) => (
            <div key={set.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
              <Link href={`/sets/${set.id}`} className="font-semibold text-slate-900 hover:text-indigo-600">
                {set.title}
              </Link>
              <p className="mt-1 text-sm text-slate-500">
                {set.language} • {set.questions_count ?? set.num_mcq + set.num_open} questions
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {set.num_mcq} MCQ · {set.num_open} open · {set.credits_spent} credits
              </p>
              <div className="mt-4 flex items-center gap-3 text-sm">
                <Link href={`/sets/${set.id}`} className="font-medium text-indigo-600 hover:underline">
                  Open & edit
                </Link>
                <button
                  onClick={() => handleDelete(set.id)}
                  className="text-slate-400 hover:text-red-600"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  );
}
