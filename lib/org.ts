"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { OrgMembership, User } from "./api";
import { useAuth } from "./auth";

const STORAGE_KEY = "pf_org";

/** Memberships that actually count (approved, not suspended). */
export function activeMemberships(user: User | null | undefined): OrgMembership[] {
  return (user?.org_memberships ?? []).filter((m) => m.status === "active");
}

/**
 * The teacher's currently selected qurum (they can belong to several).
 * Selection persists in localStorage; falls back to the first active
 * membership, so single-org users never see a switcher. Everything is
 * memoized — pages hang fetch effects off `org`.
 */
export function useOrg() {
  const { user, loading } = useAuth();

  const [selectedId, setSelectedId] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? Number(raw) : null;
  });

  const memberships = useMemo(() => activeMemberships(user), [user]);

  const select = useCallback((id: number) => {
    setSelectedId(id);
    localStorage.setItem(STORAGE_KEY, String(id));
  }, []);

  const org = useMemo(
    () => memberships.find((m) => m.id === selectedId) ?? memberships[0] ?? null,
    [memberships, selectedId],
  );

  return { user, loading, memberships, org, select };
}
