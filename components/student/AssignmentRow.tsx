"use client";

import Link from "next/link";
import type { StudentAssignment } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

function statusTone(status: StudentAssignment["status"]): string {
  switch (status) {
    case "open":
      return "bg-success-bg text-success";
    case "upcoming":
      return "bg-warning-bg text-warning";
    case "graded":
      return "bg-brand-50 text-brand-700";
    case "submitted":
      return "bg-info-bg text-info";
    default:
      return "bg-surface-subtle text-ink-muted";
  }
}

/** One assignment line: title, context, status and the one action that matters. */
export function AssignmentRow({ a }: { a: StudentAssignment }) {
  const { t } = useI18n();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-ink">{a.title}</div>
        <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-muted">
          <span>{a.kind === "homework" ? t("kind_homework") : t("kind_exam")}</span>
          {a.classroom && <span>{a.classroom}</span>}
          {a.status === "upcoming" && a.opens_at && (
            <span>
              {t("quiz_opens_at")} {new Date(a.opens_at).toLocaleString()}
            </span>
          )}
          {a.status === "open" && a.expires_at && (
            <span>
              {t("due_prefix")} {new Date(a.expires_at).toLocaleString()}
            </span>
          )}
          {a.submitted_at && <span>{new Date(a.submitted_at).toLocaleDateString()}</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusTone(a.status)}`}>
          {t(`assignment_${a.status}`)}
          {a.total !== undefined ? ` · ${a.total} / ${a.total_max}` : ""}
        </span>
        {(a.status === "open" || (a.status === "upcoming" && a.started)) && (
          <Link
            href={`/quiz/${a.id}`}
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700"
          >
            {a.started ? t("continue_assignment") : t("start_assignment")}
          </Link>
        )}
        {a.submission_id && (
          <Link
            href={`/student/results/${a.submission_id}`}
            className="text-xs font-medium text-brand-600 hover:underline"
          >
            {t("view_result")}
          </Link>
        )}
      </div>
    </div>
  );
}
