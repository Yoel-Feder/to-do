"use client";

import { useEffect, useRef, useState } from "react";
import type { Card } from "@/lib/cards";
import { Avatar } from "./avatar";
import { CardComments } from "./card-comments";
import { formatDay } from "./card-face";
import { CardTabs, type CardTab } from "./card-tabs";
import { Icon } from "./icon";

/** The window about a card for people who can only view the board. */
export function CardView({
  card,
  userId,
  listName,
  startTab,
  onClose,
}: {
  card: Card;
  userId: string;
  listName: string;
  startTab: CardTab;
  onClose: () => void;
}) {
  const { title, description, dueDate, labels, checklist, assignees } = card;
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState(startTab);
  const done = checklist.filter((item) => item.done).length;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="view-dialog"
      aria-labelledby="card-title"
      onClose={onClose}
    >
      <header className="dialog-header">
        <div>
          <h2 id="card-title">{title}</h2>
          <p className="muted">List: {listName}</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
      </header>
      <CardTabs
        shown={tab}
        onShow={setTab}
        commentCount={card.comments.length}
        details={
          // Can be focused, so that the keyboard can scroll it.
          <div className="view-details" tabIndex={0}>
            {assignees.length > 0 && (
              <section>
                <h3>Members</h3>
                <ul className="assigned">
                  {assignees.map(({ id, name }) => (
                    <li key={id} className="assignee">
                      <Avatar name={name} isYou={id === userId} />
                      <span>
                        {name}
                        {id === userId && <span className="muted"> (you)</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {labels.length > 0 && (
              <section>
                <h3>Labels</h3>
                <p className="labels">
                  {labels.map((label) => (
                    <span key={label.id} className="label" data-color={label.color}>
                      {label.name}
                    </span>
                  ))}
                </p>
              </section>
            )}
            {dueDate && (
              <section>
                <h3>Due date</h3>
                <p>{formatDay(dueDate)}</p>
              </section>
            )}
            <section>
              <h3>Description</h3>
              {description ? (
                <p className="description">{description}</p>
              ) : (
                <p className="muted">No description.</p>
              )}
            </section>
            {checklist.length > 0 && (
              <section>
                <h3>
                  Checklist{" "}
                  <span className="muted">
                    {done} of {checklist.length} done
                  </span>
                </h3>
                <ul className="rows">
                  {checklist.map((item) => (
                    <li key={item.id} className="tick">
                      <label>
                        <input type="checkbox" checked={item.done} disabled readOnly />
                        <span className={item.done ? "done" : undefined}>
                          {item.text}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        }
        comments={<CardComments card={card} userId={userId} role="viewer" />}
      />
    </dialog>
  );
}
