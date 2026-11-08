import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui/feedback";
import { EventDetail } from "./event-detail";

export const metadata: Metadata = { title: "Event" };

export default function EventViewPage() {
  return (
    <Suspense fallback={<LoadingBlock className="min-h-[60vh]" />}>
      <EventDetail />
    </Suspense>
  );
}
