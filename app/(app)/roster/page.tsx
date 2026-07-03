"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Link2, Pencil, Plus, Trash2 } from "lucide-react";
import { api, ApiError, type RosterStudent } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";
import { Avatar } from "@/components/ui/Avatar";
import { studentHue } from "@/lib/color";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";

const field = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500";
const label = "block text-sm font-medium text-slate-700";

function Roster() {
  const { t } = useI18n();
  const confirm = useConfirm();

  const [students, setStudents] = useState<RosterStudent[] | null>(null);
  const [modal, setModal] = useState<{ open: boolean; editing: RosterStudent | null }>({
    open: false,
    editing: null,
  });

  const load = useCallback(async () => {
    setStudents(await api.roster());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(student: RosterStudent) {
    if (!(await confirm({ message: t("confirm_delete_student"), danger: true }))) return;
    await api.deleteRosterStudent(student.id);
    await load();
  }

  if (!students) {
    return <SkeletonRows />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("roster_title")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("roster_sub")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/calendar"
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            <CalendarDays size={14} /> {t("calendar_title")}
          </Link>
          <button
            onClick={() => setModal({ open: true, editing: null })}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus size={14} /> {t("add_student")}
          </button>
        </div>
      </div>

      {students.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
          {t("roster_empty")}
        </div>
      ) : (
        <div className="mt-6 space-y-2">
          {students.map((student) => (
            <div
              key={student.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-lift"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={student.name} hue={studentHue(student.id)} size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{student.name}</span>
                    {student.linked_user_id && (
                      <span className="flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-xs font-medium text-success">
                        <Link2 size={11} /> {t("linked_account")}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-muted">
                    {student.email && <span>{student.email}</span>}
                    {student.phone && <span>{student.phone}</span>}
                    <span>
                      {student.lessons_count ?? 0} {t("lessons_count")}
                    </span>
                  </div>
                  {student.notes && <p className="mt-1 text-xs text-ink-muted">{student.notes}</p>}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  onClick={() => setModal({ open: true, editing: student })}
                  aria-label={t("edit")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                >
                  <Pencil size={14} />
                </button>
                <button
                  onClick={() => remove(student)}
                  aria-label={t("delete")}
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal.open && (
        <StudentModal
          editing={modal.editing}
          onClose={() => setModal({ open: false, editing: null })}
          onSaved={async () => {
            setModal({ open: false, editing: null });
            await load();
          }}
        />
      )}
    </div>
  );
}

function StudentModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: RosterStudent | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(editing?.name ?? "");
  const [email, setEmail] = useState(editing?.email ?? "");
  const [phone, setPhone] = useState(editing?.phone ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const data = { name, email: email || null, phone: phone || null, notes: notes || null };
    try {
      if (editing) await api.updateRosterStudent(editing.id, data);
      else await api.createRosterStudent(data);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-slate-900">
          {editing ? t("edit_student") : t("add_student")}
        </h2>
        <form onSubmit={submit} className="mt-4 space-y-4">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div>
            <label className={label}>{t("full_name")}</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <div>
            <label className={label}>{t("email")}</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
            <p className="mt-1 text-xs text-slate-400">{t("student_email_hint")}</p>
          </div>
          <div>
            <label className={label}>{t("phone")}</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
          </div>
          <div>
            <label className={label}>{t("notes")}</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={field} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy ? t("saving") : t("save_changes")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function RosterPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Roster />
    </RequireRole>
  );
}
