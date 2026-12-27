/**
 * Every card has a place in one order for the whole board, and each list shows
 * its cards in that order. So a card that changes lists keeps its place.
 */
type Placed = { id: string; position: number };

export function inOrder<T extends Placed>(cards: T[]) {
  return cards.toSorted((a, b) => a.position - b.position);
}

/**
 * One list's cards with the card `id` put above `beforeId`, or at the bottom if
 * that is null or not there. They share out the places they already had, so
 * cards in other lists are left alone.
 */
export function reorder<T extends Placed>(
  cards: T[],
  id: string,
  beforeId: string | null,
) {
  const card = cards.find((other) => other.id === id);
  if (!card) return cards;
  const others = cards.filter((other) => other !== card);
  const index = others.findIndex((other) => other.id === beforeId);
  const moved = others.toSpliced(index < 0 ? others.length : index, 0, card);
  const places = inOrder(cards).map((other) => other.position);
  return moved.map((other, i) => ({ ...other, position: places[i] }));
}
