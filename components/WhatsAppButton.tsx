"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { whatsappUrl } from "@/lib/contact";
import { track } from "@/components/analytics/PageViewTracker";

/**
 * Fixed WhatsApp button, bottom-right on every page — where the support chat
 * bubble used to be, and above the mobile tab bar like it was. The glyph is
 * WhatsApp's own mark (as in the fermachi landing); the green is theirs too,
 * because people recognise the button by it.
 */
export function WhatsAppButton() {
  const { t } = useI18n();
  const label = t("whatsapp_label");
  const pathname = usePathname();
  // While typing on a phone the keyboard leaves little room: the button steps aside.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && (el.matches("input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=true]") || el.tagName === "MATH-FIELD");
    const onIn = (e: FocusEvent) => setTyping(isField(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);
  // The new-exam form is a long column of fields with its own bottom bar, and
  // the test editor's figures fill the screen edge to edge: on a phone the
  // button would always cover one of them, so there it shows only on wide screens.
  // The profile editor has a save bar at the bottom too.
  const hideOnPhone = typing || pathname === "/new" || pathname === "/profile/public" || pathname.startsWith("/sets/");

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      onClick={() => track("whatsapp_click")}
      className={`fixed bottom-24 right-4 z-40 ${hideOnPhone ? "max-lg:hidden" : "flex"} lg:flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lift ring-1 ring-black/5 transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:bottom-5`}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7" aria-hidden="true">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.885-9.885 9.885M20.52 3.449C18.24 1.245 15.24 0 12.045 0 5.463 0 .104 5.359.101 11.892c0 2.096.549 4.14 1.595 5.945L0 24l6.335-1.652a11.882 11.882 0 005.723 1.459h.005c6.585 0 11.946-5.359 11.949-11.945a11.85 11.85 0 00-3.495-8.413" />
      </svg>
    </a>
  );
}
