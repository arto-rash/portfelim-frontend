"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { ExamSheet } from "@/components/marketing/ExamSheet";
import { useI18n } from "@/lib/i18n";

/**
 * The hero's scroll choreography, told through the product itself: an exam
 * sheet rests beside the copy; as you scroll it straightens and glides to
 * center stage while the AI fills it in — the question types itself, options
 * land, the right answer gets ticked, a feedback note slides into the margin
 * and a gold grade stamps the corner. Then indigo ink floods out from behind
 * the sheet until it IS the screen, where the finale line lands.
 *
 * JS only feeds scroll progress in via CSS custom properties that are all 0
 * at rest — the first paint is correct at any width with no hydration jump.
 * Touch devices, reduced motion and short viewports get the static stack
 * (gated purely by CSS), where the same sheet plays the story as a timed
 * loop instead of a scrub.
 */

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Loops 0..1 while in view: play (5.5s) -> hold on the graded sheet -> reset. */
function useLoopProgress(ref: React.RefObject<HTMLElement | null>) {
  const [t, setT] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setT(1);
      return;
    }

    let raf = 0;
    let start = 0;
    const PLAY = 7000;
    const HOLD = 3600;

    const tick = (now: number) => {
      if (!start) start = now;
      const elapsed = (now - start) % (PLAY + HOLD);
      setT(clamp01(elapsed / PLAY));
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          start = 0;
          raf = requestAnimationFrame(tick);
        } else {
          cancelAnimationFrame(raf);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref]);

  return t;
}

export default function HeroStage({
  copy,
  finale,
}: {
  copy: ReactNode;
  /** One statement on the indigo field the ink becomes. */
  finale: ReactNode;
}) {
  const { t } = useI18n();
  const sectionRef = useRef<HTMLDivElement>(null);
  const staticRef = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const loopT = useLoopProgress(staticRef);

  // Track scroll progress through the pinned stage. Always attached; when the
  // stage is display:none (touch / reduced motion / short viewport) the
  // section has no height and p just stays 0.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const total = section.offsetHeight - window.innerHeight;
      const scrolled = Math.min(Math.max(-rect.top, 0), total);
      setP(total > 0 ? scrolled / total : 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", update);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const grow = easeOut(clamp01(p / 0.4)); // sheet: rest slot -> center stage
  const copyOut = clamp01(p / 0.3); // copy: fades and drifts aside
  const write = clamp01((p - 0.05) / 0.45); // the AI fills the sheet in
  const grade = clamp01((p - 0.54) / 0.24); // ticks, note, stamp
  const flood = smooth(clamp01((p - 0.84) / 0.12)); // ink swallows the screen
  const fin = clamp01((p - 0.9) / 0.09); // finale rises on the field

  return (
    <>
      {/* Static stack — touch devices, reduced motion and short viewports.
          The sheet plays the same story as a gentle loop. */}
      <div className="hero-static mx-auto max-w-[85rem] px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center [&_.hero-ctas]:justify-center">
          {copy}
          <div ref={staticRef} className="mx-auto mt-10 max-w-sm text-left">
            <ExamSheet write={clamp01(loopT / 0.55)} grade={clamp01((loopT - 0.6) / 0.32)} />
          </div>
        </div>
        <div className="mx-auto mt-12 max-w-3xl rounded-3xl bg-brand-700 px-6 py-12 text-center sm:px-10">
          {finale}
        </div>
      </div>

      {/* The pinned stage — fine pointers only, motion-safe. Tall on purpose:
          ~2 viewport-heights of scroll drive the story, so the writing and
          grading get room to breathe instead of flashing past. */}
      <div ref={sectionRef} className="hero-stage relative h-[300vh]">
        <div className="sticky top-0 h-screen overflow-hidden">
          {/* Copy: the LEFT column on desktop, above the sheet on smaller stages. */}
          <div
            className="hero-copy absolute inset-x-0 top-[6vh] z-10 px-6 text-center [&_.hero-ctas]:justify-center lg:inset-x-auto lg:left-0 lg:top-0 lg:flex lg:h-full lg:w-[50vw] lg:items-center lg:px-0 lg:pr-8 lg:pl-[max(1.5rem,calc((100vw-85rem)/2+2rem))] lg:text-left lg:[&_.hero-ctas]:justify-start"
            style={
              {
                "--co": copyOut,
                pointerEvents: copyOut > 0.6 ? "none" : "auto",
              } as CSSProperties
            }
          >
            <div>{copy}</div>
          </div>

          {/* The ink: floods out from behind the sheet until it is the screen. */}
          <div
            className="absolute left-1/2 top-1/2 z-20 h-[20vmax] w-[20vmax] rounded-full bg-brand-700"
            style={{
              transform: `translate(-50%, -50%) scale(${flood * 12})`,
              opacity: flood > 0 ? 1 : 0,
            }}
            aria-hidden
          />

          {/* The sheet. Resting slot + growth path live in CSS (.hero-sheet). */}
          <div
            className="hero-sheet absolute z-20"
            style={
              {
                "--g": grow,
                transform: `translateY(-50%) rotate(${4 - 4 * grow}deg) translateY(${-6 * flood}vh)`,
                opacity: 1 - flood,
              } as CSSProperties
            }
          >
            <ExamSheet write={write} grade={grade} />
          </div>

          {/* Finale, on the indigo field the ink became. */}
          <div
            className="absolute inset-0 z-30 grid place-items-center px-6 text-center"
            style={{
              opacity: fin,
              transform: `translateY(${28 * (1 - fin)}px)`,
              pointerEvents: fin > 0.5 ? "auto" : "none",
            }}
          >
            <div>{finale}</div>
            {/* Keep-going cue: the field looks like an ending, but the page
                continues below. */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/70" aria-hidden>
              <svg viewBox="0 0 24 24" className="h-6 w-6 animate-bounce" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          {/* The scroll cue — deliberately impossible to miss: scrolling IS
              what makes the AI write, so the cue says exactly that. Fades out
              once the visitor is clearly on their way. */}
          <div
            className="absolute bottom-7 left-1/2 z-30 -translate-x-1/2"
            style={{ opacity: Math.max(0, 1 - p * 2.2) }}
            aria-hidden
          >
            <div className="cue-bob flex items-center gap-2.5 rounded-full border border-brand-200 bg-white/90 py-2.5 pl-5 pr-4 shadow-lift backdrop-blur">
              <span className="text-sm font-semibold text-brand-700">{t("hero_scroll_cue")}</span>
              <span className="flex flex-col items-center -space-y-2.5 text-brand-600">
                <ChevronDown size={16} className="cue-chev" />
                <ChevronDown size={16} className="cue-chev" style={{ animationDelay: "160ms" }} />
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
