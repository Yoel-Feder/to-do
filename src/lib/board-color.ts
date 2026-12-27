export const boardColors = 6;

/** Which of the colors in globals.css a board has. It never changes. */
export function boardColor(id: string) {
  return parseInt(id.slice(0, 6), 16) % boardColors || 0;
}
