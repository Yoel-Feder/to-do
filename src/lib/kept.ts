/** Something being edited, and the ids of what came before it. */
export type Kept<T> = { item: T; before: string[] };

/**
 * `items`, plus the kept ones that are no longer in it, each still after the
 * same item as before.
 */
export function withKept<T extends { id: string }>(
  items: T[],
  kept: Kept<T>[],
) {
  const all = [...items];
  for (const { item, before } of kept) {
    if (all.some(({ id }) => id === item.id)) continue;
    const index = all.findLastIndex(({ id }) => before.includes(id));
    all.splice(index + 1, 0, item);
  }
  return all;
}
