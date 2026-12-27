import { useLayoutEffect, useRef } from "react";

/**
 * For a text box that starts with `saved`. When someone else changes that, the
 * box follows, unless something else was typed in it. Returns its ref.
 */
export function useFollowed<T extends HTMLInputElement | HTMLTextAreaElement>(
  saved: string,
) {
  const field = useRef<T>(null);
  const previous = useRef(saved);

  useLayoutEffect(() => {
    const box = field.current;
    // A date that is only half typed has no value yet.
    if (box && box.value === previous.current && !box.validity.badInput) {
      box.value = saved;
    }
    previous.current = saved;
  }, [saved]);

  return field;
}
