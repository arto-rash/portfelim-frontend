"use client";

import { NotFoundView } from "@/components/NotFoundView";
import { useI18n } from "@/lib/i18n";

/** 404: Cəbiş müəllim put his glasses on and still could not find it (components/NotFoundView). */
export default function NotFound() {
  const { t } = useI18n();

  return <NotFoundView title={t("nf_title")} body={t("nf_body")} action={{ label: t("nf_home"), href: "/" }} />;
}
