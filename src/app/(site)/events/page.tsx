import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui/feedback";
import { EventsView } from "./events-view";

export const metadata: Metadata = {
  title: "Events",
  description: "Conferences, forums, delegations and community events by Youth Council Pakistan — in Pakistan and around the world.",
};

export default function EventsPage() {
  return (
    <Suspense fallback={<LoadingBlock className="min-h-[60vh]" />}>
      <EventsView />
    </Suspense>
  );
}
