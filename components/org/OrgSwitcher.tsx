"use client";

import { Building2, ChevronDown } from "lucide-react";
import type { OrgMembership } from "@/lib/api";
import { Dropdown } from "@/components/ui/Dropdown";

/**
 * Switch between the teacher's qurums. Renders nothing for the common
 * single-org case — the switcher only exists when there's a real choice.
 */
export function OrgSwitcher({
  memberships,
  org,
  onSelect,
}: {
  memberships: OrgMembership[];
  org: OrgMembership | null;
  onSelect: (id: number) => void;
}) {
  if (memberships.length < 2 || !org) return null;

  return (
    <Dropdown
      trigger={
        <span className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-muted">
          <Building2 size={14} />
          {org.name}
          <ChevronDown size={13} />
        </span>
      }
      items={memberships.map((m) => ({
        label: m.name,
        active: m.id === org.id,
        onSelect: () => onSelect(m.id),
      }))}
    />
  );
}
