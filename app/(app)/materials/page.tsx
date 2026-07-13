"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, FileText, ListChecks, Sparkles } from "lucide-react";
import { api, type Material, type MaterialKind } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { FadeIn } from "@/components/ui/motion";
import { ResourcesPanel } from "@/components/materials/ResourcesPanel";

const KIND_ICONS: Record<MaterialKind, typeof BookOpen> = {
  lesson_plan: BookOpen,
  worksheet: ListChecks,
  notes: FileText,
};

function kindLabel(t: ReturnType<typeof useI18n>["t"], kind: MaterialKind): string {
  if (kind === "lesson_plan") return t("kind_lesson_plan");
  if (kind === "worksheet") return t("kind_worksheet");
  return t("kind_notes");
}

function MaterialsTab() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const [items, setItems] = useState<Material[] | null>(null);

  const load = useCallback(async () => {
    setItems(await api.materials());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Poll while anything is generating.
  const anyProcessing = items?.some((m) => m.status === "processing") ?? false;
  useEffect(() => {
    if (!anyProcessing) return;
    const id = setInterval(() => {
      api.materials().then(setItems).catch(() => {});
    }, 4000);
    return () => clearInterval(id);
  }, [anyProcessing]);

  async function remove(m: Material) {
    if (!(await confirm({ message: t("confirm_delete"), confirmLabel: t("delete"), danger: true }))) return;
    await api.deleteMaterial(m.id);
    setItems((prev) => (prev ?? []).filter((x) => x.id !== m.id));
  }

  if (!items) return <SkeletonRows />;

  if (items.length === 0) {
    return (
      <EmptyState
        className="mt-8"
        icon={Sparkles}
        title={t("no_materials")}
        description={t("no_materials_hint")}
        action={{ label: t("new_material"), href: "/materials/new" }}
      />
    );
  }

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((m) => {
        const Icon = KIND_ICONS[m.kind] ?? FileText;
        return (
          <div
            key={m.id}
            className="flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-card transition-shadow hover:shadow-lift"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                <Icon size={17} />
              </span>
              {m.status === "processing" && (
                <Badge tone="warning" className="animate-pulse">
                  {t("preparing")}
                </Badge>
              )}
              {m.status === "failed" && <Badge tone="danger">{t("failed_status")}</Badge>}
              {FEATURES.orgs && m.organization_id && (
                <Badge tone="brand" size="sm">{t("shared_to_org")}</Badge>
              )}
            </div>
            <div className="mt-3 font-semibold text-ink">{m.title}</div>
            <p className="mt-0.5 text-xs text-ink-muted">
              {kindLabel(t, m.kind)} · {m.language}
            </p>

            <div className="mt-auto flex items-center gap-3 pt-4 text-sm">
              {m.status === "completed" ? (
                <Link href={`/materials/${m.id}`} className="font-medium text-brand-600 hover:underline">
                  {t("open_btn")}
                </Link>
              ) : m.status === "failed" ? (
                <span className="text-danger" title={m.error_message ?? ""}>
                  {t("failed_status")}
                </span>
              ) : (
                <span className="text-warning">{t("preparing")}</span>
              )}
              <button onClick={() => remove(m)} className="text-ink-muted transition-colors hover:text-danger">
                {t("delete")}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Materials() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "resources" ? "resources" : "materials");

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("materials_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("materials_page_sub")}</p>
        </div>
        <Button href="/materials/new">+ {t("new_material")}</Button>
      </div>

      <div className="mt-5">
        <Tabs
          tabs={[
            { id: "materials", label: t("tab_ai_materials") },
            { id: "resources", label: t("nav_resources") },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      {tab === "materials" ? <MaterialsTab /> : <ResourcesPanel />}
    </FadeIn>
  );
}

export default function MaterialsPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense fallback={<SkeletonRows />}>
        <Materials />
      </Suspense>
    </RequireRole>
  );
}
