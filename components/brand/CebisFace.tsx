"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Cəbiş müəllim, looking back.
 *
 * The brand mark with two pupils added — the one place the "lenses are never
 * filled" rule is deliberately broken, because this is not the logo: it is
 * the mascot moment, used only where the interface has something human to
 * say (an empty result list, a missing page). Scarcity is what keeps it
 * charming instead of noisy.
 *
 * Two expressions, because a round pupil staring straight out reads as uncanny
 * rather than warm: "empty" closes the eyes into smiling arcs (sheepish — he
 * looked, there was nothing), while "idle" keeps generously sized pupils that
 * follow the cursor. Small dots stare; big pupils and curves have a mood.
 *
 * The lenses blink on a lazy 4–7s clock, all via rAF and CSS transforms — no
 * animation library. `prefers-reduced-motion` freezes everything.
 */

type Mood = "idle" | "empty" | "happy";

/** LogoMark's primary build, restated: 64-grid, lens r10 at (17,22)/(47,22). */
const LENS = { leftCx: 17, rightCx: 47, cy: 22, r: 10, stroke: 1.9 };
/** How far a pupil may wander from the lens centre, in grid units. */
const PUPIL_RANGE = 2.8;

export function CebisFace({
  mood = "idle",
  className,
  tone = "#4F36DD",
}: {
  mood?: Mood;
  className?: string;
  tone?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [pupil, setPupil] = useState({ x: 0, y: 0 });
  const [blinking, setBlinking] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // Cursor tracking. The listener is global on purpose: eyes that only react
  // once you are on top of them never get seen following you there.
  useEffect(() => {
    if (mood === "empty") return; // the eyes are shut in this mood

    let frame = 0;
    function onMove(e: PointerEvent) {
      if (reduced.current || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const el = svgRef.current;
        if (!el) return;
        const box = el.getBoundingClientRect();
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height * 0.34; // the lens line, not the box centre
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, dist / 160); // full deflection ~160px out
        setPupil({
          x: (dx / dist) * PUPIL_RANGE * reach,
          y: (dy / dist) * PUPIL_RANGE * reach,
        });
      });
    }

    window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [mood]);

  // The lazy blink. Random period so two faces on one page never sync up,
  // which would read as mechanical.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let alive = true;

    function schedule() {
      timer = setTimeout(() => {
        if (!alive || reduced.current) return schedule();
        setBlinking(true);
        setTimeout(() => {
          setBlinking(false);
          if (alive) schedule();
        }, 150);
      }, 4000 + Math.random() * 3000);
    }
    schedule();

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const tilt = mood === "empty" ? "rotate(-6 32 32)" : undefined;
  const lensSquash = blinking ? "scale(1 0.12)" : "scale(1 1)";

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 64 64"
      fill="none"
      className={`${mood === "happy" ? "cebis-bob" : ""} ${className ?? ""}`}
      aria-hidden
      focusable="false"
    >
      <g transform={tilt}>
        {/* temples */}
        <path d="M7 21.5 L1.8 20.8" stroke={tone} strokeWidth={LENS.stroke} strokeLinecap="round" />
        <path d="M57 21.5 L62.2 20.8" stroke={tone} strokeWidth={LENS.stroke} strokeLinecap="round" />
        {/* bridge */}
        <path
          d="M26.7 18 C29.5 15.8, 34.5 15.8, 37.3 18"
          stroke={tone}
          strokeWidth={LENS.stroke}
          strokeLinecap="round"
        />
        {/* lenses + pupils; each lens squashes as one unit when blinking */}
        {([LENS.leftCx, LENS.rightCx] as const).map((cx) => (
          <g
            key={cx}
            style={{
              transform: lensSquash,
              transformOrigin: `${cx}px ${LENS.cy}px`,
              transition: "transform 70ms ease-in",
            }}
          >
            <circle cx={cx} cy={LENS.cy} r={LENS.r} stroke={tone} strokeWidth={LENS.stroke} />
            {mood === "empty" ? (
              // A closed, curved eye — the difference between "sorry, nothing
              // here" and a blank stare.
              <path
                d={`M ${cx - 4.6} ${LENS.cy - 1} q 4.6 4.6 9.2 0`}
                stroke={tone}
                strokeWidth={1.9}
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <circle
                cx={cx + pupil.x}
                cy={LENS.cy + pupil.y}
                r={3.6}
                fill={tone}
                style={{ transition: "cx 60ms linear, cy 60ms linear" }}
              />
            )}
          </g>
        ))}
        {/* moustache */}
        <rect x={29.2} y={42} width={5.6} height={12} rx={0.8} fill={tone} />
      </g>
    </svg>
  );
}
