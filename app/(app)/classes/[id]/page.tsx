"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Link2, Pencil, Plus, RefreshCw, Trash2, UserMinus, Users } from "lucide-react";
import { api, ApiError, type ClassroomDetail, type RosterStudent } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { studentHue } from "@/lib/color";

const field = "mt-1 w-full rounded-lg border border-line px-3 py-2 outline-none focus:border-brand-500";
const label = "block text-sm font-medium text-ink-secondary";

function ClassDetail() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const router = useRouter();
  const { t } = useI18n();
  const confirm = useConfirm();

  const [cls, setCls] = useState<ClassroomDetail | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setCls(await api.classroom(id));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!cls) return <SkeletonPage />;

  const joinLink =
    typeof window !== "undefined" ? `${window.location.origin}/student/classes?join=${cls.join_code}` : "";

  async function copyCode() {
    if (!cls) return;
    await navigator.clipboard.writeText(cls.join_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function regenerate() {
    if (!cls) return;
    if (!(await confirm({ message: t("class_code_regen_confirm"), danger: true }))) return;
    const { join_code } = await api.regenerateClassCode(cls.id);
    setCls({ ...cls, join_code });
  }

  async function removeClass() {
    if (!cls) return;
    if (!(await confirm({ message: t("confirm_delete_class"), danger: true }))) return;
    await api.deleteClassroom(cls.id);
    router.replace("/classes");
  }

  async function removeStudent(studentId: number) {
    if (!cls) return;
    if (!(await confirm({ message: t("class_remove_student_confirm"), danger: true }))) return;
    await api.removeClassStudent(cls.id, studentId);
    await load();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/classes" className="text-sm text-ink-muted hover:text-ink">
        ← {t("classes_title")}
      </Link>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{cls.name}</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            {cls.subject ? `${cls.subject} · ` : ""}
            {cls.students.length} {t("students_count_label")}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setEditOpen(true)}
            aria-label={t("edit")}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={removeClass}
            aria-label={t("delete")}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-danger-bg hover:text-danger"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <Card className="mt-5">
        <h2 className="font-display text-base font-semibold text-ink">{t("class_invite_title")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{t("class_invite_hint")}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code className="rounded-lg border border-line bg-surface-muted px-3 py-2 text-sm font-semibold tracking-wider text-ink">
            {cls.join_code}
          </code>
          <button
            onClick={copyCode}
            className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? t("copied") : t("copy_code")}
          </button>
          <button
            onClick={regenerate}
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm text-ink-secondary hover:bg-surface-muted"
          >
            <RefreshCw size={14} /> {t("org_invite_regenerate")}
          </button>
        </div>
        {joinLink && <p className="mt-2 break-all text-xs text-ink-muted">{joinLink}</p>}
      </Card>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
          <Users size={16} className="text-brand-600" /> {t("students_tab")}
        </h2>
        <button
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus size={14} /> {t("add_student")}
        </button>
      </div>

      {cls.students.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-line-strong p-8 text-center text-sm text-ink-muted">
          {t("class_no_students")}
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {cls.students.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={s.name} hue={studentHue(s.id)} size="sm" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{s.name}</span>
                    {s.linked ? (
                      <span className="flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-medium text-success">
                        <Link2 size={10} /> {t("linked_account")}
                      </span>
                    ) : (
                      <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                        {t("not_linked")}
                      </span>
                    )}
                  </div>
                  {s.email && <div className="mt-0.5 text-xs text-ink-muted">{s.email}</div>}
                </div>
              </div>
              <button
                onClick={() => removeStudent(s.id)}
                aria-label={t("org_remove_member")}
                className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-danger-bg hover:text-danger"
              >
                <UserMinus size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {cls.students.some((s) => !s.linked) && (
        <p className="mt-3 text-xs text-ink-muted">{t("class_unlinked_hint")}</p>
      )}

      {addOpen && (
        <AddStudentModal
          classId={cls.id}
          existingIds={cls.students.map((s) => s.id)}
          onClose={() => setAddOpen(false)}
          onSaved={async () => {
            setAddOpen(false);
            await load();
          }}
        />
      )}

      {editOpen && (
        <EditClassModal
          cls={cls}
          onClose={() => setEditOpen(false)}
          onSaved={async () => {
            setEditOpen(false);
            await load();
          }}
        />
      )}
    </div>
  );
}

function AddStudentModal({
  classId,
  existingIds,
  onClose,
  onSaved,
}: {
  classId: number;
  existingIds: number[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [roster, setRoster] = useState<RosterStudent[] | null>(null);
  const [mode, setMode] = useState<"existing" | "new">("new");
  const [rosterId, setRosterId] = useState<number | "">("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.roster().then((list) => {
      const available = list.filter((s) => !existingIds.includes(s.id));
      setRoster(available);
      if (available.length > 0) setMode("existing");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "existing" && rosterId !== "") {
        await api.addClassStudent(classId, { roster_student_id: Number(rosterId) });
      } else {
        await api.addClassStudent(classId, { name, email: email || null });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-ink">{t("add_student")}</h2>

        {roster && roster.length > 0 && (
          <div className="mt-3 flex gap-1 rounded-lg bg-surface-muted p-1 text-sm">
            <button
              onClick={() => setMode("existing")}
              className={`flex-1 rounded-md px-3 py-1.5 font-medium ${mode === "existing" ? "bg-surface text-ink shadow-card" : "text-ink-muted"}`}
            >
              {t("from_roster")}
            </button>
            <button
              onClick={() => setMode("new")}
              className={`flex-1 rounded-md px-3 py-1.5 font-medium ${mode === "new" ? "bg-surface text-ink shadow-card" : "text-ink-muted"}`}
            >
              {t("new_student")}
            </button>
          </div>
        )}

        <form onSubmit={submit} className="mt-4 space-y-4">
          {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

          {mode === "existing" && roster && roster.length > 0 ? (
            <div>
              <label className={label}>{t("students_tab")}</label>
              <select
                required
                value={rosterId}
                onChange={(e) => setRosterId(e.target.value ? Number(e.target.value) : "")}
                className={field}
              >
                <option value="">–</option>
                {roster.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.email ? ` (${s.email})` : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label className={label}>{t("full_name")}</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
              </div>
              <div>
                <label className={label}>{t("email")}</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
                <p className="mt-1 text-xs text-ink-muted">{t("student_email_hint")}</p>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-ink-secondary hover:bg-surface-muted">
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? t("saving") : t("add_student")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditClassModal({
  cls,
  onClose,
  onSaved,
}: {
  cls: ClassroomDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(cls.name);
  const [subject, setSubject] = useState(cls.subject ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await api.updateClassroom(cls.id, { name, subject: subject || null });
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-ink">{t("edit")}</h2>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div>
            <label className={label}>{t("class_name_label")}</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <div>
            <label className={label}>{t("job_subject")}</label>
            <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} className={field} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-ink-secondary hover:bg-surface-muted">
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {busy ? t("saving") : t("save_changes")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ClassDetailPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <ClassDetail />
    </RequireRole>
  );
}
