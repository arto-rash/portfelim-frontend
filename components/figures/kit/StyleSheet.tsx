"use client";

import type { Look, ResolvedLook } from "@/lib/figures/look";
import { LookPicker, LookSwatch, type LookRow } from "./LookPicker";
import { Sheet } from "./Sheet";

/** The look of one element — tapped on the drawing or chosen from the list. Each tap applies at once. */
export function StyleSheet({ name, look, rows, onChange, onClose }: { name: string; look: ResolvedLook; rows: LookRow[]; onChange: (patch: Look) => void; onClose: () => void }) {
  return (
    <Sheet title={name} leading={<LookSwatch look={look} rows={rows} />} onClose={onClose}>
      <LookPicker look={look} rows={rows} onChange={onChange} />
    </Sheet>
  );
}
