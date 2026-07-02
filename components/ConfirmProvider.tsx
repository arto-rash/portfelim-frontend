"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

type Options = { title?: string; message: string; confirmLabel?: string; danger?: boolean };
type ConfirmFn = (opts: Options) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [state, setState] = useState<{ opts: Options; resolve: (v: boolean) => void } | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (opts) => new Promise<boolean>((resolve) => setState({ opts, resolve })),
    [],
  );

  function close(value: boolean) {
    state?.resolve(value);
    setState(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {/* z-60: a confirm can stack on top of a regular Modal (z-50). */}
      <Modal open={state !== null} onClose={() => close(false)} size="sm" zIndex={60}>
        {state && (
          <>
            {state.opts.title && (
              <h2 className="font-display text-base font-bold text-ink">{state.opts.title}</h2>
            )}
            <p className={`text-sm text-ink-secondary ${state.opts.title ? "mt-1" : ""}`}>
              {state.opts.message}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => close(false)}>
                {t("cancel")}
              </Button>
              <Button variant={state.opts.danger ? "danger" : "primary"} onClick={() => close(true)}>
                {state.opts.confirmLabel ?? t("confirm")}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
