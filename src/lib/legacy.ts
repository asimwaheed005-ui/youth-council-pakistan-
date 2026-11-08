// SERVER-ONLY: used by legacy redirect routes at build time (generateStaticParams).
// Never import this from a client component — it pulls in the large migrated JSON.
import type { Metadata } from "next";
import wordpress from "./wordpress-content.json";
import legacyEvents from "./legacy-events.json";

export const LEGACY_POST_SLUGS: string[] = (wordpress.documents as { kind: string; slug: string }[])
  .filter((d) => d.kind === "post")
  .map((d) => d.slug);

export const LEGACY_EVENTS: { scope: string; slug: string }[] = (legacyEvents as { scope: string; slug: string }[]).map((e) => ({
  scope: e.scope,
  slug: e.slug,
}));

/** Old WordPress page slugs at the site root, mapped to their new home. */
export const LEGACY_PAGES: Record<string, string> = {
  "home-2": "/",
  home: "/",
  team: "/leadership",
  "presidents-message": "/leadership",
  "donor-dashboard": "/contact",
  "donation-failed": "/contact",
  "donation-confirmation": "/contact",
  "source-archive": "/blog",
};

export const postUrl = (slug: string) => `/blog/post?slug=${encodeURIComponent(slug)}`;
export const eventUrl = (slug: string) => `/events/view?slug=${encodeURIComponent(slug)}`;

export const redirectMetadata: Metadata = { title: "Redirecting…", robots: { index: false, follow: true } };
