"use client";

import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { api, type StudentAssignment } from "@/lib/api";
import { RequireRole } from "@/components/RequireRole";
import { AssignmentRow } from "@/components/student/AssignmentRow";
import { useI18n } from "@/lib/i18n";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";

function Assignments() {
  const { t } = useI18n();
  const [assignments, setAssignments] = useState<StudentAssignment[] | null>(null);
  const [tab, setTab] = useState("active");

  useEffect(() => {
    api.studentAssignments().then(setAssignments).catch(() => setAssignments([]));
  }, []);

  if (!assignments) return <SkeletonRows />;

  const active = assignments.filter((a) => a.status === "open" || a.status === "upcoming");
  const done = assignments.filter((a) => a.status !== "open" && a.status !== "upcoming");
  const shown = tab === "active" ? active : done;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("assignments_title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("assignments_sub")}</p>

      {assignments.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={ClipboardCheck}
            title={t("no_assignments")}
            description={t("no_assignments_hint")}
            action={{ label: t("nav_classes"), href: "/student/classes" }}
          />
        </div>
      ) : (
        <>
          <div className="mt-5">
            <Tabs
              tabs={[
                { id: "active", label: `${t("tab_active")} (${active.length})` },
                { id: "done", label: `${t("tab_done")} (${done.length})` },
              ]}
              active={tab}
              onChange={setTab}
            />
          </div>

          {shown.length === 0 ? (
            <p className="mt-8 text-center text-sm text-ink-muted">
              {tab === "active" ? t("no_active_assignments") : t("no_done_assignments")}
            </p>
          ) : (
            <div className="mt-5 space-y-2">
              {shown.map((a) => (
                <AssignmentRow key={a.id} a={a} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function StudentAssignmentsPage() {
  return (
    <RequireRole roles={["student"]}>
      <Assignments />
    </RequireRole>
  );
}
