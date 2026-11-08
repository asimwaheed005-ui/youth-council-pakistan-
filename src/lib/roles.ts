import type { AppRole } from "./types";

export const ROLES: AppRole[] = ["admin", "blog_manager", "marketing_manager", "registration_manager", "member"];
export const STAFF_ROLES: AppRole[] = ["admin", "blog_manager", "marketing_manager", "registration_manager"];

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrator",
  blog_manager: "Blog Manager",
  marketing_manager: "Marketing Manager",
  registration_manager: "Registration Manager",
  member: "Member",
};

export const ROLE_DESCRIPTIONS: Record<AppRole, string> = {
  admin: "Full access: users, roles, every module and the audit log.",
  blog_manager: "Writes, edits and publishes blog posts and manages categories.",
  marketing_manager: "Runs announcements, homepage content, events, FAQs, team, newsletter and inbox.",
  registration_manager: "Builds registration forms and reviews applications.",
  member: "Public account: can apply to forms and track their applications.",
};

export const ROLE_BADGE: Record<AppRole, string> = {
  admin: "bg-ink text-volt",
  blog_manager: "bg-sky-100 text-sky-800",
  marketing_manager: "bg-amber-100 text-amber-800",
  registration_manager: "bg-violet-100 text-violet-800",
  member: "bg-ink/5 text-ink/70",
};

/**
 * Which roles may open each admin area. This only drives navigation/UI —
 * the database policies enforce the same rules server-side.
 */
export const ACCESS = {
  dashboard: STAFF_ROLES,
  users: ["admin"],
  audit: ["admin"],
  blog: ["admin", "blog_manager"],
  categories: ["admin", "blog_manager"],
  events: ["admin", "marketing_manager"],
  announcements: ["admin", "marketing_manager"],
  homepage: ["admin", "marketing_manager"],
  subscribers: ["admin", "marketing_manager"],
  messages: ["admin", "marketing_manager"],
  faqs: ["admin", "marketing_manager"],
  team: ["admin", "marketing_manager"],
  forms: ["admin", "registration_manager"],
  submissions: ["admin", "registration_manager"],
  media: STAFF_ROLES,
} satisfies Record<string, AppRole[]>;

export type AccessArea = keyof typeof ACCESS;

export function canAccess(role: AppRole | null | undefined, area: AccessArea): boolean {
  return !!role && (ACCESS[area] as AppRole[]).includes(role);
}

export const isStaffRole = (role: AppRole | null | undefined) => !!role && STAFF_ROLES.includes(role);
