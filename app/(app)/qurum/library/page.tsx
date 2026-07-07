"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, FileText, FolderOpen, ListChecks } from "lucide-react";
import { api, type MaterialKind, type OrgLibrary } from "@/lib/api";
import { useOrg } from "@/lib/org";
import { roleHome } from "@/lib/roleHome";
import { useI18n } from "@/lib/i18n";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { MaterialContent } from "@/components/materials/MaterialContent";

const KIND_ICONS: Record<MaterialKind, typeof BookOpen> = {
  lesson_plan: BookOpen,
  worksheet: ListChecks,
  notes: FileText,
};

function OrgLibraryPage() {
  const { user, loading, org: membership } = useOrg();
  const router = useRouter();
  const { t } = useI18n();


  const [library, setLibrary] = useState<OrgLibrary | null>(null);
  const [reading, setReading] = useState<{ title: string; html: string; shared_by: string | null } | null>(null);

  const load = useCallback(async () => {
    if (!membership) return;
    setLibrary(await api.orgLibrary(membership.id));
  }, [membership]);

  useEffect(() => {
    if (loading) return;
    if (!user || !membership) {
      router.replace(user ? roleHome(user) : "/login");
      return;
    }
    load();
  }, [loading, user, membership, router, load]);

  if (!library) return <SkeletonRows />;

  async function openMaterial(id: number) {
    if (!membership) return;
    const detail = await api.orgLibraryMaterial(membership.id, id);
    setReading({ title: detail.title, html: detail.content_html, shared_by: detail.shared_by });
  }

  const empty = library.documents.length === 0 && library.materials.length === 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("org_library_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("org_library_sub")}</p>

      {empty ? (
        <div className="mt-8">
          <EmptyState icon={FolderOpen} title={t("org_library_empty")} description={t("org_library_empty_hint")} />
        </div>
      ) : (
        <>
          {library.materials.length > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-ink-secondary">{t("tab_ai_materials")}</h2>
              <div className="mt-2 space-y-2">
                {library.materials.map((m) => {
                  const Icon = KIND_ICONS[m.kind] ?? FileText;
                  return (
                    <button
                      key={m.id}
                      onClick={() => openMaterial(m.id)}
                      className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-3.5 text-left transition-shadow hover:shadow-card"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                        <Icon size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{m.title}</span>
                        <span className="block text-xs text-ink-muted">
                          {m.shared_by ? `${t("shared_by_label")} ${m.shared_by} · ` : ""}
                          {new Date(m.created_at).toLocaleDateString()}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {library.documents.length > 0 && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-ink-secondary">{t("nav_resources")}</h2>
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
                {library.documents.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                    <FolderOpen size={16} className="shrink-0 text-ink-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{d.title || d.original_name}</p>
                      <p className="truncate text-xs text-ink-muted">
                        {d.shared_by ? `${t("shared_by_label")} ${d.shared_by}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink-muted">{t("org_library_docs_hint")}</p>
            </section>
          )}
        </>
      )}

      <Modal open={!!reading} onClose={() => setReading(null)} title={reading?.title} size="xl">
        {reading && (
          <div>
            {reading.shared_by && (
              <p className="mb-3 text-xs text-ink-muted">
                {t("shared_by_label")} {reading.shared_by}
              </p>
            )}
            <div className="max-h-[70vh] overflow-y-auto">
              <MaterialContent html={reading.html} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function Page() {
  return <OrgLibraryPage />;
}
