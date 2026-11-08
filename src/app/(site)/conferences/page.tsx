import { Redirect } from "@/components/site/redirect";
import { redirectMetadata } from "@/lib/legacy";

export const metadata = redirectMetadata;

export default function LegacyRedirect() {
  return <Redirect to="/events?scope=international" />;
}
