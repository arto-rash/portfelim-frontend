"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

type Options = { title?: string; message: string; confirmLabel?: string; danger?: boolean };
type ConfirmFn = (opts: Options) => Promise<boolean>;

/** A confirm with a second way out: "Save and leave" next to "Leave without saving". */
type ChoiceOptions = Options & { otherLabel: string };
export type Choice = "confirm" | "other" | "cancel";
type ChoiceFn = (opts: ChoiceOptions) => Promise<Choice>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);
const ChoiceContext = createContext<ChoiceFn>(async () => "cancel");

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [state, setState] = useState<{ opts: Options & { otherLabel?: string }; resolve: (v: Choice) => void } | null>(null);

  const choose = useCallback<ChoiceFn>((opts) => new Promise<Choice>((resolve) => setState({ opts, resolve })), []);
  const confirm = useCallback<ConfirmFn>(
    (opts) => new Promise<boolean>((resolve) => setState({ opts, resolve: (v) => resolve(v === "confirm") })),
    [],
  );

  function close(value: Choice) {
    state?.resolve(value);
    setState(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      <ChoiceContext.Provider value={choose}>
        {children}
        {/* z-60: a confirm can stack on top of a regular Modal (z-50). */}
        <Modal open={state !== null} onClose={() => close("cancel")} size="sm" zIndex={60}>
          {state && (
            <>
              {state.opts.title && (
                <h2 className="font-display text-base font-bold text-ink">{state.opts.title}</h2>
              )}
              <p className={`text-sm text-ink-secondary ${state.opts.title ? "mt-1" : ""}`}>
                {state.opts.message}
              </p>
              <div className={`mt-5 flex gap-2 ${state.opts.otherLabel ? "flex-col-reverse sm:flex-row sm:justify-end" : "justify-end"}`}>
                <Button variant="ghost" onClick={() => close("cancel")}>
                  {t("cancel")}
                </Button>
                {state.opts.otherLabel && (
                  <Button variant="ghost" className="!text-red-600 hover:!text-red-700" onClick={() => close("other")}>
                    {state.opts.otherLabel}
                  </Button>
                )}
                <Button variant={state.opts.danger ? "danger" : "primary"} onClick={() => close("confirm")}>
                  {state.opts.confirmLabel ?? t("confirm")}
                </Button>
              </div>
            </>
          )}
        </Modal>
      </ChoiceContext.Provider>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
export const useChoice = () => useContext(ChoiceContext);
