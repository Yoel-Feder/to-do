export const templates = [
  { id: "simple", name: "Simple", lists: ["To do", "Doing", "Done"] },
  {
    id: "weekly",
    name: "Weekly",
    lists: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ],
  },
  {
    id: "project",
    name: "Project",
    lists: ["Ideas", "Planned", "In progress", "Review", "Done"],
  },
  { id: "blank", name: "Blank", lists: [] },
];

export function findTemplate(id: unknown) {
  return templates.find((template) => template.id === id);
}
