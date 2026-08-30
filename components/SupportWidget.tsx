"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { api, type SupportMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

const SEEN_KEY = "jb_support_seen";

/**
 * The floating support chat, app side. Identity is simply the bearer token —
 * the API threads by account. Poor man's realtime on purpose: a 5-second poll
 * while the panel is open, one check on mount for the unread dot. At this
 * scale a websocket would be infrastructure in search of a problem.
 */
export function SupportWidget() {
  const { user } = useAuth();
  const { t } = useI18n();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const { messages: msgs } = await api.supportThread();
    setMessages(msgs);

    const lastAdmin = [...msgs].reverse().find((m) => m.from_admin);
    if (lastAdmin) {
      const seen = Number(localStorage.getItem(SEEN_KEY) ?? 0);
      setUnread(lastAdmin.id > seen);
    }
  }, []);


  // One check on mount for the dot; the poll only runs while the panel is
  // open — a closed widget should cost the API nothing.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    queueMicrotask(() => {
      if (alive) refresh().catch(() => {});
    });

    return () => {
      alive = false;
    };
  }, [user, refresh]);

  useEffect(() => {
    if (!open || !user) return;
    const timer = setInterval(() => refresh().catch(() => {}), 5000);

    return () => clearInterval(timer);
  }, [open, user, refresh]);

  // Reading is an event (the open panel showing messages), so the dot is
  // cleared in the toggle handler; this effect only does DOM work — the
  // seen-marker and the scroll pin.
  useEffect(() => {
    if (!open) return;
    const last = messages[messages.length - 1];
    if (last) localStorage.setItem(SEEN_KEY, String(last.id));
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [open, messages]);

  if (!user) return null;

  async function send() {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await api.supportSend(body);
      setDraft("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open && (
        <div className="fixed bottom-24 right-4 z-40 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
          <div className="flex items-center justify-between border-b border-line bg-brand-600 px-4 py-3">
            <span className="font-display text-sm font-bold text-white">{t("support_title")}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("close")}
              className="grid h-7 w-7 place-items-center rounded-lg text-brand-100 hover:bg-brand-700 hover:text-white"
            >
              <X size={15} />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto p-3">
            {messages.length === 0 && (
              <p className="px-2 py-4 text-center text-sm text-ink-muted">{t("support_empty")}</p>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${
                  m.from_admin
                    ? "mr-auto rounded-bl-sm bg-surface-subtle text-ink"
                    : "ml-auto rounded-br-sm bg-brand-600 text-white"
                }`}
              >
                {m.body}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-end gap-2 border-t border-line p-2.5"
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder={t("support_placeholder")}
              aria-label={t("support_placeholder")}
              className="max-h-24 flex-1 resize-none rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand-400"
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
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setUnread(false);
        }}
        aria-label={t("support_title")}
        className="fixed bottom-24 right-4 z-40 grid h-13 w-13 place-items-center rounded-full bg-brand-600 text-white shadow-lift transition-transform hover:scale-105 lg:bottom-5"
        style={{ height: 52, width: 52, ...(open ? { display: "none" } : {}) }}
      >
        <MessageCircle size={22} />
        {unread && (
          <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-rose-500" aria-hidden />
        )}
      </button>
    </>
  );
}
