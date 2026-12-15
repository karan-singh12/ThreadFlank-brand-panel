import type { TeamMember } from "../types";

export type MemberRole = TeamMember["role"];
export type AssignableRole = Exclude<MemberRole, "OWNER">;

/** What each role can do. Mirrors Backend/src/modules/Brand-panel/auth/brand-roles.ts. */
export const ROLES: { id: AssignableRole; label: string; blurb: string }[] = [
  { id: "MANAGER", label: "Manager", blurb: "everything except billing and the team" },
  { id: "CONTENT", label: "Content", blurb: "catalog, AI Studio, launches, store page and community" },
  { id: "ANALYST", label: "Analyst", blurb: "sees everything, including insights and invoices, changes nothing" },
  { id: "VIEWER", label: "Viewer", blurb: "can look but not change anything; no billing or deep insights" },
];

export const roleLabel = (role: MemberRole) => (role === "OWNER" ? "Owner" : ROLES.find((r) => r.id === role)?.label ?? role);
