"use client";

import { Briefcase, GraduationCap, School } from "lucide-react";
import type { Role } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

const ICONS: Record<Role, typeof School> = {
  teacher: School,
  hirer: Briefcase,
  student: GraduationCap,
};

/**
 * Registration account-type selector. Roles outside `enabledRoles` are hidden
 * until their part of the platform ships.
 */
export function RolePicker({
  value,
  onChange,
  enabledRoles,
}: {
  value: Role;
  onChange: (role: Role) => void;
  enabledRoles: Role[];
}) {
  const { t } = useI18n();

  if (enabledRoles.length < 2) return null;

  const options: { role: Role; label: string; description: string }[] = [
    { role: "teacher", label: t("role_teacher"), description: t("role_teacher_desc") },
    { role: "hirer", label: t("role_hirer"), description: t("role_hirer_desc") },
    { role: "student", label: t("role_student"), description: t("role_student_desc") },
  ];

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700">{t("account_type")}</label>
      <div className="mt-1 grid gap-2 sm:grid-cols-3">
        {options
          .filter((o) => enabledRoles.includes(o.role))
          .map((o) => {
            const Icon = ICONS[o.role];
            const active = value === o.role;
            return (
              <button
                key={o.role}
                type="button"
                onClick={() => onChange(o.role)}
                className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  active
                    ? "border-indigo-600 bg-indigo-50 text-indigo-900"
                    : "border-slate-300 text-slate-700 hover:border-slate-400"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icon size={16} className={active ? "text-indigo-600" : "text-slate-400"} />
                  {o.label}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">{o.description}</span>
              </button>
            );
          })}
      </div>
    </div>
  );
}
