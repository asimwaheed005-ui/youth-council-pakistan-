"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import type { YcpEvent } from "@/lib/types";
import { EVENT_CARD_FIELDS, EventCard, SkeletonGrid } from "@/components/site/events";

export function RelatedEvents({ category }: { category: string }) {
  const { data, loading } = useAsync(async () => {
    const { data, error } = await supabase
      .from("events")
      .select(EVENT_CARD_FIELDS)
      .eq("status", "published")
      .eq("category", category)
      .order("created_at", { ascending: false })
      .limit(6);
    if (error) throw error;
    return (data ?? []) as unknown as YcpEvent[];
  }, [category]);

  if (!loading && !data?.length) return null;
  return (
    <section className="bg-paper-2/60 py-16 sm:py-24">
      <div className="container-x">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" />In action</p>
            <h2 className="mt-3 display-md">{category} events</h2>
          </div>
          <Link href="/events" className="btn btn-outline">All events <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
        {loading ? <SkeletonGrid count={3} /> : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data!.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        )}
      </div>
    </section>
  );
}
