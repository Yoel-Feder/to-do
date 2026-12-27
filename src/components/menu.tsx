"use client";

import { useId, useRef, type ReactNode } from "react";
import { Icon } from "./icon";

/** A "⋯" button that opens a small window with the buttons in `children`. */
export function Menu({
  label,
  autoFocus,
  children,
}: {
  label: string;
  autoFocus?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const close = () => popover.current?.hidePopover();

  return (
    <>
      <button
        ref={button}
        type="button"
        className="icon-button"
        aria-label={label}
        autoFocus={autoFocus}
        popoverTarget={id}
      >
        <Icon name="more" />
      </button>
      <div
        ref={popover}
        id={id}
        popover="auto"
        className="menu"
        onBeforeToggle={(event) => {
          if (event.newState !== "open" || !button.current) return;
          const { bottom, right } = button.current.getBoundingClientRect();
          const { style } = event.currentTarget;
          style.top = `${bottom + 4}px`;
          style.right = `${document.documentElement.clientWidth - right}px`;
          // The menu stays put when the page scrolls, so it would lose its button.
          window.addEventListener("scroll", close, {
            capture: true,
            once: true,
          });
        }}
        // Close first, so the keyboard goes back to the "⋯" button before
        // the chosen action moves it on.
        onClickCapture={close}
      >
        {children}
      </div>
    </>
  );
}
