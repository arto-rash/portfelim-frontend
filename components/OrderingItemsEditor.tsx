"use client";

import { useRef, useState } from "react";
import { Markup } from "@/components/Markup";
import { SortableList } from "@/components/SortableList";
import { hasMarkup } from "@/lib/examMarkup";
import { useI18n } from "@/lib/i18n";

/**
 * The teacher's side of an ordering question: the items typed in their correct
 * order, which students then see shuffled.
 *
 * Carries its own id list because the rows are free-text and routinely
 * duplicate or sit empty while being typed — and Reorder tracks identity by
 * value, so two blank rows would be indistinguishable to it. The ids are
 * positional only at birth; from then on they travel with their row.
 */
export function OrderingItemsEditor({
  items,
  onReorder,
  onPatch,
  onRemove,
  onAdd,
}: {
  items: string[];
  onReorder: (next: string[]) => void;
  onPatch: (index: number, value: string) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  const counter = useRef(items.length);
  const [ids, setIds] = useState<number[]>(() => items.map((_, i) => i));

  // The parent can replace the list wholesale — loading a set, regenerating
  // with AI, switching question type. Adjusting state during render is React's
  // prescribed way to derive from props: it re-renders before committing, so
  // there is no flash, and the guard makes it terminate.
  if (ids.length !== items.length) {
    setIds(items.map((_, i) => ids[i] ?? counter.current++));
  }

  return (
    <div className="mt-3 space-y-2">
      <SortableList
        keys={ids}
        onReorder={(nextIds) => {
          onReorder(nextIds.map((id) => items[ids.indexOf(id as number)]));
          setIds(nextIds as number[]);
        }}
        handleLabel={(pos, total) => `${t("order_move_handle")} – ${pos + 1}/${total}`}
        announce={(pos, total) => `${t("order_moved_to")} ${pos + 1}/${total}`}
        rowClassName="items-start px-2 py-2"
        renderRow={(id, pos) => {
          const value = items[ids.indexOf(id as number)] ?? "";
          return (
            <>
              <span className="mt-2 w-5 shrink-0 text-sm font-medium text-slate-400">
                {pos + 1}.
              </span>
              <div className="min-w-0 flex-1">
                <input
                  value={value}
                  onChange={(e) => onPatch(ids.indexOf(id as number), e.target.value)}
                  className="w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-500"
                />
                {hasMarkup(value) && (
                  <Markup source={value} className="mt-1 block px-1 text-sm text-slate-500" />
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const at = ids.indexOf(id as number);
                  onRemove(at);
                  setIds((prev) => prev.filter((_, j) => j !== at));
                }}
                className="mt-2 shrink-0 px-1 text-slate-400 hover:text-red-600"
                title={t("delete")}
              >
                ✕
              </button>
            </>
          );
        }}
      />

      <button
        type="button"
        onClick={() => {
          onAdd();
          setIds((prev) => [...prev, counter.current++]);
        }}
        className="text-xs font-medium text-brand-600 hover:underline"
      >
        + {t("add_item")}
      </button>
      <p className="text-xs text-slate-400">{t("order_edit_hint")}</p>
    </div>
  );
}
