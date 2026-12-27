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
import { startTransition, useOptimistic, useRef, useState } from "react";
import { moveCard } from "@/app/actions/cards";
import type { List } from "@/lib/boards";
import type { Label } from "@/lib/labels";
import type { Member } from "@/lib/members";
import type { Role } from "@/lib/roles";
import { AddCard } from "./add-card";
import { AddList } from "./add-list";
import { CardDialog } from "./card-dialog";
import { CardFace } from "./card-face";
import { CardItem } from "./card-item";
import { CardView } from "./card-view";
import { ListHeader } from "./list-header";

/**
 * The board's lists. Cards can be dragged within a list or to another one.
 * For viewers, everything is only there to look at.
 */
export function BoardLists({
  boardId,
  userId,
  lists,
  labels,
  members,
  role,
}: {
  boardId: string;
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
  // The lists as they would be if the card were dropped now.
  const [dragged, setDragged] = useState<List[] | null>(null);
  const [cardId, setCardId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const shown = dragged ?? saved;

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
    const nextId = cardAfter(cards, id);
    const before = saved.find((other) => other.id === list.id);
    const unmoved =
      before?.cards.some((card) => card.id === id) &&
      cardAfter(before.cards, id) === nextId;
    if (unmoved) return;

    setError(undefined);
    startTransition(async () => {
      showSaving(
        shown.map((other) => (other === list ? { ...list, cards } : other)),
      );
      const result = await moveCard(id, list.id, nextId);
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
  const openCard = findCard(openId);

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
        onDragStart={({ active }) => setCardId(String(active.id))}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={stop}
      >
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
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
              onOpen={setOpenId}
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
      {openCard && !canEdit && (
        <CardView
          key={openCard.id}
          card={openCard}
          userId={userId}
          listName={findList(openId)?.name ?? ""}
          onClose={() => setOpenId(null)}
        />
      )}
      {openCard && canEdit && (
        <CardDialog
          key={openCard.id}
          card={openCard}
          userId={userId}
          role={role}
          listName={findList(openId)?.name ?? ""}
          boardLabels={labels}
          members={members}
          onClose={() => setOpenId(null)}
          onDeleted={() => row.current?.focus()}
        />
      )}
    </>
  );
}

function ListColumn({
  list,
  userId,
  canEdit,
  onOpen,
  onDeleted,
}: {
  list: List;
  userId: string;
  canEdit: boolean;
  onOpen: (cardId: string) => void;
  onDeleted: () => void;
}) {
  const { setNodeRef } = useDroppable({ id: list.id, data: { isList: true } });

  return (
    <li ref={setNodeRef}>
      <ListHeader list={list} canEdit={canEdit} onDeleted={onDeleted} />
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
      {canEdit && <AddCard listId={list.id} listName={list.name} />}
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
