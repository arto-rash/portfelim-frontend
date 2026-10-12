"use client";

import { ArrowUpRight } from "lucide-react";
import type { AdminUserContent } from "@/lib/api";
import { fmtBakuDateTime } from "@/lib/date";
import { useI18n } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Everything one user has made, for the admin user page: each kind a short
 * dated list. "Open" signs in as the user and lands on that item in the real
 * app, where it can be read and edited exactly as they see it.
 */

type Opener = (path: string) => void;

function Block({ id, title, count, children }: { id: string; title: string; count: number | string; children: React.ReactNode }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-20">
      <Card>
        <h2 className="font-display text-sm font-bold tracking-tight text-ink">
          {title} <span className="font-normal text-ink-muted">· {count}</span>
        </h2>
        <div className="mt-2">{children}</div>
      </Card>
    </section>
  );
}

function Item({
  title,
  meta,
  when,
  open,
  openLabel,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  when?: string | null;
  open?: () => void;
  openLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="py-2">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-ink">{title}</div>
          {meta && <div className="truncate text-xs text-ink-muted">{meta}</div>}
        </div>
        {when && <time className="shrink-0 text-xs tabular-nums text-ink-muted">{when}</time>}
        {open && (
          <button
            type="button"
            onClick={open}
            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-brand-600 hover:underline"
          >
            {openLabel}
            <ArrowUpRight size={12} />
          </button>
        )}
      </div>
      {children}
    </li>
  );
}

export function UserContent({
  content,
  onOpen,
  canOpen,
}: {
  content: AdminUserContent | null;
  onOpen: Opener;
  /** False for admins, who can't be logged in as. */
  canOpen: boolean;
}) {
  const { t, lang } = useI18n();
  const when = (iso: string | null | undefined) => (iso ? fmtBakuDateTime(iso, lang, { dateStyle: "short", timeStyle: "short" }) : null);
  const n = (key: Parameters<typeof t>[0], value: number) => t(key).replace("{n}", String(value));
  const open = (path: string) => (canOpen ? () => onOpen(path) : undefined);
  const empty = <p className="py-2 text-sm text-ink-muted">{t("admin_user_nothing")}</p>;
  const joined = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

  if (!content) {
    return (
      <div className="grid gap-4">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
    );
  }

  const c = content;

  return (
    <div className="grid gap-4">
      <Block
        id="exams"
        title={t("nav_exams")}
        count={`${c.exams.length} (${n("admin_n_variants", c.exams.reduce((sum, e) => sum + e.variants.length, 0))})`}
      >
        {c.exams.length === 0 ? (
          empty
        ) : (
          <ul className="divide-y divide-line">
            {c.exams.map((exam) => (
              <Item
                key={`${exam.title}-${exam.variants[0]?.id}`}
                title={exam.title}
                meta={joined(exam.subject, exam.grade && `${exam.grade}`, exam.purpose !== "exam" && exam.purpose)}
                when={when(exam.created_at)}
              >
                {exam.instructions && (
                  <p className="mt-1 line-clamp-3 text-xs text-ink-secondary">
                    <span className="text-ink-muted">{t("admin_user_instructions")}: </span>
                    {exam.instructions}
                  </p>
                )}
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {exam.variants.map((v) => (
                    <li key={v.id}>
                      <button
                        type="button"
                        disabled={!canOpen}
                        onClick={() => onOpen(`/sets/${v.id}`)}
                        title={v.refine_instruction ? `${t("admin_user_refined")}: ${v.refine_instruction}` : undefined}
                        className="rounded-full border border-line px-2.5 py-0.5 text-xs text-ink-secondary hover:border-brand-300 hover:text-brand-700 disabled:cursor-default disabled:hover:border-line disabled:hover:text-ink-secondary"
                      >
                        {n("admin_user_variant", v.variant_number)} · {n("admin_user_questions_n", v.questions)}
                        {v.status !== "completed" && ` · ${v.status}`}
                        {v.refine_instruction && " ✎"}
                      </button>
                    </li>
                  ))}
                </ul>
              </Item>
            ))}
          </ul>
        )}
      </Block>

      <div className="grid gap-4 sm:grid-cols-2">
        <Block id="materials" title={t("nav_materials")} count={c.materials.length}>
          {c.materials.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.materials.map((m) => (
                <Item key={m.id} title={m.title} meta={joined(m.kind, m.status !== "completed" && m.status)} when={when(m.created_at)} open={open(`/materials/${m.id}`)} openLabel={t("admin_user_open")} />
              ))}
            </ul>
          )}
        </Block>

        <Block id="quizzes" title={t("nav_homework")} count={c.quizzes.length}>
          {c.quizzes.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.quizzes.map((q) => (
                <Item
                  key={q.id}
                  title={q.title}
                  meta={joined(q.kind, q.classroom, n("admin_user_submissions_n", q.submissions))}
                  when={when(q.created_at)}
                  open={open(`/quizzes/${q.id}`)}
                  openLabel={t("admin_user_open")}
                />
              ))}
            </ul>
          )}
        </Block>

        <Block id="classes" title={t("nav_classes")} count={c.classrooms.length}>
          {c.classrooms.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.classrooms.map((cl) => (
                <Item key={cl.id} title={cl.name} meta={joined(cl.subject, n("admin_user_students_n", cl.students))} when={when(cl.created_at)} open={open(`/classes/${cl.id}`)} openLabel={t("admin_user_open")} />
              ))}
            </ul>
          )}
        </Block>

        {/* The label is the activity card's lowercase "students"; a heading needs the capital. */}
        <Block id="roster" title={t("admin_user_roster").replace(/^\p{L}/u, (ch) => ch.toLocaleUpperCase(lang))} count={c.roster.length}>
          {c.roster.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.roster.map((s) => (
                <Item key={s.id} title={s.name} meta={joined(s.email, s.phone)} when={when(s.created_at)} />
              ))}
            </ul>
          )}
        </Block>

        <Block id="lessons" title={t("nav_calendar")} count={c.lessons.length}>
          {c.lessons.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.lessons.map((l) => (
                <Item key={l.id} title={l.title || l.student || "—"} meta={joined(l.student, l.recurs_weekly && "↻")} when={when(l.starts_at)} />
              ))}
            </ul>
          )}
        </Block>

        <Block id="documents" title={t("admin_user_documents")} count={c.documents.length}>
          {c.documents.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.documents.map((d) => (
                <Item
                  key={d.id}
                  title={d.title}
                  meta={joined(d.original_name, d.size ? `${Math.max(1, Math.round(d.size / 1024))} KB` : null)}
                  when={when(d.created_at)}
                />
              ))}
            </ul>
          )}
        </Block>
      </div>

      {(c.job_posts.length > 0 || c.job_applications.length > 0) && (
        <Block id="jobs" title={t("nav_jobs")} count={c.job_posts.length + c.job_applications.length}>
          <ul className="divide-y divide-line">
            {c.job_posts.map((p) => (
              <Item key={`p${p.id}`} title={p.title} meta={joined(p.status, n("admin_user_submissions_n", p.applications))} when={when(p.created_at)} />
            ))}
            {c.job_applications.map((a) => (
              <Item key={`a${a.id}`} title={a.job ?? "—"} meta={joined(t("admin_user_applications"), a.status)} when={when(a.created_at)} />
            ))}
          </ul>
        </Block>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Block id="visits" title={t("admin_user_visits")} count={c.visits.length}>
          {c.visits.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.visits.map((v, i) => (
                <Item
                  key={`${v.started_at}-${i}`}
                  title={joined(v.site === "app" ? `app${v.landing ?? ""}` : v.landing, t("admin_analytics_pages_n").replace("{n}", String(v.views)))}
                  meta={joined(v.utm_source && [v.utm_source, v.utm_medium].filter(Boolean).join(" · "), v.referrer, v.city, v.device)}
                  when={when(v.started_at)}
                />
              ))}
            </ul>
          )}
        </Block>

        <Block id="sessions" title={t("admin_user_sessions")} count={c.sessions.length}>
          {c.sessions.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {c.sessions.map((s) => (
                <Item
                  key={s.id}
                  title={joined(`#${s.id}`, s.impersonation && t("admin_user_session_admin"))}
                  meta={s.last_used_at ? `${t("admin_user_last_used")}: ${when(s.last_used_at)}` : null}
                  when={when(s.created_at)}
                />
              ))}
            </ul>
          )}
        </Block>
      </div>
    </div>
  );
}
