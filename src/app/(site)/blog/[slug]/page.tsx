import { Redirect } from "@/components/site/redirect";
import { LEGACY_POST_SLUGS, postUrl, redirectMetadata } from "@/lib/legacy";

// Old WordPress-era article URLs (/blog/<slug>/) → /blog/post?slug=<slug>
export const dynamicParams = false;
export const metadata = redirectMetadata;
export function generateStaticParams() {
  return LEGACY_POST_SLUGS.map((slug) => ({ slug }));
}

export default async function LegacyBlogPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <Redirect to={postUrl(slug)} />;
}
