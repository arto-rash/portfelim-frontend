"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, FileText, FolderOpen, ListChecks } from "lucide-react";
import { api, type MaterialKind, type StudentMaterial } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useI18n } from "@/lib/i18n";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";

const KIND_ICONS: Record<MaterialKind, typeof BookOpen> = {
  lesson_plan: BookOpen,
  worksheet: ListChecks,
  notes: FileText,
};

function Materials() {
  const { t } = useI18n();
  const [materials, setMaterials] = useState<StudentMaterial[] | null>(null);

  useEffect(() => {
    api.studentMaterials().then(setMaterials).catch(() => setMaterials([]));
  }, []);

  if (!materials) return <SkeletonRows />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("student_materials_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("student_materials_sub")}</p>

      {materials.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={FolderOpen}
            title={t("no_student_materials")}
            description={t("no_assignments_hint")}
            action={{ label: t("nav_classes"), href: "/student/classes" }}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-2">
          {materials.map((m) => {
            const Icon = KIND_ICONS[m.kind] ?? FileText;
            return (
              <Link
                key={m.id}
                href={`/student/materials/${m.id}`}
                className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4 transition-shadow hover:shadow-card"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{m.title}</span>
                  <span className="mt-0.5 block text-xs text-ink-muted">
                    {m.classrooms.join(", ")} · {t("with_teacher")} {m.teacher} ·{" "}
                    {new Date(m.created_at).toLocaleDateString()}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-brand-600">{t("open_btn")} →</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function StudentMaterialsPage() {
  return (
    <RequireRole roles={["student"]}>
      <Materials />
    </RequireRole>
  );
}
