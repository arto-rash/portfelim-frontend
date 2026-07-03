"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { animate } from "framer-motion";
import { Skeleton } from "./Skeleton";

function CountUp({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) {
      setDisplay(value);
      return;
    }
    done.current = true;
    const controls = animate(0, value, {
      duration: 0.7,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [value]);

  return <>{display}</>;
}

const TONES = {
  default: "bg-brand-50 text-brand-600",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  premium: "bg-premium-bg text-premium",
} as const;

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  href,
  loading = false,
  tone = "default",
  action,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  hint?: string;
  href?: string;
  loading?: boolean;
  tone?: keyof typeof TONES;
  action?: React.ReactNode;
}) {
  const body = (
    <div className="flex items-start gap-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
        <Icon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        {loading ? (
          <>
            <Skeleton className="h-7 w-12" />
            <Skeleton className="mt-1.5 h-3 w-20" />
          </>
        ) : (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-2xl font-bold tracking-tight text-ink">
                {typeof value === "number" ? <CountUp value={value} /> : value}
              </span>
              {action}
            </div>
            <div className="truncate text-xs font-medium text-ink-muted">{label}</div>
            {hint && <div className="mt-0.5 truncate text-[11px] text-ink-muted">{hint}</div>}
          </>
        )}
      </div>
    </div>
  );

  const classes =
    "block rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card transition-all duration-200";

  if (href) {
    return (
      <Link href={href} className={`${classes} hover:-translate-y-0.5 hover:shadow-lift`}>
        {body}
      </Link>
    );
  }

  return <div className={classes}>{body}</div>;
}
