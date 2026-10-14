/**
 * One way to make a MathLive formula field, used by both the Σ dialog
 * (components/MathInput) and a formula edited in place in the text
 * (components/editor/mathExtension), so they behave the same everywhere:
 *
 * - On a phone or tablet MathLive's own math keyboard opens by itself when the
 *   field is focused ("auto"); on a computer the real keyboard is used and
 *   nothing pops up. The field is scrolled clear of that keyboard.
 * - Return (the real key or the math keyboard's ⏎) commits: `onCommit`.
 * - MathLive's untranslated menu is off; the caret starts at the end.
 */

export type MathFieldEl = HTMLElement & {
  value: string;
  executeCommand?: (cmd: string) => void;
  menuItems?: unknown[];
  mathVirtualKeyboardPolicy?: string;
};

type Keyboard = EventTarget & { visible?: boolean; boundingRect?: DOMRect; hide?: () => void };

function keyboard(): Keyboard | null {
  return (window as unknown as { mathVirtualKeyboard?: Keyboard }).mathVirtualKeyboard ?? null;
}

/** Inside MathLive's on-screen keyboard (it is added to the page, not the field). */
export const inKeyboard = (el: EventTarget | null) => !!(el as Element | null)?.closest?.(".ML__keyboard");

export function hideKeyboard() {
  try {
    keyboard()?.hide?.();
  } catch {
    /* no keyboard */
  }
}

export async function createMathField(
  latex: string,
  { onCommit, style }: { onCommit?: () => void; style: Partial<CSSStyleDeclaration> },
): Promise<MathFieldEl> {
  const mod = await import("mathlive");
  const MFE = (mod as { MathfieldElement?: { fontsDirectory: string | null; soundsDirectory: string | null } }).MathfieldElement;
  if (MFE) {
    MFE.fontsDirectory = "https://cdn.jsdelivr.net/npm/mathlive/dist/fonts/";
    MFE.soundsDirectory = null;
  }
  const mf = document.createElement("math-field") as MathFieldEl;
  mf.value = latex;
  mf.setAttribute("math-virtual-keyboard-policy", "auto");
  Object.assign(mf.style, style);
  // No grey "containing group" box, and the brand colour for a selection.
  mf.style.setProperty("--contains-highlight-background-color", "transparent");
  mf.style.setProperty("--selection-background-color", "var(--brand-100)");
  try {
    mf.menuItems = [];
  } catch {
    /* older MathLive */
  }

  // Return commits. MathLive also sends "change" when the field is left; that
  // is not a commit here (each caller decides what leaving means).
  // One Return can arrive as both: it commits once.
  let last = -1000;
  const commit = () => {
    const now = performance.now();
    if (!onCommit || now - last < 400) return;
    last = now;
    onCommit();
  };
  mf.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && onCommit) {
      e.preventDefault();
      commit();
    }
  });
  mf.addEventListener("change", () => {
    if (document.activeElement === mf) commit();
  });

  // The math keyboard covers the bottom of a phone screen: keep the field above it.
  const kb = keyboard();
  if (kb) {
    const clear = () => {
      // A field that is gone needs no more of this.
      if (!mf.isConnected) {
        kb.removeEventListener("geometrychange", clear);
        return;
      }
      if (!kb.visible || !kb.boundingRect?.height) return;
      const field = mf.getBoundingClientRect();
      const top = kb.boundingRect.top || window.innerHeight - kb.boundingRect.height;
      if (field.bottom > top - 12) window.scrollBy({ top: field.bottom - top + 24, behavior: "smooth" });
    };
    kb.addEventListener("geometrychange", clear);
  }

  return mf;
}

/**
 * Focus the field with the caret after the formula (not the whole formula
 * selected) — or, in a new matrix with empty cells, in its first cell.
 */
export function focusAtEnd(mf: MathFieldEl) {
  requestAnimationFrame(() => {
    mf.focus();
    try {
      if (mf.value.includes("\\placeholder")) {
        mf.executeCommand?.("moveToMathfieldStart");
        mf.executeCommand?.("moveToNextPlaceholder");
      } else mf.executeCommand?.("moveToMathfieldEnd");
    } catch {
      /* noop */
    }
  });
}
