import { useSyncExternalStore } from "react";

/**
 * Today where the visitor is, like "2027-01-31". Null until the page has
 * loaded, as the server doesn't know their time zone.
 */
export function useToday() {
  return useSyncExternalStore(
    () => () => {},
    () => {
      const now = new Date();
      return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
        .map((part) => String(part).padStart(2, "0"))
        .join("-");
    },
    () => null,
  );
}
