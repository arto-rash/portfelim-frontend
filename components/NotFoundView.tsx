"use client";

import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";

/**
 * Jabish's "not found", wherever something can't be found — a page, a test, a
 * quiz link. The joke rests on the mark being a pair of spectacles (he put
 * them on and still could not find it), so the mark is drawn large.
 */
export function NotFoundView({ title, body, action }: { title: string; body: string; action: { label: string; href: string } }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <LogoMark className="h-20 w-20" />
      <h1 className="mt-6 font-display text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
      <p className="mt-3 text-base text-ink-secondary">{body}</p>
      <Link
        href={action.href}
        className="mt-8 rounded-[var(--radius-control)] bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
      >
        {action.label}
      </Link>
    </div>
  );
}
