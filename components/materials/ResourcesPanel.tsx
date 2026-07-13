"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { api, ApiError, type Resource } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { useOrg } from "@/lib/org";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/components/ConfirmProvider";
import { FileInput } from "@/components/ui/FileInput";

function kindIcon(r: Resource): string {
  if (r.kind === "url") return "🔗";
  if (r.mime_type.startsWith("image/")) return "🖼️";
  if (r.mime_type === "application/pdf") return "📄";
  if (r.original_name.endsWith(".pptx")) return "📊";
  if (r.original_name.endsWith(".docx")) return "📝";
  return "📎";
}

/** Uploaded resources library (was the /resources page, now a Materials tab). */
export function ResourcesPanel() {
  const { user } = useAuth();
  const { t } = useI18n();
  const confirm = useConfirm();
  const [items, setItems] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const { org: membership } = useOrg();

  const load = useCallback(async () => {
    try {
      setItems(await api.listResources());
    } catch {
      setError("Could not load your resources.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function uploadFiles(files: File[]) {
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        await api.createResource(fd);
      }
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function addUrl() {
    if (!url.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("url", url.trim());
      await api.createResource(fd);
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
    await api.deleteResource(id);
    setItems((prev) => prev.filter((r) => r.id !== id));
  }

  async function toggleShare(r: Resource) {
    if (!membership) return;
    const updated = await api.shareResource(r.id, r.organization_id ? null : membership.id);
    setItems((prev) => prev.map((x) => (x.id === r.id ? { ...x, organization_id: updated.organization_id } : x)));
  }

  return (
    <div className="py-6">
      <p className="text-sm text-ink-muted">{t("resources_sub")}</p>

      {error && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <label className="block text-sm font-medium text-ink-secondary">{t("upload_files")}</label>
          <div className="mt-2">
            <FileInput
              multiple
              accept="image/*,application/pdf,.docx,.pptx"
              disabled={busy}
              label={t("choose_files")}
              onFiles={uploadFiles}
            />
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <label className="block text-sm font-medium text-ink-secondary">{t("add_webpage")}</label>
          <div className="mt-2 flex gap-2">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://en.wikipedia.org/wiki/Photosynthesis"
              className="flex-1 rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
            <button
              onClick={addUrl}
              disabled={busy || !url.trim()}
              className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {t("add_btn")}
            </button>
          </div>
        </div>
      </div>

      {busy && <p className="mt-3 text-sm text-ink-muted">{t("processing")}</p>}

      <div className="mt-6">
        {loading ? (
          <p className="text-ink-muted">{t("loading")}</p>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong bg-surface p-10 text-center text-ink-muted">
            {t("no_resources")}
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {items.map((r) => {
              const isMine = r.user_id === user?.id;
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="text-xl">{kindIcon(r)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{r.title || r.original_name}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {r.kind === "url" ? r.source_url : r.original_name}
                      {r.shared_by ? ` · ${t("shared_by_label")} ${r.shared_by}` : ""}
                    </p>
                  </div>
                  {r.is_global && (
                    <span className="rounded-full bg-warning-bg px-2 py-0.5 text-xs font-medium text-warning">
                      {t("shared_badge")}
                    </span>
                  )}
                  {FEATURES.orgs && membership && isMine && (
                    <button
                      onClick={() => toggleShare(r)}
                      className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${
                        r.organization_id
                          ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
                          : "bg-surface-subtle text-ink-muted hover:bg-surface-muted"
                      }`}
                      title={t("share_to_org_hint")}
                    >
                      <Building2 size={11} />
                      {r.organization_id ? t("shared_to_org") : t("share_to_org")}
                    </button>
                  )}
                  {isMine && (
                    <button onClick={() => remove(r.id)} className="text-sm text-ink-muted hover:text-danger">
                      {t("delete")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
