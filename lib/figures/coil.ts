import { r2 } from "./svg";

/**
 * One wire wound as a helix, seen a little from the side: the turns' back
 * halves (thin, pale, behind whatever the coil is wound on) and front halves
 * (bold, over it), each running on into the next — so it reads as a coil,
 * not a row of rings. Along x from x0 to x1 round the axis y = cy, or, with
 * `vertical`, along y from x0 to x1 round the axis x = cy. The drawings with
 * coils use it: the magnet's solenoid, the induction coil, a transformer.
 */
export function helix(x0: number, x1: number, cy: number, R: number, turns: number, vertical = false, tilt = 0.28) {
  const pitch = (x1 - x0) / turns;
  const along = (t: number): [number, number, number] => [x0 + (pitch * t) / (2 * Math.PI) + tilt * R * Math.sin(t), cy - R * Math.cos(t), Math.sin(t)];
  const at = (t: number): [number, number, number] => {
    const [a, b, z] = along(t);
    return vertical ? [b, a, z] : [a, b, z];
  };
  const back: string[] = [], front: string[] = [];
  let run: string[] = [], inFront: boolean | null = null;
  const flush = () => {
    if (run.length > 1) (inFront ? front : back).push(`M${run.join("L")}`);
    run = [];
  };
  const n = turns * 48;
  for (let k = 0; k <= n; k++) {
    const [x, y, z] = at((2 * Math.PI * turns * k) / n);
    const isFront = z >= 0;
    if (inFront !== null && isFront !== inFront) {
      const last = run[run.length - 1];
      flush();
      run.push(last);
    }
    inFront = isFront;
    run.push(`${r2(x)} ${r2(y)}`);
  }
  flush();
  return { back: back.join(""), front: front.join(""), start: at(0), end: at(2 * Math.PI * turns), pitch };
}
