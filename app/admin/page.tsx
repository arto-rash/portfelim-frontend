"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError, type Resource } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { RequireAuth } from "@/components/RequireAuth";
import { useConfirm } from "@/components/ConfirmProvider";

type Stats = { users: number; sets: number; global_resources: number };

function kindIcon(r: Resource): string {
  if (r.kind === "url") return "🔗";
  if (r.mime_type.startsWith("image/")) return "🖼️";
  if (r.mime_type === "application/pdf") return "📄";
  if (r.original_name.endsWith(".pptx")) return "📊";
  if (r.original_name.endsWith(".docx")) return "📝";
  return "📎";
}

function AdminPanel() {
  const { user } = useAuth();
  const { t } = useI18n();
  const confirm = useConfirm();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [items, setItems] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user && !user.is_admin) router.replace("/dashboard");
  }, [user, router]);

  const load = useCallback(async () => {
    try {
      const [s, r] = await Promise.all([api.adminStats(), api.adminResources()]);
      setStats(s);
      setItems(r);
    } catch {
      setError("Could not load admin data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.is_admin) load();
  }, [user, load]);

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        await api.adminCreateResource(fd);
      }
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function addUrl() {
    if (!url.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("url", url.trim());
      await api.adminCreateResource(fd);
      setUrl("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add that URL.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!(await confirm({ message: t("confirm_delete"), confirmLabel: t("delete"), danger: true }))) return;
    await api.adminDeleteResource(id);
    setItems((prev) => prev.filter((r) => r.id !== id));
  }

  if (user && !user.is_admin) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{t("nav_admin")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("admin_sub")}</p>

      {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {stats && (
        <div className="mt-6 grid grid-cols-3 gap-4">
          <Stat label={t("stat_teachers")} value={stats.users} />
          <Stat label={t("stat_exams")} value={stats.sets} />
          <Stat label={t("stat_shared")} value={stats.global_resources} />
        </div>
      )}

      <h2 className="mt-8 text-lg font-semibold text-slate-900">{t("shared_library")}</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <label className="block text-sm font-medium text-slate-700">{t("upload_files")}</label>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/*,application/pdf,.docx,.pptx"
            disabled={busy}
            onChange={(e) => uploadFiles(e.target.files)}
            className="mt-2 w-full text-sm text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-indigo-700"
          />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <label className="block text-sm font-medium text-slate-700">{t("add_webpage")}</label>
          <div className="mt-2 flex gap-2">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
              onClick={addUrl}
              disabled={busy || !url.trim()}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {t("add_btn")}
            </button>
          </div>
        </div>
      </div>

      {busy && <p className="mt-3 text-sm text-slate-400">{t("processing")}</p>}

      <div className="mt-6">
        {loading ? (
          <p className="text-slate-400">{t("loading")}</p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
            {t("no_shared")}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {items.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="text-xl">{kindIcon(r)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{r.title || r.original_name}</p>
                  <p className="truncate text-xs text-slate-400">
                    {r.kind === "url" ? r.source_url : r.original_name}
                  </p>
                </div>
                <button onClick={() => remove(r.id)} className="text-sm text-slate-400 hover:text-red-600">
                  {t("delete")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-center">
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

export default function AdminPage() {
  return (
    <RequireAuth>
      <AdminPanel />
    </RequireAuth>
  );
}
