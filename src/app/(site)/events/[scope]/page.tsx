import { Redirect } from "@/components/site/redirect";
import { redirectMetadata } from "@/lib/legacy";

// /events/domestic/ and /events/international/ → /events?scope=…
export const dynamicParams = false;
export const metadata = redirectMetadata;
export function generateStaticParams() {
  return [{ scope: "domestic" }, { scope: "international" }];
}

export default async function LegacyEventScope({ params }: { params: Promise<{ scope: string }> }) {
  const { scope } = await params;
  return <Redirect to={`/events?scope=${scope}`} />;
}
