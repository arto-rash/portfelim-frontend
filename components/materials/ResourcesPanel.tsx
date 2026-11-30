"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Download, Trash2 } from "lucide-react";
import { api, ApiError, downloadResource, resourceFileUrl, type Resource } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { useOrg } from "@/lib/org";
import { useI18n } from "@/lib/i18n";
import { useConfirm } from "@/components/ConfirmProvider";
import { FileInput } from "@/components/ui/FileInput";
import { Modal } from "@/components/ui/Modal";

function kindIcon(r: Resource): string {
  if (r.kind === "url") return "🔗";
  if (r.mime_type.startsWith("image/")) return "🖼️";
  if (r.mime_type === "application/pdf") return "📄";
  if (r.original_name.endsWith(".pptx")) return "📊";
  if (r.original_name.endsWith(".docx")) return "📝";
  return "📎";
}

const isImage = (r: Resource) => r.kind === "file" && r.mime_type.startsWith("image/");

/** A small preview of an uploaded picture, else the kind's icon. */
function Thumb({ r }: { r: Resource }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!isImage(r)) return;
    let url: string | null = null;
    let live = true;
    resourceFileUrl(r.id, true)
      .then((u) => {
        url = u;
        if (live) setSrc(u);
        else URL.revokeObjectURL(u);
      })
      .catch(() => {});
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [r]);

  return (
    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-subtle text-xl">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-12 w-12 object-cover" />
      ) : (
        kindIcon(r)
      )}
    </span>
  );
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
  const [viewing, setViewing] = useState<{ r: Resource; src: string | null } | null>(null);

  // A picture opens right here; a link in a new tab; other files (PDF,
  // Word, PowerPoint) are saved or shared, and the phone opens them.
  async function open(r: Resource) {
    setError(null);
    if (r.kind === "url") {
      if (r.source_url) window.open(r.source_url, "_blank", "noopener");
      return;
    }
    if (isImage(r)) {
      setViewing({ r, src: null });
      try {
        const src = await resourceFileUrl(r.id);
        setViewing((v) => (v?.r.id === r.id ? { r, src } : v));
      } catch {
        setViewing(null);
        setError(t("res_open_failed"));
      }
      return;
    }
    try {
      await downloadResource(r.id, r.original_name);
    } catch {
      setError(t("res_open_failed"));
    }
  }

  function closeViewer() {
    if (viewing?.src) URL.revokeObjectURL(viewing.src);
    setViewing(null);
  }

  const load = useCallback(async () => {
    try {
      setItems(await api.listResources());
    } catch {
      setError(t("load_failed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    // Deferred, as on the onboarding page: setState straight from an effect
    // body is what the react-hooks lint rule forbids.
    queueMicrotask(() => void load());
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
                <li key={r.id} className="flex items-center gap-2 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => open(r)}
                    className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-lg px-1 text-left hover:bg-surface-subtle"
                  >
                    <Thumb r={r} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{r.title || r.original_name}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {[
                          r.kind === "url" ? r.source_url : r.original_name !== (r.title || r.original_name) ? r.original_name : null,
                          r.kind === "file" ? fileSize(r.size) : null,
                          r.shared_by ? `${t("shared_by_label")} ${r.shared_by}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </button>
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
                    <button
                      onClick={() => remove(r.id)}
                      aria-label={t("delete")}
                      title={t("delete")}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-danger-bg hover:text-danger"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {items.length > 0 && <p className="mt-2 text-xs text-ink-muted">{t("res_open_hint")}</p>}
      </div>

      <Modal open={viewing !== null} onClose={closeViewer} title={viewing?.r.title || viewing?.r.original_name} size="xl">
        {viewing && (
          <div>
            {viewing.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={viewing.src} alt={viewing.r.title ?? ""} className="mx-auto max-h-[65vh] w-auto rounded-lg object-contain" />
            ) : (
              <p className="py-16 text-center text-sm text-ink-muted">{t("loading")}</p>
            )}
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => downloadResource(viewing.r.id, viewing.r.original_name).catch(() => setError(t("res_open_failed")))}
                className="flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <Download size={16} />
                {t("res_save")}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function fileSize(bytes: number): string {
  if (!bytes) return "";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
