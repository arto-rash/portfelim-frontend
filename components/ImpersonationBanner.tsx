"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import type { User } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { endImpersonation } from "@/lib/impersonation";

/**
 * Shown on every page while an admin is viewing the app as someone else, so
 * it is never unclear whose exams are being edited — and the way back is
 * always one tap away.
 */
export function ImpersonationBanner({ user }: { user: User }) {
  const { t } = useI18n();
  const [leaving, setLeaving] = useState(false);

  if (!user.impersonated_by) return null;

  return (
    <div className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-warning px-4 py-1.5 text-center text-xs font-medium text-white">
      <span className="inline-flex items-center gap-1.5">
        <Eye size={13} />
        {t("impersonation_viewing_as").replace("{name}", user.name)}
      </span>
      <button
        type="button"
        disabled={leaving}
        onClick={() => {
          setLeaving(true);
          void endImpersonation();
        }}
        className="rounded-full bg-white/20 px-2.5 py-0.5 font-semibold hover:bg-white/30 disabled:opacity-60"
      >
        {t("impersonation_back")}
      </button>
    </div>
  );
}
