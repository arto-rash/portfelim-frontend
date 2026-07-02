/** Deterministic per-student hue (golden-angle spacing keeps neighbours distinct). */
export function studentHue(id: number): number {
  return Math.round((id * 137.508) % 360);
}

export function studentColor(id: number): string {
  return `hsl(${studentHue(id)} 65% 55%)`;
}

export function studentBg(id: number): string {
  return `hsl(${studentHue(id)} 70% 95%)`;
}
