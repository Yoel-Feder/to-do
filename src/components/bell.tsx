"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { markRead } from "@/app/actions/notifications";
import type { Bell as BellState, Notification } from "@/lib/notifications";
import { Icon } from "./icon";
import { useLiveBell } from "./use-live-bell";

/** The bell with the number of unread notifications, and the list it opens. */
export function Bell({ loaded }: { loaded: BellState }) {
  const { unread, notifications } = useLiveBell(loaded);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  const close = () => popover.current?.hidePopover();

  return (
    <>
      <button
        ref={button}
        type="button"
        className="icon-button bell"
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
        }
        popoverTarget={id}
      >
        <Icon name="bell" />
        {unread > 0 && (
          <span className="badge" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>
      <span className="hidden" role="status">
        {unread > 0 &&
          `${unread} unread ${unread === 1 ? "notification" : "notifications"}`}
      </span>
      <div
        ref={popover}
        id={id}
        popover="auto"
        className="menu notifications"
        role="group"
        aria-label="Notifications"
        onBeforeToggle={(event) => {
          setOpen(event.newState === "open");
          if (event.newState !== "open" || !button.current) return;
          const { bottom } = button.current.getBoundingClientRect();
          event.currentTarget.style.top = `${bottom + 4}px`;
          // It stays put when the page scrolls, so it would lose its button.
          window.addEventListener("scroll", close, { once: true });
        }}
      >
        <header>
          <h2>Notifications</h2>
          {unread > 0 && (
            <button
              type="button"
              className="quiet"
              onClick={() => markRead(null)}
            >
              Mark all as read
            </button>
          )}
        </header>
        {notifications.length === 0 && (
          <p className="muted">Nothing yet. News about your boards shows here.</p>
        )}
        {/* Only while open, as the server doesn't know the visitor's time zone. */}
        {isOpen && notifications.length > 0 && (
          <ul>
            {notifications.map((notification) => (
              <li key={notification.id}>
                <Link
                  href={linkOf(notification)}
                  className={notification.read ? undefined : "unread"}
                  onClick={() => {
                    close();
                    if (!notification.read) markRead(notification.id);
                  }}
                >
                  {!notification.read && <span className="hidden">Unread: </span>}
                  <Sentence notification={notification} />
                  <time
                    className="muted"
                    dateTime={new Date(notification.createdAt).toISOString()}
                  >
                    {timeFormat.format(notification.createdAt)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function Sentence({ notification }: { notification: Notification }) {
  const { kind, role } = notification;
  const actor = <strong>{notification.actorName}</strong>;
  const board = <strong>{notification.boardName}</strong>;
  const card = <strong>{notification.cardTitle}</strong>;
  switch (kind) {
    case "invited":
      return <span>{actor} invited you to {board}</span>;
    case "accepted":
      return <span>{actor} accepted your invitation to {board}</span>;
    case "declined":
      return <span>{actor} declined your invitation to {board}</span>;
    case "assigned":
      return <span>{actor} assigned you to {card} on {board}</span>;
    case "commented":
      return <span>{actor} commented on {card} on {board}</span>;
    case "role":
      return (
        <span>
          {actor} made you {role === "editor" ? "an editor" : "a viewer"} on{" "}
          {board}
        </span>
      );
    case "removed":
      return <span>{actor} removed you from {board}</span>;
  }
}

function linkOf({ kind, boardId, cardId }: Notification) {
  if (kind === "invited" || kind === "removed") return "/";
  if (!cardId) return `/boards/${boardId}`;
  const tab = kind === "commented" ? "&tab=comments" : "";
  return `/boards/${boardId}?card=${cardId}${tab}`;
}

const timeFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});
