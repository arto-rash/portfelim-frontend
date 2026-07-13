"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Building2, Pencil, Trash2, Users } from "lucide-react";
import { api, downloadMaterialExport, type Classroom, type MaterialDetail } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { useOrg } from "@/lib/org";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";
import { DownloadMenu } from "@/components/DownloadMenu";
import { MaterialContent } from "@/components/materials/MaterialContent";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { SkeletonPage } from "@/components/ui/Skeleton";

function MaterialView() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { org: membership } = useOrg();
  const { t } = useI18n();
  const confirm = useConfirm();

  const [material, setMaterial] = useState<MaterialDetail | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [classModal, setClassModal] = useState(false);
  const [classes, setClasses] = useState<Classroom[] | null>(null);
  const [checkedIds, setCheckedIds] = useState<number[]>([]);


  const load = useCallback(async () => {
    setMaterial(await api.material(id));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Poll while generating.
  useEffect(() => {
    if (material?.status !== "processing") return;
    const timer = setInterval(() => {
      api.material(id).then(setMaterial).catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [material?.status, id]);

  if (!material) return <SkeletonPage />;

  async function remove() {
    if (!material) return;
    if (!(await confirm({ message: t("confirm_delete"), confirmLabel: t("delete"), danger: true }))) return;
    await api.deleteMaterial(material.id);
    router.replace("/materials");
  }

  async function toggleShare() {
    if (!material || !membership) return;
    setBusy(true);
    try {
      await api.shareMaterial(material.id, material.organization_id ? null : membership.id);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function saveContent() {
    if (!material) return;
    setBusy(true);
    try {
      await api.updateMaterial(material.id, { content: draft });
      setEditing(false);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function openClassModal() {
    if (!material) return;
    setCheckedIds(material.classroom_ids ?? []);
    setClassModal(true);
    if (classes === null) setClasses(await api.classrooms());
  }

  async function saveClasses() {
    if (!material) return;
    setBusy(true);
    try {
      await api.shareMaterialClasses(material.id, checkedIds);
      setClassModal(false);
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/materials" className="text-sm text-ink-muted hover:text-ink">
        ← {t("materials_title")}
      </Link>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{material.title}</h1>
          <p className="mt-0.5 text-sm text-ink-muted">{material.language}</p>
        </div>
        <div className="flex items-center gap-2">
          {material.status === "completed" && (
            <>
              {FEATURES.classes && (
                <button
                  onClick={openClassModal}
                  disabled={busy}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    (material.classroom_ids?.length ?? 0) > 0
                      ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
                      : "border border-line text-ink-secondary hover:bg-surface-muted"
                  }`}
                >
                  <Users size={14} />
                  {(material.classroom_ids?.length ?? 0) > 0
                    ? `${t("shared_to_classes")} (${material.classroom_ids?.length})`
                    : t("share_to_classes")}
                </button>
              )}
              {FEATURES.orgs && membership && (
                <button
                  onClick={toggleShare}
                  disabled={busy}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    material.organization_id
                      ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
                      : "border border-line text-ink-secondary hover:bg-surface-muted"
                  }`}
                >
                  <Building2 size={14} />
                  {material.organization_id ? t("shared_to_org") : t("share_to_org")}
                </button>
              )}
              <DownloadMenu
                label={t("download_all")}
                onSelect={(f) =>
                  downloadMaterialExport(material.id, f, `${material.title || "material"}.${f}`)
                }
              />
              <button
                onClick={() => {
                  setDraft(material.content ?? "");
                  setEditing(true);
                }}
                aria-label={t("edit")}
                className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <Pencil size={15} />
              </button>
            </>
          )}
          <button
            onClick={remove}
            aria-label={t("delete")}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-danger-bg hover:text-danger"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {material.status === "processing" && (
        <div className="mt-8 rounded-xl border border-warning/30 bg-warning-bg p-8 text-center">
          <Badge tone="warning" className="animate-pulse">
            {t("preparing")}
          </Badge>
          <p className="mt-3 text-sm text-ink-secondary">{t("material_preparing_hint")}</p>
        </div>
      )}

      {material.status === "failed" && (
        <div className="mt-8 rounded-xl border border-danger/30 bg-danger-bg p-8 text-center">
          <p className="text-sm font-medium text-danger">{t("failed_status")}</p>
          {material.error_message && <p className="mt-2 text-xs text-ink-muted">{material.error_message}</p>}
        </div>
      )}

      {material.status === "completed" && !editing && material.content_html && (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-card">
          <MaterialContent html={material.content_html} />
        </div>
      )}

      <Modal open={classModal} onClose={() => setClassModal(false)} title={t("share_to_classes")} size="sm">
        {classes === null ? (
          <p className="py-6 text-center text-sm text-ink-muted">{t("loading")}</p>
        ) : classes.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-sm text-ink-muted">{t("classes_empty")}</p>
            <Link href="/classes" className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline">
              {t("classes_title")} →
            </Link>
          </div>
        ) : (
          <>
            <p className="text-sm text-ink-muted">{t("share_to_classes_hint")}</p>
            <div className="mt-3 max-h-60 space-y-1 overflow-y-auto">
              {classes.map((c) => (
                <label
                  key={c.id}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-surface-subtle"
                >
                  <input
                    type="checkbox"
                    checked={checkedIds.includes(c.id)}
                    onChange={(e) =>
                      setCheckedIds((prev) =>
                        e.target.checked ? [...prev, c.id] : prev.filter((cid) => cid !== c.id),
                      )
                    }
                    className="h-4 w-4 accent-[var(--brand-600)]"
                  />
                  <span className="font-medium text-ink">{c.name}</span>
                  {c.subject && <span className="text-xs text-ink-muted">{c.subject}</span>}
                </label>
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setClassModal(false)}
                className="rounded-lg px-4 py-2 text-sm text-ink-secondary hover:bg-surface-muted"
              >
                {t("cancel")}
              </button>
              <button
                onClick={saveClasses}
                disabled={busy}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {busy ? t("saving") : t("save_changes")}
              </button>
            </div>
          </>
        )}
      </Modal>

      {editing && (
        <div className="mt-6">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={24}
            className="w-full rounded-[var(--radius-card)] border border-line p-4 font-mono text-sm outline-none focus:border-brand-500"
          />
          <p className="mt-1 text-xs text-ink-muted">{t("material_edit_hint")}</p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              onClick={() => setEditing(false)}
              className="rounded-lg px-4 py-2 text-sm text-ink-secondary hover:bg-surface-muted"
            >
              {t("cancel")}
            </button>
            <button
              onClick={saveContent}
              disabled={busy}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? t("saving") : t("save_changes")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MaterialPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <MaterialView />
    </RequireRole>
  );
}
