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
import type { FormState } from "@/app/actions/boards";
import { moveCard, reorderCard } from "@/app/actions/cards";
import type { List } from "@/lib/boards";
import { inOrder, reorder } from "@/lib/card-order";
import type { Label } from "@/lib/labels";
import { AddCard } from "./add-card";
import { AddList } from "./add-list";
import { CardDialog } from "./card-dialog";
import { CardFace } from "./card-face";
import { CardItem } from "./card-item";
import { ListHeader } from "./list-header";

/**
 * The board's lists. A card dragged to another list keeps its place in the
 * order; one dragged within its list goes where it is dropped.
 */
export function BoardLists({
  boardId,
  lists,
  labels,
}: {
  boardId: string;
  lists: List[];
  labels: Label[];
}) {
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

  /** The list the card is in, wherever it is being dragged. */
  const homeOf = (id: unknown) =>
    saved.find((list) => list.cards.some((card) => card.id === id));

  function stop() {
    setDragged(null);
    setCardId(null);
  }

  // Only changes of list are handled here; the library shifts cards within one.
  function handleDragOver({ active, over }: DragOverEvent) {
    const to = findList(over?.id);
    const card = findCard(active.id);
    if (!to || !card || to.cards.includes(card)) return;

    setDragged(
      saved.map((list) => {
        const cards = list.cards.filter((other) => other.id !== card.id);
        return list.id === to.id
          ? { ...list, cards: inOrder([...cards, card]) }
          : { ...list, cards };
      }),
    );
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    stop();
    const id = String(active.id);
    const list = findList(id);
    if (!over || !list) return;

    const from = list.cards.findIndex((card) => card.id === id);
    if (from < 0) return;
    if (homeOf(id)?.id !== list.id) {
      save(shown, () => moveCard(id, list.id));
      return;
    }

    const to = list.cards.findIndex((card) => card.id === over.id);
    if (to < 0 || to === from) return;
    const nextId = cardAfter(arrayMove(list.cards, from, to), id);
    const cards = reorder(list.cards, id, nextId);
    save(
      shown.map((other) => (other === list ? { ...list, cards } : other)),
      () => reorderCard(id, nextId),
    );
  }

  function save(next: List[], action: () => Promise<FormState>) {
    setError(undefined);
    startTransition(async () => {
      showSaving(next);
      const result = await action();
      if (result.error) startTransition(() => setError(result.error));
    });
  }

  /**
   * The list the pointer is level with, even below its last card. In the list
   * the card came from, the nearest card. In another, the card's own place.
   */
  const findTarget: CollisionDetection = (args) => {
    const id = nearestList(args);
    if (id === undefined) return [];
    const list = shown.find((other) => other.id === id);
    if (homeOf(args.active.id)?.id !== id) {
      const isHere = list?.cards.some((card) => card.id === args.active.id);
      return [{ id: isHere ? args.active.id : id }];
    }
    const cards = args.droppableContainers.filter(
      (container) => container.data.current?.sortable?.containerId === id,
    );
    return cards.length > 0
      ? closestCenter({ ...args, droppableContainers: cards })
      : [{ id }];
  };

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
          className={cardId ? "lists dragging" : "lists"}
          aria-label="Lists"
          tabIndex={0}
        >
          {shown.map((list) => (
            <ListColumn
              key={list.id}
              list={list}
              onOpen={setOpenId}
              onDeleted={() => row.current?.focus()}
            />
          ))}
          <li className="add-list">
            <AddList boardId={boardId} listCount={lists.length} />
          </li>
        </ul>
        <DragOverlay>
          {card && (
            <div className="card-face dragging">
              <CardFace card={card} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {openCard && (
        <CardDialog
          key={openCard.id}
          card={openCard}
          listName={findList(openId)?.name ?? ""}
          boardLabels={labels}
          onClose={() => setOpenId(null)}
          onDeleted={() => row.current?.focus()}
        />
      )}
    </>
  );
}

function ListColumn({
  list,
  onOpen,
  onDeleted,
}: {
  list: List;
  onOpen: (cardId: string) => void;
  onDeleted: () => void;
}) {
  const { setNodeRef } = useDroppable({ id: list.id, data: { isList: true } });

  return (
    <li ref={setNodeRef}>
      <ListHeader list={list} onDeleted={onDeleted} />
      <SortableContext
        id={list.id}
        items={list.cards.map((card) => card.id)}
        strategy={verticalListSortingStrategy}
      >
        {list.cards.length > 0 && (
          <ul className="cards" aria-label={`Cards in ${list.name}`}>
            {list.cards.map((card) => (
              <CardItem key={card.id} card={card} onOpen={onOpen} />
            ))}
          </ul>
        )}
      </SortableContext>
      <AddCard listId={list.id} listName={list.name} />
    </li>
  );
}

function cardAfter(cards: { id: string }[], id: string) {
  return cards[cards.findIndex((card) => card.id === id) + 1]?.id ?? null;
}

function nearestList({
  collisionRect,
  droppableContainers,
  droppableRects,
  pointerCoordinates,
}: Parameters<CollisionDetection>[0]) {
  const x =
    pointerCoordinates?.x ?? collisionRect.left + collisionRect.width / 2;
  const distance = (id: string | number) => {
    const rect = droppableRects.get(id);
    return rect ? Math.max(rect.left - x, x - rect.right, 0) : Infinity;
  };
  const [list] = droppableContainers
    .filter((container) => container.data.current?.isList)
    .sort((a, b) => distance(a.id) - distance(b.id));
  return list?.id;
}
