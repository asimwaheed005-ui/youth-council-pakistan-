import { Redirect } from "@/components/site/redirect";
import { LEGACY_PAGES, LEGACY_POST_SLUGS, postUrl, redirectMetadata } from "@/lib/legacy";

// Root-level WordPress URLs (/<post-slug>/, /home-2/, /team/ …) → their new location.
export const dynamicParams = false;
export const metadata = redirectMetadata;
export function generateStaticParams() {
  return [...LEGACY_POST_SLUGS, ...Object.keys(LEGACY_PAGES)].map((legacy) => ({ legacy }));
}

export default async function LegacyRoot({ params }: { params: Promise<{ legacy: string }> }) {
  const { legacy } = await params;
  return <Redirect to={LEGACY_PAGES[legacy] ?? postUrl(legacy)} />;
}
