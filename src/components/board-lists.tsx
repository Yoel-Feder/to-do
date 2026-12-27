"use client";

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useRouter, useSearchParams } from "next/navigation";
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { moveCard } from "@/app/actions/cards";
import type { List } from "@/lib/boards";
import type { Card } from "@/lib/cards";
import type { Label } from "@/lib/labels";
import type { Member } from "@/lib/members";
import { placeCard } from "@/lib/place-card";
import type { Role } from "@/lib/roles";
import { AddCard } from "./add-card";
import { AddList } from "./add-list";
import { CardDialog } from "./card-dialog";
import { CardFace } from "./card-face";
import { CardItem } from "./card-item";
import type { CardTab } from "./card-tabs";
import { CardView } from "./card-view";
import { ListHeader } from "./list-header";
import { findUnsaved } from "./unsaved";
import { useKept } from "./use-kept";
import { useLiveBoard } from "./use-live-board";

/**
 * The board's lists. Cards can be dragged within a list or to another one.
 * For viewers, everything is only there to look at. Changes by others show up by
 * themselves, but never take away what the user is typing or dragging.
 */
export function BoardLists({
  boardId,
  version,
  userId,
  lists,
  labels,
  members,
  role,
}: {
  boardId: string;
  version: string;
  userId: string;
  lists: List[];
  labels: Label[];
  members: Member[];
  role: Role;
}) {
  const canEdit = role !== "viewer";
  const row = useRef<HTMLUListElement>(null);
  // What to show while a drop is being saved. Goes back to `lists` afterwards.
  const [saved, showSaving] = useOptimistic(lists);
  // A list being renamed or added to can be deleted by someone else.
  const [kept, keepList] = useKept(saved);
  // The lists when the card was picked up, and as they would be if it were
  // dropped now. Changes by others wait until then.
  const [start, setStart] = useState<List[]>([]);
  const [dragged, setDragged] = useState<List[] | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  // The open card as it last was, as someone else can delete it.
  const [open, setOpen] = useState<OpenCard | null>(null);
  const [error, setError] = useState<string>();
  const shown =
    dragged ??
    // The cards of a list that is only kept are gone, or on another list.
    kept.map((list) => (saved.includes(list) ? list : { ...list, cards: [] }));

  const router = useRouter();
  const isCutOff = useLiveBoard(boardId, version);
  const [isLeaving, setLeaving] = useState(false);
  // Loads the page again, which is now the login page or "not found". Waits if
  // that would lose something.
  useEffect(() => {
    if (!isCutOff || cardId !== null) return;
    if (isLeaving || findUnsaved(document).length === 0) router.refresh();
  }, [isCutOff, isLeaving, cardId, router]);

  const sensors = useSensors(
    // A small movement, or a short hold on a phone, tells dragging apart from
    // clicking and scrolling.
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    // Enter opens the card, so only Space picks it up.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: {
        start: ["Space"],
        cancel: ["Escape"],
        end: ["Space", "Enter", "Tab"],
      },
    }),
  );

  const findList = (id: unknown) =>
    shown.find(
      (list) => list.id === id || list.cards.some((card) => card.id === id),
    );
  const findCard = (id: unknown) =>
    shown.flatMap((list) => list.cards).find((card) => card.id === id);

  function stop() {
    setDragged(null);
    setCardId(null);
  }

  // Only changes of list are handled here; the library shifts cards within one.
  function handleDragOver({ active, over }: DragOverEvent) {
    const from = findList(active.id);
    const to = findList(over?.id);
    const card = findCard(active.id);
    if (!over || !from || !to || !card || from === to) return;

    const overIndex = to.cards.findIndex(({ id }) => id === over.id);
    const activeRect = active.rect.current.translated;
    const isBelow =
      !!activeRect && activeRect.top > over.rect.top + over.rect.height / 2;
    const index =
      overIndex < 0 ? to.cards.length : overIndex + (isBelow ? 1 : 0);

    setDragged(
      shown.map((list) => {
        if (list === from) {
          return { ...list, cards: list.cards.filter((c) => c !== card) };
        }
        if (list === to) {
          return { ...list, cards: list.cards.toSpliced(index, 0, card) };
        }
        return list;
      }),
    );
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    stop();
    const list = findList(active.id);
    if (!over || !list) return;

    const from = list.cards.findIndex((card) => card.id === active.id);
    const to = list.cards.findIndex((card) => card.id === over.id);
    const cards = to < 0 ? list.cards : arrayMove(list.cards, from, to);
    const id = String(active.id);
    const before = start.find((other) => other.id === list.id);
    const unmoved =
      before?.cards.some((card) => card.id === id) &&
      cardAfter(before.cards, id) === cardAfter(cards, id);
    if (unmoved) return;
    const place = placeCard([{ ...list, cards }], saved, id);
    if (!place) return;

    setError(undefined);
    startTransition(async () => {
      if (place.lists) showSaving(place.lists);
      const result = await moveCard(id, place.listId, place.nextId);
      if (result.error) startTransition(() => setError(result.error));
    });
  }

  const titleOf = (id: unknown) => findCard(id)?.title ?? "card";
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${titleOf(active.id)} is over ${findList(over.id)?.name}.`
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped ${titleOf(active.id)} in ${findList(over.id)?.name}.`
        : `Put ${titleOf(active.id)} back.`,
    onDragCancel: ({ active }) => `Put ${titleOf(active.id)} back.`,
  };

  const card = findCard(cardId);

  const openNow = findCard(open?.card.id);
  if (open && openNow && openNow !== open.card) {
    const listName = findList(openNow.id)?.name ?? open.listName;
    setOpen({ ...open, card: openNow, listName });
  }
  function handleOpen(id: string, tab: CardTab = "details") {
    const card = findCard(id);
    if (!card) return;
    setOpen({ card, listName: findList(id)?.name ?? "", canEdit, tab });
  }

  // A notification links to its card. Opens it once the page is there, and
  // takes it out of the address, so the same link works again.
  const search = useSearchParams();
  const linkedId = search.get("card");
  const linkedTab = search.get("tab") === "comments" ? "comments" : "details";
  const openLinked = useEffectEvent((id: string, tab: CardTab) => {
    handleOpen(id, tab);
    window.history.replaceState(null, "", window.location.pathname);
  });
  useEffect(() => {
    if (!linkedId) return;
    const timer = setTimeout(() => openLinked(linkedId, linkedTab));
    return () => clearTimeout(timer);
  }, [linkedId, linkedTab]);

  function handleClose() {
    setOpen(null);
    if (isCutOff) setLeaving(true);
  }
  const lost = isCutOff
    ? "You can’t use this board any more."
    : !openNow
      ? "This card was deleted."
      : !canEdit
        ? "You can only view this board now."
        : undefined;

  return (
    <>
      <DndContext
        id="board"
        sensors={sensors}
        collisionDetection={findTarget}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Press Enter to open. Press Space to pick up the card, the arrow keys to move it, Space to drop it, or Escape to put it back.",
          },
        }}
        onDragStart={({ active }) => {
          setStart(shown);
          setDragged(shown);
          setCardId(String(active.id));
        }}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={stop}
      >
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {isCutOff && (
          <div role="alert" className="notice">
            <p>
              You can’t use this board any more. Copy anything you want to keep
              before you leave this page.
            </p>
            <div className="actions">
              <button
                type="button"
                className="quiet"
                onClick={() => setLeaving(true)}
              >
                Leave page
              </button>
            </div>
          </div>
        )}
        <ul
          ref={row}
          className={
            !canEdit ? "lists view-only" : cardId ? "lists dragging" : "lists"
          }
          aria-label="Lists"
          tabIndex={0}
        >
          {shown.map((list) => (
            <ListColumn
              key={list.id}
              list={list}
              userId={userId}
              canEdit={canEdit}
              onOpen={handleOpen}
              onEditing={(isEditing) => keepList(list.id, isEditing)}
              onDeleted={() => row.current?.focus()}
            />
          ))}
          {canEdit && (
            <li className="add-list">
              <AddList boardId={boardId} listCount={lists.length} />
            </li>
          )}
        </ul>
        <DragOverlay>
          {card && (
            <div className="card-face dragging">
              <CardFace card={card} userId={userId} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {open && openNow && !open.canEdit && (
        <CardView
          key={open.card.id}
          card={openNow}
          userId={userId}
          listName={open.listName}
          startTab={open.tab}
          onClose={handleClose}
        />
      )}
      {open?.canEdit && (
        <CardDialog
          key={open.card.id}
          card={openNow ?? open.card}
          userId={userId}
          // Losing the right to edit must not close what is being typed in.
          role={role === "viewer" ? "editor" : role}
          listName={open.listName}
          startTab={open.tab}
          boardLabels={labels}
          members={members}
          lost={lost}
          onClose={handleClose}
          onDeleted={() => row.current?.focus()}
        />
      )}
    </>
  );
}

/** `canEdit` is whether it was opened to edit, which can be taken away since. */
type OpenCard = {
  card: Card;
  listName: string;
  canEdit: boolean;
  tab: CardTab;
};

function ListColumn({
  list,
  userId,
  canEdit,
  onOpen,
  onEditing,
  onDeleted,
}: {
  list: List;
  userId: string;
  canEdit: boolean;
  onOpen: (cardId: string) => void;
  onEditing: (isEditing: boolean) => void;
  onDeleted: () => void;
}) {
  const editing = useRef({ name: false, card: false });
  function handleEditing(what: "name" | "card", isEditing: boolean) {
    editing.current[what] = isEditing;
    onEditing(editing.current.name || editing.current.card);
  }
  const { setNodeRef } = useDroppable({ id: list.id, data: { isList: true } });

  return (
    <li ref={setNodeRef}>
      <ListHeader
        list={list}
        canEdit={canEdit}
        onEditing={(isEditing) => handleEditing("name", isEditing)}
        onDeleted={() => {
          onEditing(false);
          onDeleted();
        }}
      />
      <SortableContext
        id={list.id}
        items={list.cards.map((card) => card.id)}
        strategy={verticalListSortingStrategy}
      >
        {list.cards.length > 0 && (
          <ul className="cards" aria-label={`Cards in ${list.name}`}>
            {list.cards.map((card) => (
              <CardItem
                key={card.id}
                card={card}
                userId={userId}
                canEdit={canEdit}
                onOpen={onOpen}
              />
            ))}
          </ul>
        )}
      </SortableContext>
      {canEdit && (
        <AddCard
          listId={list.id}
          listName={list.name}
          onEditing={(isEditing) => handleEditing("card", isEditing)}
        />
      )}
    </li>
  );
}

function cardAfter(cards: { id: string }[], id: string) {
  return cards[cards.findIndex((card) => card.id === id) + 1]?.id ?? null;
}

/**
 * The list the pointer is level with, even below its last card, then the
 * nearest card in it.
 */
const findTarget: CollisionDetection = (args) => {
  const { collisionRect, droppableContainers, droppableRects } = args;
  const x =
    args.pointerCoordinates?.x ?? collisionRect.left + collisionRect.width / 2;
  const distance = (id: string | number) => {
    const rect = droppableRects.get(id);
    return rect ? Math.max(rect.left - x, x - rect.right, 0) : Infinity;
  };
  const [list] = droppableContainers
    .filter((container) => container.data.current?.isList)
    .sort((a, b) => distance(a.id) - distance(b.id));
  if (!list) return [];

  const cards = droppableContainers.filter(
    (container) => container.data.current?.sortable?.containerId === list.id,
  );
  return cards.length > 0
    ? closestCenter({ ...args, droppableContainers: cards })
    : [{ id: list.id }];
};
