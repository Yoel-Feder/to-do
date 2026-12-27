"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

const tabs = ["details", "comments"] as const;
export type CardTab = (typeof tabs)[number];

/**
 * The two halves of a card's window. The one that isn't shown is only hidden,
 * so what was typed in it stays.
 */
export function CardTabs({
  shown,
  onShow,
  commentCount,
  details,
  comments,
}: {
  shown: CardTab;
  onShow: (tab: CardTab) => void;
  commentCount: number;
  details: ReactNode;
  comments: ReactNode;
}) {
  const id = useId();
  const buttons = useRef<Partial<Record<CardTab, HTMLButtonElement | null>>>(
    {},
  );

  // As usual for tabs: Tab goes to the shown one, and the arrows switch.
  function handleKeyDown(event: KeyboardEvent) {
    const other = shown === "details" ? "comments" : "details";
    const next = {
      ArrowLeft: other,
      ArrowRight: other,
      Home: "details",
      End: "comments",
    }[event.key] as CardTab | undefined;
    if (!next) return;
    event.preventDefault();
    onShow(next);
    buttons.current[next]?.focus();
  }

  return (
    <>
      <div
        role="tablist"
        aria-label="Card"
        className="tabs"
        onKeyDown={handleKeyDown}
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            ref={(button) => {
              buttons.current[tab] = button;
            }}
            type="button"
            role="tab"
            id={`${id}-${tab}-tab`}
            aria-controls={`${id}-${tab}`}
            aria-selected={tab === shown}
            tabIndex={tab === shown ? 0 : -1}
            onClick={() => onShow(tab)}
          >
            {tab === "details" ? "Details" : "Comments"}
            {tab === "comments" && commentCount > 0 && (
              <span className="muted"> {commentCount}</span>
            )}
          </button>
        ))}
      </div>
      <div className="panels">
        {tabs.map((tab) => (
          <div
            key={tab}
            role="tabpanel"
            id={`${id}-${tab}`}
            aria-labelledby={`${id}-${tab}-tab`}
            className={tab === shown ? "panel" : "panel not-shown"}
          >
            {tab === "details" ? details : comments}
          </div>
        ))}
      </div>
    </>
  );
}
