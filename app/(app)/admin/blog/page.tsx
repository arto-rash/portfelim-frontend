"use client";

import { useEffect, useState } from "react";
import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import {
  api,
  ApiError,
  type BlogPost,
  type BlogPostSummary,
} from "@/lib/api";
import { fmtBakuDate } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { RichField } from "@/components/RichField";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Switch } from "@/components/ui/Switch";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/**
 * Blog authoring. One page, two states: the list, and the editor over one
 * post. The editor reuses RichField — the same TipTap editor teachers already
 * write exam questions in — so the blog gets headings, lists, tables and
 * links without a second editor to maintain.
 */
function AdminBlogPage() {
  const { t, lang } = useI18n();

  const [posts, setPosts] = useState<BlogPostSummary[] | null>(null);
  const [editing, setEditing] = useState<Partial<BlogPost> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const { posts: list } = await api.adminPosts();
    setPosts(list);
  }

  useEffect(() => {
    // Microtask hop so the effect body itself never sets state synchronously
    // — same pattern as the directory page's fetch effect.
    let alive = true;
    queueMicrotask(() => {
      if (!alive) return;
      refresh().catch(() => {
        if (alive) setPosts([]);
      });
    });

    return () => {
      alive = false;
    };
  }, []);

  async function open(id: number) {
    const { post } = await api.adminPost(id);
    setEditing(post);
  }

  async function save() {
    if (!editing?.title?.trim() || !editing.body?.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        title: editing.title.trim(),
        excerpt: editing.excerpt?.trim() || null,
        body: editing.body,
        published: editing.published_at != null,
      };
      if (editing.id) {
        await api.adminUpdatePost(editing.id, payload);
      } else {
        await api.adminCreatePost(payload);
      }
      setEditing(null);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm(t("blog_delete_confirm"))) return;
    await api.adminDeletePost(id);
    setEditing(null);
    await refresh();
  }

  if (editing) {
    return (
      <FadeIn className="mx-auto max-w-3xl px-4 py-8">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            {editing.id ? t("blog_edit_title") : t("blog_new_title")}
          </h1>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="text-sm font-medium text-ink-muted hover:text-ink"
          >
            {t("cancel")}
          </button>
        </div>

        <div className="mt-6 space-y-5">
          {error && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
          )}

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{t("blog_field_title")}</span>
            <input
              type="text"
              value={editing.title ?? ""}
              onChange={(e) => setEditing((p) => ({ ...p, title: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">{t("blog_field_excerpt")}</span>
            <textarea
              value={editing.excerpt ?? ""}
              onChange={(e) => setEditing((p) => ({ ...p, excerpt: e.target.value }))}
              rows={2}
              maxLength={500}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
            <span className="mt-1 block text-xs text-ink-muted">{t("blog_field_excerpt_hint")}</span>
          </label>

          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">{t("blog_field_body")}</span>
            <RichField
              value={editing.body ?? ""}
              onChange={(v) => setEditing((p) => ({ ...p, body: v }))}
              rows={16}
            />
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-line pt-5">
            <Switch
              checked={editing.published_at != null}
              onChange={(on) =>
                setEditing((p) => ({ ...p, published_at: on ? new Date().toISOString() : null }))
              }
              label={t("blog_published_toggle")}
            />
            <div className="flex items-center gap-3">
              {editing.id != null && (
                <button
                  type="button"
                  onClick={() => void remove(editing.id!)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-600 hover:text-rose-700"
                >
                  <Trash2 size={14} />
                  {t("delete")}
                </button>
              )}
              <Button onClick={() => void save()} loading={busy} disabled={!editing.title?.trim() || !editing.body?.trim()}>
                {t("save_changes")}
              </Button>
            </div>
          </div>
        </div>
      </FadeIn>
    );
  }

  return (
    <FadeIn className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("blog_admin_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("blog_admin_sub")}</p>
        </div>
        <Button onClick={() => setEditing({ body: "" })}>
          <Plus size={15} className="mr-1.5" />
          {t("blog_new_cta")}
        </Button>
      </div>

      <Card className="mt-6" padding="none">
        {posts === null ? (
          <div className="p-5">
            <SkeletonRows />
          </div>
        ) : posts.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-muted">{t("blog_admin_empty")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {posts.map((post) => (
              <li key={post.id}>
                <button
                  type="button"
                  onClick={() => void open(post.id)}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-surface-subtle"
                >
                  <FileText size={16} className="shrink-0 text-ink-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{post.title}</span>
                    <span className="block truncate text-xs text-ink-muted">/{post.slug}</span>
                  </span>
                  {post.published_at ? (
                    <span className="shrink-0 rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-medium text-success">
                      {t("blog_status_published")}{" "}
                      {fmtBakuDate(post.published_at, lang)}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-ink-muted">
                      {t("blog_status_draft")}
                    </span>
                  )}
                  <Pencil size={14} className="shrink-0 text-ink-muted" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </FadeIn>
  );
}

export default function Page() {
  return (
    <RequireAdmin>
      <AdminBlogPage />
    </RequireAdmin>
  );
}
