"use client";

import { useState } from "react";

/**
 * A short burst of paper for a moment worth marking.
 *
 * Hand-rolled rather than a dependency: this is forty absolutely-positioned
 * divs and one keyframe, and it only ever runs once, on one screen.
 *
 * The pieces are generated in a state initialiser so their random positions are
 * fixed for the life of the component — recomputing them on every render would
 * make each piece jump to a new place mid-fall. Nothing here is server-rendered,
 * so the randomness cannot cause a hydration mismatch.
 *
 * Brand colours only. Confetti in arbitrary hues reads as a third-party widget
 * dropped into the page.
 */

const COLORS = ["#4F36DD", "#6963F3", "#868AFA", "#CBD0FE", "#FFFFFF"];
const PIECES = 40;

type Piece = {
  left: number;
  delay: number;
  duration: number;
  color: string;
  size: number;
  rotation: number;
  drift: number;
};

export function Confetti() {
  const [pieces] = useState<Piece[]>(() =>
    Array.from({ length: PIECES }, () => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
      duration: 2.4 + Math.random() * 1.6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: 6 + Math.random() * 6,
      rotation: Math.random() * 360,
      drift: (Math.random() - 0.5) * 120,
    })),
  );

  return (
    <div
      // Purely decorative, and it must never sit between a finger and a button.
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden"
    >
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece absolute top-0 block"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.6,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            // Read by the keyframes so each piece falls its own way.
            ["--confetti-drift" as string]: `${p.drift}px`,
            ["--confetti-spin" as string]: `${p.rotation + 540}deg`,
          }}
        />
      ))}
    </div>
  );
}
