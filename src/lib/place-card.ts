type Lists<C> = { id: string; cards: C[] }[];

/**
 * Where a card was dropped, on a board that may have changed while it was
 * dragged. `dropped` is the board as the user saw it, `latest` as it is now.
 * Returns the card's list, the id of the card below it if any, and the latest
 * board with the card there. That is undefined if the card or list is gone.
 */
export function placeCard<C extends { id: string }, L extends Lists<C>[number]>(
  dropped: Lists<C>,
  latest: L[],
  cardId: string,
) {
  const has = (list: { cards: C[] } | undefined, id: string) =>
    !!list?.cards.some((card) => card.id === id);
  const from = dropped.find((list) => has(list, cardId));
  if (!from) return null;

  const target = latest.find((list) => list.id === from.id);
  const card = latest
    .flatMap((list) => list.cards)
    .find(({ id }) => id === cardId);
  const below = from.cards.slice(
    from.cards.findIndex(({ id }) => id === cardId) + 1,
  );
  const nextId = below.find(({ id }) => has(target, id))?.id ?? null;
  if (!target || !card) return { listId: from.id, nextId };

  const lists = latest.map((list) => {
    const cards = list.cards.filter(({ id }) => id !== cardId);
    if (list === target) {
      const index = cards.findIndex(({ id }) => id === nextId);
      cards.splice(index < 0 ? cards.length : index, 0, card);
    }
    return { ...list, cards };
  });
  return { listId: from.id, nextId, lists };
}
