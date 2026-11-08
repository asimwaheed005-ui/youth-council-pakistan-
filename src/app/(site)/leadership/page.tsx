import type { Metadata } from "next";
import { LeadershipView } from "./leadership-view";

export const metadata: Metadata = {
  title: "Leadership & team",
  description: "Meet the president, advisors and executive team leading Youth Council Pakistan.",
};

export default function LeadershipPage() {
  return <LeadershipView />;
}
