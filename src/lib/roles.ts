// Shared with the browser, so nothing here may import server code.

/** What someone can be invited as. */
export const memberRoles = ["editor", "viewer"] as const;

export type MemberRole = (typeof memberRoles)[number];
/** The owner is whoever made the board. */
export type Role = "owner" | MemberRole;

export const roleNames: Record<Role, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};

export function parseMemberRole(value: unknown) {
  return memberRoles.find((role) => role === value) ?? null;
}
