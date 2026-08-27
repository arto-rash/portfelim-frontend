"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Gift, Mail, MessageCircle, Send, Share2, Sparkles } from "lucide-react";
import { api, type ReferralStatus } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { useI18n } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SkeletonPage } from "@/components/ui/Skeleton";

export default function InvitePage() {
  const { t } = useI18n();
  const [status, setStatus] = useState<ReferralStatus | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // Hiding the nav link is not hiding the page. Guarded here too, because a
    // flag that only removes links leaves this one typed URL away — and this
    // page's whole hero counts credits that are currently invisible.
    if (!FEATURES.referrals) {
      router.replace("/dashboard");

      return;
    }

    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    let active = true;
    api.referralStatus().then((s) => {
      if (!active) return;
      setStatus(s);
      setLink(`${window.location.origin}/register?ref=${s.code}`);
    });

    return () => {
      active = false;
    };
  }, [router]);

  const copy = useCallback(async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }, [link]);

  if (!FEATURES.referrals) return null;
  if (!status) return <SkeletonPage />;

  const message = t("invite_share_message");
  const full = `${message} ${link}`;
  const maxed = status.invited >= status.max;

  const openWhatsApp = () =>
    window.open(`https://wa.me/?text=${encodeURIComponent(full)}`, "_blank", "noopener,noreferrer");
  const openTelegram = () =>
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  const openEmail = () => {
    window.location.href = `mailto:?subject=${encodeURIComponent(t("invite_email_subject"))}&body=${encodeURIComponent(full)}`;
  };
  const nativeShare = async () => {
    try {
      await navigator.share({ title: t("invite_email_subject"), text: message, url: link });
    } catch {
      /* user dismissed the share sheet */
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Gift size={24} />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">{t("invite_title")}</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            {t("invite_lead_pre")} {status.credits_per_referral} {t("invite_lead_mid")} {status.max}
            {t("invite_lead_post")}
          </p>
        </div>
      </div>

      {/* Hero: progress + earnings */}
      <div className="mt-6 rounded-[var(--radius-card)] p-6 text-white shadow-card [background:var(--premium-gradient)]">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-3xl font-bold leading-none">
              {status.invited}
              <span className="text-white/60">/{status.max}</span>
            </div>
            <div className="mt-1.5 text-sm text-white/80">{t("invite_stat_joined")}</div>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1 text-3xl font-bold leading-none">
              <Sparkles size={20} className="text-white/80" />
              {status.credits_earned}
            </div>
            <div className="mt-1.5 text-sm text-white/80">{t("invite_stat_credits")}</div>
          </div>
        </div>

        <div className="mt-5 flex gap-1.5" aria-hidden>
          {Array.from({ length: status.max }).map((_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded-full transition-colors ${i < status.invited ? "bg-white" : "bg-white/25"}`}
            />
          ))}
        </div>

        {maxed && (
          <p className="mt-4 text-sm text-white/90">
            {t("invite_maxed_pre")} {status.max} {t("invite_maxed_post")}
          </p>
        )}
      </div>

      {/* Link + share */}
      <Card className="mt-4" padding="lg">
        <label htmlFor="invite-link" className="text-sm font-medium text-ink">
          {t("invite_link_label")}
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="invite-link"
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-[var(--radius-control)] border border-line bg-surface-muted px-3 py-2 text-sm text-ink-secondary outline-none"
          />
          <Button onClick={copy} iconLeft={copied ? <Check size={16} /> : <Copy size={16} />}>
            {copied ? t("copied") : t("invite_copy")}
          </Button>
        </div>

        <div className="mt-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {t("invite_share_label")}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" iconLeft={<MessageCircle size={16} />} onClick={openWhatsApp}>
              WhatsApp
            </Button>
            <Button variant="secondary" size="sm" iconLeft={<Send size={16} />} onClick={openTelegram}>
              Telegram
            </Button>
            <Button variant="secondary" size="sm" iconLeft={<Mail size={16} />} onClick={openEmail}>
              Email
            </Button>
            {canNativeShare && (
              <Button variant="secondary" size="sm" iconLeft={<Share2 size={16} />} onClick={nativeShare}>
                {t("invite_share_button")}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Who joined */}
      <Card className="mt-4" padding="lg">
        <div className="text-sm font-semibold text-ink">{t("invite_who")}</div>
        {status.referrals.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">{t("invite_empty")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {status.referrals.map((r, i) => (
              <li
                key={i}
                className="flex items-center justify-between rounded-lg border border-line bg-surface-subtle px-3 py-2"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-ink">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600">
                    {r.name.charAt(0).toUpperCase()}
                  </span>
                  {r.name}
                </span>
                {r.joined_at && (
                  <span className="text-xs text-ink-muted">{new Date(r.joined_at).toLocaleDateString()}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
