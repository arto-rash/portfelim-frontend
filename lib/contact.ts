/**
 * How people reach the team: WhatsApp, which replaced the in-house support
 * chat (2026-10-05). The greeting is pre-typed so the chat never opens on an
 * empty box, and so the founders can tell the message came from the site.
 *
 * The landing keeps the same number in its lib/contact.ts (CONTACT.phone).
 */
export const WHATSAPP_NUMBER = "994103120665";
export const WHATSAPP_GREETING = "Salam! Jabish haqqında sualım var.";

export const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_GREETING)}`;
