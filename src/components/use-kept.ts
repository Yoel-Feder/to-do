import { useState } from "react";
import { withKept, type Kept } from "@/lib/kept";

/**
 * Keeps showing what the user is typing in, even if someone else deletes it.
 * Saving then says that it is gone, and what they typed can still be copied.
 * Call `keep` when the user starts and stops editing one of `items`.
 */
export function useKept<T extends { id: string }>(items: T[]) {
  const [kept, setKept] = useState<Kept<T>[]>([]);
  const all = withKept(items, kept);

  function keep(id: string, isEditing: boolean) {
    const index = all.findIndex((item) => item.id === id);
    setKept((others) => {
      const rest = others.filter(({ item }) => item.id !== id);
      if (!isEditing || index < 0) return rest;
      const before = all.slice(0, index).map((item) => item.id);
      return [...rest, { item: all[index], before }];
    });
  }

  return [all, keep] as const;
}
