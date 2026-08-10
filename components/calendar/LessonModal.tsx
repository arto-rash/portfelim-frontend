"use client";

import { useState } from "react";
import { api, ApiError, type LessonOccurrence, type RosterStudent } from "@/lib/api";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n";
import { toLocalInput } from "@/lib/date";
import { studentColor } from "@/lib/color";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { DatePicker } from "@/components/ui/DatePicker";

const DURATIONS = [30, 45, 60, 90];

/**
 * Create/edit a lesson. Editing a weekly lesson always changes the WHOLE
 * series (v1 has no per-occurrence exceptions).
 */
export function LessonModal({
  students,
  editing,
  defaultStart,
  onClose,
  onSaved,
}: {
  students: RosterStudent[];
  editing: LessonOccurrence | null;
  defaultStart?: Date;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const confirm = useConfirm();

  const initialStart = editing
    ? toLocalInput(new Date(editing.series_starts_at))
    : defaultStart
      ? toLocalInput(defaultStart)
      : "";
  const initialEnd = editing
    ? toLocalInput(new Date(editing.series_ends_at))
    : defaultStart
      ? toLocalInput(new Date(defaultStart.getTime() + 60 * 60000))
      : "";

  const [studentId, setStudentId] = useState<number | "">(editing?.student.id ?? "");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [startsAt, setStartsAt] = useState(initialStart);
  const [endsAt, setEndsAt] = useState(initialEnd);
  const [recursWeekly, setRecursWeekly] = useState(editing?.recurs_weekly ?? false);
  const [until, setUntil] = useState(editing?.recurrence_until ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const durationMinutes =
    startsAt && endsAt
      ? Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000)
      : null;

  function setDuration(minutes: number) {
    if (!startsAt) return;
    setEndsAt(toLocalInput(new Date(new Date(startsAt).getTime() + minutes * 60000)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const data = {
      roster_student_id: Number(studentId),
      title,
      notes: notes || null,
      starts_at: new Date(startsAt).toISOString(),
      ends_at: new Date(endsAt).toISOString(),
      recurs_weekly: recursWeekly,
      recurrence_until: recursWeekly && until ? until : null,
    };
    try {
      if (editing) await api.updateLesson(editing.lesson_id, data);
      else await api.createLesson(data);
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.errors) setError(Object.values(err.errors).flat().join(" "));
      else setError(err instanceof ApiError ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing) return;
    const message = editing.recurs_weekly ? t("confirm_delete_series") : t("confirm_delete");
    if (!(await confirm({ message, danger: true }))) return;
    await api.deleteLesson(editing.lesson_id);
    onSaved();
  }

  const selectedStudent = students.find((s) => s.id === studentId);

  return (
    <Modal open onClose={onClose} title={editing ? t("edit_lesson") : t("new_lesson")}>
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

        <Field label={t("student_label")}>
          <div className="relative">
            <Select
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value ? Number(e.target.value) : "")}
              className={selectedStudent ? "pl-7" : ""}
            >
              <option value="">–</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            {selectedStudent && (
              <span
                className="pointer-events-none absolute left-2.5 top-1/2 h-2.5 w-2.5 -translate-y-1/4 rounded-full"
                style={{ backgroundColor: studentColor(selectedStudent.id) }}
              />
            )}
          </div>
        </Field>

        <Field label={t("lesson_title")}>
          <Input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("lesson_title_ph")}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t("lesson_start")}>
            <Input
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </Field>
          <Field label={t("lesson_end")}>
            <Input
              type="datetime-local"
              required
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </Field>
        </div>

        {/* Duration quick-chips */}
        <div className="flex flex-wrap gap-1.5">
          {DURATIONS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              onClick={() => setDuration(minutes)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                durationMinutes === minutes
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-line text-ink-secondary hover:bg-surface-subtle"
              }`}
            >
              {minutes} {t("minutes_short")}
            </button>
          ))}
        </div>

        <Switch checked={recursWeekly} onChange={setRecursWeekly} label={t("repeats_weekly")} />

        {recursWeekly && (
          <Field label={t("repeat_until")} hint={t("repeat_until_hint")}>
            <DatePicker value={until} onChange={setUntil} />
          </Field>
        )}
        {editing?.recurs_weekly && (
          <p className="rounded-lg bg-info-bg px-3 py-2 text-xs text-info">{t("series_edit_note")}</p>
        )}

        <Field label={t("lesson_notes")}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>

        <div className="flex items-center justify-between gap-2">
          {editing ? (
            <button type="button" onClick={remove} className="text-sm font-medium text-danger hover:underline">
              {t("delete")}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" loading={busy} disabled={!studentId}>
              {t("save_changes")}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
