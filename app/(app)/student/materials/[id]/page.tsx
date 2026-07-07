"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError, type MaterialKind } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { MaterialContent } from "@/components/materials/MaterialContent";
import { useI18n } from "@/lib/i18n";
import { SkeletonPage } from "@/components/ui/Skeleton";

type Detail = {
  id: number;
  title: string;
  kind: MaterialKind;
  language: string;
  teacher: string | null;
  content_html: string;
  created_at: string;
};

function StudentMaterialView() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();

  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .studentMaterial(id)
      .then(setDetail)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Not found."));
  }, [id]);

  if (error) {
    return <div className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-ink-muted">{error}</div>;
  }
  if (!detail) return <SkeletonPage />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/student" className="text-sm text-ink-muted hover:text-ink">
        ← {t("student_home_title")}
      </Link>
      <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">{detail.title}</h1>
      <p className="mt-0.5 text-sm text-ink-muted">
        {t("with_teacher")} {detail.teacher} · {new Date(detail.created_at).toLocaleDateString()}
      </p>

      <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-card">
        <MaterialContent html={detail.content_html} />
      </div>
    </div>
  );
}

export default function StudentMaterialPage() {
  return (
    <RequireRole roles={["student"]}>
      <StudentMaterialView />
    </RequireRole>
  );
}
