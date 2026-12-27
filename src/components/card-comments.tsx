"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  addComment,
  deleteComment,
  editComment,
} from "@/app/actions/comments";
import { maxComment } from "@/lib/card-options";
import type { Card } from "@/lib/cards";
import type { Comment } from "@/lib/comments";
import type { Role } from "@/lib/roles";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { SaveForm } from "./save-form";
import { useFollowed } from "./use-followed";
import { useKept } from "./use-kept";

/** The card's comments as a chat: the user's own on the right, newest last. */
export function CardComments({
  card,
  userId,
  role,
}: {
  card: Card;
  userId: string;
  role: Role;
}) {
  const [comments, keep] = useKept(card.comments);
  const chat = useRef<HTMLDivElement>(null);

  return (
    <div className="comments">
      {/* Can be focused, so that the keyboard can scroll it. */}
      <div
        ref={chat}
        className="chat"
        role="group"
        aria-label="Comments"
        tabIndex={0}
      >
        {comments.length > 0 ? (
          <ol>
            {comments.map((comment) => (
              <Message
                key={comment.id}
                comment={comment}
                isYours={comment.authorId === userId}
                role={role}
                onEditing={(isEditing) => keep(comment.id, isEditing)}
                onDeleted={() => chat.current?.focus()}
              />
            ))}
          </ol>
        ) : (
          <p className="muted">No comments yet.</p>
        )}
      </div>
      {role !== "viewer" && (
        <SaveForm
          className="comment-form"
          save={(form) => addComment(card.id, form)}
          onSaved={(form) => {
            form.reset();
            // The chat is laid out from the bottom, so 0 is the newest comment.
            chat.current?.scrollTo({ top: 0 });
          }}
        >
          {(saving) => (
            <>
              <textarea
                name="text"
                aria-label="New comment"
                placeholder="Write a comment"
                maxLength={maxComment}
                rows={1}
                readOnly={saving}
                required
              />
              <button type="submit" className="quiet" disabled={saving}>
                Comment
              </button>
            </>
          )}
        </SaveForm>
      )}
    </div>
  );
}

function Message({
  comment,
  isYours,
  role,
  onEditing,
  onDeleted,
}: {
  comment: Comment;
  isYours: boolean;
  role: Role;
  onEditing: (isEditing: boolean) => void;
  onDeleted: () => void;
}) {
  const { id, authorName, text, createdAt, edited } = comment;
  const field = useFollowed<HTMLTextAreaElement>(text);
  const [view, setView] = useState<"start" | "editing" | "asking" | "closed">(
    "start",
  );
  const [error, setError] = useState<string>();
  const [deleting, startDeleting] = useTransition();
  const close = () => {
    setError(undefined);
    setView("closed");
    onEditing(false);
  };

  // Browsers put the cursor before the text that is already there.
  useEffect(() => {
    if (view !== "editing") return;
    const end = field.current?.value.length ?? 0;
    field.current?.setSelectionRange(end, end);
  }, [view, field]);

  const canEdit = isYours && role !== "viewer";
  const canDelete = canEdit || role === "owner";
  const whose = isYours ? "your" : `${authorName}’s`;

  if (view === "editing" && canEdit) {
    return (
      <li className="message yours">
        <SaveForm
          className="comment-form"
          save={(form) => editComment(id, form)}
          onSaved={close}
          onEscape={close}
        >
          {(saving) => (
            <>
              <textarea
                ref={field}
                name="text"
                aria-label="Your comment"
                defaultValue={text}
                maxLength={maxComment}
                rows={1}
                readOnly={saving}
                autoFocus
                required
              />
              <button type="submit" disabled={saving}>
                Save
              </button>
              <button type="button" className="quiet" onClick={close}>
                Cancel
              </button>
            </>
          )}
        </SaveForm>
      </li>
    );
  }
  return (
    <li className={isYours ? "message yours" : "message"}>
      {!isYours && <Avatar name={authorName} />}
      <div className="bubble">
        <p className={isYours ? "hidden" : "author"}>
          {isYours ? "You" : authorName}
        </p>
        <p className="comment">{text}</p>
        <p className="muted">
          <time dateTime={new Date(createdAt).toISOString()}>
            {timeFormat.format(createdAt)}
          </time>
          {edited && " · edited"}
        </p>
      </div>
      {view === "asking" && canDelete ? (
        <div className="ask">
          <p>Delete {whose} comment for good?</p>
          <div className="actions">
            <button type="button" className="quiet" autoFocus onClick={close}>
              Keep
            </button>
            <button
              type="button"
              className="danger"
              disabled={deleting}
              onClick={() =>
                startDeleting(async () => {
                  const result = await deleteComment(id);
                  if (result.error) setError(result.error);
                  else onDeleted();
                })
              }
            >
              Delete
            </button>
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </div>
      ) : (
        canDelete && (
          <div className="item-actions">
            {canEdit && (
              <button
                type="button"
                className="icon-button"
                aria-label={`Edit your comment: ${text}`}
                autoFocus={view === "closed"}
                onClick={() => {
                  setView("editing");
                  onEditing(true);
                }}
              >
                <Icon name="pencil" />
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label={`Delete ${whose} comment: ${text}`}
              autoFocus={view === "closed" && !canEdit}
              onClick={() => setView("asking")}
            >
              <Icon name="trash" />
            </button>
          </div>
        )
      )}
    </li>
  );
}

// In the visitor's time zone. The server never shows these, as a card's window
// is closed until it is clicked.
const timeFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});
