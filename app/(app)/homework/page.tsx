"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { FadeIn } from "@/components/ui/motion";
import { SetLibrary } from "@/components/exams/SetLibrary";
import { SharedList } from "@/components/exams/SharedList";

function Homework() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(searchParams.get("tab") === "shared" ? "shared" : "library");

  return (
    <FadeIn className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("homework_title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("homework_sub")}</p>
        </div>
        <Button href="/new?purpose=homework">+ {t("new_homework")}</Button>
      </div>

      <div className="mt-5">
        <Tabs
          tabs={[
            { id: "library", label: t("tab_library") },
            { id: "shared", label: t("tab_assigned") },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      {tab === "library" ? (
        <SetLibrary purpose="homework" newHref="/new?purpose=homework" />
      ) : (
        <SharedList kind="homework" />
      )}
    </FadeIn>
  );
}

export default function HomeworkPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense
        fallback={
          <div className="mx-auto mt-10 grid max-w-5xl gap-4 px-4 sm:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        }
      >
        <Homework />
      </Suspense>
    </RequireRole>
  );
}
