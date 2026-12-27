"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { answerInvitation } from "@/app/actions/members";
import type { Invitation } from "@/lib/members";
import { roleNames } from "@/lib/roles";

/** The invitations at the top of "My boards", to accept or decline. */
export function Invitations({ invitations }: { invitations: Invitation[] }) {
  const result = useRef<HTMLParagraphElement>(null);
  const [answered, setAnswered] = useState<
    Invitation & { accepted: boolean }
  >();

  return (
    <section className="invitations" aria-label="Invitations">
      {invitations.length > 0 && (
        <ul>
          {invitations.map((invitation) => (
            <InvitationRow
              key={invitation.boardId}
              invitation={invitation}
              onAnswered={(accepted) => {
                setAnswered({ ...invitation, accepted });
                // The button that was pressed is about to go.
                result.current?.focus();
              }}
            />
          ))}
        </ul>
      )}
      <p ref={result} role="status" tabIndex={-1}>
        {answered &&
          (answered.accepted ? (
            <>
              You joined “{answered.boardName}”.{" "}
              <Link href={`/boards/${answered.boardId}`}>Open the board</Link>
            </>
          ) : (
            `You declined the invitation to “${answered.boardName}”.`
          ))}
      </p>
    </section>
  );
}

function InvitationRow({
  invitation,
  onAnswered,
}: {
  invitation: Invitation;
  onAnswered: (accepted: boolean) => void;
}) {
  const { boardId, boardName, ownerName, role } = invitation;
  const [error, setError] = useState<string>();
  const [answering, startAnswering] = useTransition();

  const answer = (accept: boolean) =>
    startAnswering(async () => {
      const result = await answerInvitation(boardId, accept);
      if (result.error) setError(result.error);
      else onAnswered(accept);
    });

  return (
    <li className="invitation">
      <p>
        <strong>{ownerName}</strong> invited you to <strong>{boardName}</strong>
        <span className="muted">
          {roleNames[role]}:{" "}
          {role === "editor"
            ? "you can change its lists and cards."
            : "you can look, but not change anything."}
        </span>
      </p>
      <div className="actions">
        <button
          type="button"
          aria-label={`Accept the invitation to ${boardName}`}
          disabled={answering}
          onClick={() => answer(true)}
        >
          Accept
        </button>
        <button
          type="button"
          className="quiet"
          aria-label={`Decline the invitation to ${boardName}`}
          disabled={answering}
          onClick={() => answer(false)}
        >
          Decline
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </li>
  );
}
