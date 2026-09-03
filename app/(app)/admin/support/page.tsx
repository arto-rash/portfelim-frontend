"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send, UserRound } from "lucide-react";
import {
  api,
  type SupportMessage,
  type SupportThreadInfo,
  type SupportThreadSummary,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { RequireAdmin } from "@/components/RequireAdmin";
import { Card } from "@/components/ui/Card";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";

/**
 * Support inbox: threads on the left, the open conversation on the right.
 * Poor man's realtime, same as the widget — the open thread polls every 5s,
 * the list every 15s. Opening a thread marks it read server-side.
 */
function AdminSupportPage() {
  const { t, lang } = useI18n();

  const [threads, setThreads] = useState<SupportThreadSummary[] | null>(null);
  const [active, setActive] = useState<SupportThreadInfo | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const refreshList = useCallback(async () => {
    const { threads: rows } = await api.adminSupportThreads();
    setThreads(rows);
  }, []);

  const openThread = useCallback(async (id: number) => {
    const { thread, messages: msgs } = await api.adminSupportThread(id);
    setActive(thread);
    setMessages(msgs);
  }, []);

  useEffect(() => {
    let alive = true;
    queueMicrotask(() => {
      if (alive) refreshList().catch(() => setThreads([]));
    });
    const timer = setInterval(() => refreshList().catch(() => {}), 15000);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [refreshList]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => openThread(active.id).catch(() => {}), 5000);

    return () => clearInterval(timer);
  }, [active, openThread]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  async function reply() {
    if (!active) return;
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await api.adminSupportReply(active.id, body);
      setDraft("");
      await openThread(active.id);
      await refreshList();
    } finally {
      setBusy(false);
    }
  }

  return (
    <FadeIn className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("support_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("support_admin_sub")}</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(280px,1fr)_2fr]">
        <Card padding="none" className="max-h-[36rem] overflow-y-auto">
          {threads === null ? (
            <div className="p-5"><SkeletonRows /></div>
          ) : threads.length === 0 ? (
            <p className="p-8 text-center text-sm text-ink-muted">{t("support_no_threads")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {threads.map((thread) => (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => void openThread(thread.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-subtle ${
                      active?.id === thread.id ? "bg-brand-50/60" : ""
                    }`}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-subtle text-ink-muted">
                      <UserRound size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">
                          {thread.name ?? thread.email ?? t("support_guest_label")}
                        </span>
                        {thread.last_message_at && (
                          <span className="shrink-0 text-[11px] text-ink-muted">
                            {new Date(thread.last_message_at).toLocaleDateString(lang)}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-muted">
                        {thread.last_from_admin ? "↩ " : ""}
                        {thread.last_body}
                      </span>
                    </span>
                    {thread.unread_count > 0 && (
                      <span className="mt-1 grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white">
                        {thread.unread_count}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padding="none" className="flex max-h-[36rem] min-h-[24rem] flex-col">
          {!active ? (
            <p className="m-auto p-8 text-center text-sm text-ink-muted">{t("support_no_threads")}</p>
          ) : (
            <>
              <div className="border-b border-line px-4 py-3">
                <p className="text-sm font-semibold text-ink">
                  {active.name ?? active.email ?? t("support_guest_label")}
                </p>
                {active.email && <p className="text-xs text-ink-muted">{active.email}</p>}
              </div>

              <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto p-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`w-fit max-w-[min(34rem,75%)] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${
                      m.from_admin
                        ? "ml-auto rounded-br-sm bg-brand-600 text-white"
                        : "mr-auto rounded-bl-sm bg-surface-subtle text-ink"
                    }`}
                  >
                    {m.body}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void reply();
                }}
                className="flex items-end gap-2 border-t border-line p-3"
              >
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void reply();
                    }
                  }}
                  rows={1}
                  maxLength={2000}
                  placeholder={t("support_reply_ph")}
                  aria-label={t("support_reply_ph")}
                  className="max-h-28 flex-1 resize-none rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand-400"
                />
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  aria-label={t("support_send")}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
                >
                  <Send size={15} />
                </button>
              </form>
            </>
          )}
        </Card>
      </div>
    </FadeIn>
  );
}

export default function Page() {
  return (
    <RequireAdmin>
      <AdminSupportPage />
    </RequireAdmin>
  );
}
