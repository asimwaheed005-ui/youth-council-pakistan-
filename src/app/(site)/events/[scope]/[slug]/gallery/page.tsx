import { Redirect } from "@/components/site/redirect";
import { LEGACY_EVENTS, eventUrl, redirectMetadata } from "@/lib/legacy";

// /events/<scope>/<slug>/gallery/ → /events/view?slug=<slug>
export const dynamicParams = false;
export const metadata = redirectMetadata;
export function generateStaticParams() {
  return LEGACY_EVENTS;
}

export default async function LegacyEventGallery({ params }: { params: Promise<{ scope: string; slug: string }> }) {
  const { slug } = await params;
  return <Redirect to={eventUrl(slug)} />;
}
