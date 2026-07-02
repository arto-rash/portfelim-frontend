"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen } from "lucide-react";
import { api, ApiError, type Resource } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { useConfirm } from "@/components/ConfirmProvider";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

function kindIcon(r: Resource): string {
  if (r.kind === "url") return "🔗";
  if (r.mime_type.startsWith("image/")) return "🖼️";
  if (r.mime_type === "application/pdf") return "📄";
  if (r.original_name.endsWith(".pptx")) return "📊";
  if (r.original_name.endsWith(".docx")) return "📝";
  return "📎";
}

function AdminResources() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Resource[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await api.adminResources());
    } catch {
      setError("Could not load resources.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
    setItems((prev) => (prev ? prev.filter((r) => r.id !== id) : prev));
  }

  return (
    <FadeIn className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("shared_library")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("admin_sub")}</p>

      {error && <div className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Card>
          <Field label={t("upload_files")}>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/*,application/pdf,.docx,.pptx"
              disabled={busy}
              onChange={(e) => uploadFiles(e.target.files)}
              className="mt-2 w-full text-sm text-ink-muted file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-brand-700"
            />
          </Field>
        </Card>
        <Card>
          <Field label={t("add_webpage")}>
            <div className="mt-1 flex gap-2">
              <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="mt-0" />
              <Button onClick={addUrl} loading={busy} disabled={!url.trim()}>
                {t("add_btn")}
              </Button>
            </div>
          </Field>
        </Card>
      </div>

      {busy && <p className="mt-3 text-sm text-ink-muted">{t("processing")}</p>}

      <div className="mt-6">
        {!items ? (
          <SkeletonRows rows={4} />
        ) : items.length === 0 ? (
          <EmptyState icon={FolderOpen} title={t("no_shared")} />
        ) : (
          <ul className="divide-y divide-line rounded-[--radius-card] border border-line bg-surface">
            {items.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                <span className="text-xl">{kindIcon(r)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{r.title || r.original_name}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {r.kind === "url" ? r.source_url : r.original_name}
                  </p>
                </div>
                <button onClick={() => remove(r.id)} className="text-sm text-ink-muted transition-colors hover:text-danger">
                  {t("delete")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FadeIn>
  );
}

export default function AdminResourcesPage() {
  return (
    <RequireAdmin>
      <AdminResources />
    </RequireAdmin>
  );
}
