/** The fields with unsaved text. Ignores the form just saved, if any. */
export function findUnsaved(root: ParentNode, saved?: HTMLFormElement) {
  const fields = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "input:not([type=checkbox], [type=radio]), textarea",
  );
  const colors = root.querySelectorAll<HTMLInputElement>("[type=radio]");
  return [
    ...[...fields].filter(
      (field) => field.form !== saved && field.value !== field.defaultValue,
    ),
    ...[...colors].filter((color) => color.checked !== color.defaultChecked),
  ];
}
