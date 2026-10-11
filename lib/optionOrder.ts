/**
 * Picked slugs in the order the options list them (məktəbəqədər, 1 … 11,
 * universitet), not the order they were ticked in.
 */
export function inOptionOrder(picked: string[], options?: { slug: string }[] | null): string[] {
  if (!options?.length) return picked;
  const at = new Map(options.map((o, i) => [o.slug, i]));
  return [...picked].sort((a, b) => (at.get(a) ?? Infinity) - (at.get(b) ?? Infinity));
}
