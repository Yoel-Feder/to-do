// Shared with the browser, so nothing here may import server code.

export const maxListName = 100;
export const maxCardTitle = 200;
export const maxDescription = 10_000;
export const maxLabelName = 50;
export const maxItemText = 200;
export const maxComment = 2000;

/** Each has a matching style in globals.css. */
export const labelColors = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "gray",
] as const;

export type LabelColor = (typeof labelColors)[number];
