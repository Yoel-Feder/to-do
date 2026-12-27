"use client";

import {
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import type { FormState } from "@/app/actions/boards";
import {
  cancelInvitation,
  invite,
  leaveBoard,
  removeMember,
  setMemberRole,
} from "@/app/actions/members";
import type { Invited, Member, Person } from "@/lib/members";
import { memberRoles, roleNames, type MemberRole } from "@/lib/roles";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { SaveForm } from "./save-form";

/** The button that opens the window with everyone on the board. */
export function Members({
  boardId,
  userId,
  isOwner,
  members,
  invited,
}: {
  boardId: string;
  userId: string;
  isOwner: boolean;
  members: Member[];
  invited: Invited[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // For when the row the keyboard was on is gone.
  const focusHeading = () => heading.current?.focus();

  return (
    <>
      <button
        type="button"
        className="quiet members-button"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="people" /> Members
        <span className="muted">{members.length}</span>
      </button>
      <dialog
        ref={dialog}
        className="members-dialog"
        aria-labelledby="members-title"
      >
        <header className="dialog-header">
          <h2 id="members-title" ref={heading} tabIndex={-1}>
            Members
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </header>
        {isOwner && <InviteForm boardId={boardId} />}
        <ul className="people">
          {members.map((member) => {
            const { id, role } = member;
            const isYou = id === userId;
            if (role === "owner" || !isOwner) {
              return (
                <PersonRow key={id} person={member} isYou={isYou}>
                  <span className="muted">{roleNames[role]}</span>
                </PersonRow>
              );
            }
            return (
              <PersonRow
                key={id}
                person={member}
                removal={{
                  label: `Remove ${member.name}`,
                  question: `Remove ${member.name}? They come off every card, and can’t open this board unless you invite them again.`,
                  confirm: "Remove",
                  remove: () => removeMember(boardId, id),
                  onRemoved: focusHeading,
                }}
              >
                <RoleSelect
                  name={member.name}
                  role={role}
                  save={(newRole) => setMemberRole(boardId, id, newRole)}
                />
              </PersonRow>
            );
          })}
        </ul>
        {invited.length > 0 && (
          <section aria-labelledby="invited-title">
            <h3 id="invited-title">Waiting for an answer</h3>
            <ul className="people">
              {invited.map((person) => (
                <PersonRow
                  key={person.id}
                  person={person}
                  removal={{
                    label: `Cancel the invitation for ${person.name}`,
                    question: `Cancel the invitation for ${person.name}?`,
                    confirm: "Cancel invitation",
                    remove: () => cancelInvitation(boardId, person.id),
                    onRemoved: focusHeading,
                  }}
                >
                  <span className="muted">{roleNames[person.role]}</span>
                </PersonRow>
              ))}
            </ul>
          </section>
        )}
        {!isOwner && <LeaveBoard boardId={boardId} />}
      </dialog>
    </>
  );
}

function InviteForm({ boardId }: { boardId: string }) {
  const email = useRef<HTMLInputElement>(null);
  const [sent, setSent] = useState(false);

  return (
    <SaveForm
      className="invite-form"
      save={(form) => {
        setSent(false);
        return invite(boardId, form);
      }}
      onSaved={(form) => {
        form.reset();
        setSent(true);
        email.current?.focus();
      }}
    >
      {(saving) => (
        <>
          <label className="invite-email">
            Invite by email
            <input
              ref={email}
              type="email"
              name="email"
              placeholder="name@example.com"
              autoComplete="off"
              required
            />
          </label>
          <label>
            Role
            <select name="role">
              {memberRoles.map((role) => (
                <option key={role} value={role}>
                  {roleNames[role]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={saving}>
            Invite
          </button>
          <p className="muted" role="status">
            {sent
              ? "Invited. They will see it on their My boards page."
              : "Editors can change lists and cards. Viewers can only look."}
          </p>
        </>
      )}
    </SaveForm>
  );
}

type Removal = {
  label: string;
  question: string;
  confirm: string;
  remove: () => Promise<FormState>;
  onRemoved: () => void;
};

/** Someone's name, with their role in `children`. */
function PersonRow({
  person,
  isYou,
  removal,
  children,
}: {
  person: Person;
  isYou?: boolean;
  removal?: Removal;
  children: ReactNode;
}) {
  const [view, setView] = useState<"start" | "asking" | "closed">("start");
  const [error, setError] = useState<string>();
  const [removing, startRemoving] = useTransition();

  if (removal && view === "asking") {
    return (
      <li className="notice">
        <p>{removal.question}</p>
        <div className="actions">
          <button
            type="button"
            className="quiet"
            autoFocus
            onClick={() => setView("closed")}
          >
            Keep
          </button>
          <button
            type="button"
            className="danger"
            disabled={removing}
            onClick={() =>
              startRemoving(async () => {
                const result = await removal.remove();
                if (result.error) setError(result.error);
                else removal.onRemoved();
              })
            }
          >
            {removal.confirm}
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
  return (
    <li className="person">
      <Avatar name={person.name} />
      <p>
        {person.name}
        {isYou && <span className="muted"> (you)</span>}
        {person.email && <span className="muted email">{person.email}</span>}
      </p>
      {children}
      {removal && (
        <button
          type="button"
          className="icon-button"
          aria-label={removal.label}
          autoFocus={view === "closed"}
          onClick={() => {
            setError(undefined);
            setView("asking");
          }}
        >
          <Icon name="close" />
        </button>
      )}
    </li>
  );
}

/** Saves as soon as another role is chosen. */
function RoleSelect({
  name,
  role,
  save,
}: {
  name: string;
  role: MemberRole;
  save: (role: MemberRole) => Promise<FormState>;
}) {
  // Goes back to `role` if saving is refused.
  const [shown, show] = useOptimistic(role);
  const [error, setError] = useState<string>();
  const [, startSaving] = useTransition();

  return (
    <>
      <select
        aria-label={`Role of ${name}`}
        value={shown}
        onChange={(event) => {
          const newRole = event.target.value as MemberRole;
          startSaving(async () => {
            show(newRole);
            const result = await save(newRole);
            startSaving(() => setError(result.error));
          });
        }}
      >
        {memberRoles.map((option) => (
          <option key={option} value={option}>
            {roleNames[option]}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}

function LeaveBoard({ boardId }: { boardId: string }) {
  const [view, setView] = useState<"start" | "asking" | "closed">("start");
  const [leaving, startLeaving] = useTransition();

  if (view !== "asking") {
    return (
      <button
        type="button"
        className="add risky"
        autoFocus={view === "closed"}
        onClick={() => setView("asking")}
      >
        Leave board
      </button>
    );
  }
  return (
    <div className="notice">
      <p>
        Leave this board? You come off every card, and need a new invitation to
        come back.
      </p>
      <div className="actions">
        <button
          type="button"
          className="quiet"
          autoFocus
          onClick={() => setView("closed")}
        >
          Stay
        </button>
        <button
          type="button"
          className="danger"
          disabled={leaving}
          onClick={() => startLeaving(() => leaveBoard(boardId))}
        >
          Leave board
        </button>
      </div>
    </div>
  );
}
