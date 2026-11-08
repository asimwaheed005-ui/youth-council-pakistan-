"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowUpRight, CalendarDays, Globe2, MapPin, Search, Sparkles, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { YcpEvent } from "@/lib/types";
import { PageHero } from "@/components/site/chrome";
import { EVENT_CARD_FIELDS, EventCard, ScopeTabs, SkeletonGrid, eventDateText, eventHref, isUpcoming, scopeLabel } from "@/components/site/events";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

export function EventsView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const scopeParam = params.get("scope");
  const scope = scopeParam === "domestic" || scopeParam === "international" ? scopeParam : "all";
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  const events = useAsync(async () => {
    const { data, error } = await supabase
      .from("events")
      .select(EVENT_CARD_FIELDS)
      .eq("status", "published")
      .order("starts_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as YcpEvent[];
  }, []);

  const inScope = useMemo(() => (events.data ?? []).filter((e) => scope === "all" || e.scope === scope), [events.data, scope]);
  const categories = useMemo(() => ["All", ...Array.from(new Set(inScope.map((e) => e.category).filter(Boolean) as string[])).sort()], [inScope]);
  const q = query.trim().toLowerCase();
  const filtered = inScope.filter(
    (e) => (category === "All" || e.category === category) && (!q || `${e.title} ${e.city ?? ""} ${e.summary ?? ""} ${e.category ?? ""}`.toLowerCase().includes(q)),
  );
  const upcoming = filtered.filter(isUpcoming).sort((a, b) => +new Date(a.starts_at!) - +new Date(b.starts_at!));
  const past = filtered.filter((e) => !isUpcoming(e));
  const filtersActive = category !== "All" || !!q;
  const featured = !filtersActive ? past.find((e) => e.is_featured) : undefined;
  const grid = past.filter((e) => e.id !== featured?.id);

  const setScope = (v: string) => {
    setCategory("All");
    router.replace(v === "all" ? pathname : `${pathname}?scope=${v}`, { scroll: false });
  };

  const heading =
    scope === "domestic" ? <>Local voices. <span className="text-forest-600">Meaningful change.</span></>
    : scope === "international" ? <>Shared ideas. <span className="text-forest-600">Beyond borders.</span></>
    : <>Our moments. <span className="text-forest-600">Our shared journey.</span></>;

  return (
    <>
      <PageHero
        eyebrow={scope === "all" ? "Events" : `${scopeLabel(scope)} events`}
        crumbs={[{ label: "Events", href: scope === "all" ? undefined : "/events" }, ...(scope === "all" ? [] : [{ label: scopeLabel(scope) }])]}
        title={heading}
        description="Conferences, forums, delegations and community gatherings — documented with reports and photographs."
      />

      <section className="pb-20 sm:pb-28">
        <div className="container-x">
          <div className="sticky top-[72px] z-20 -mx-4 mb-8 border-b border-ink/[0.06] bg-paper/90 px-4 py-4 backdrop-blur-xl sm:mx-0 sm:rounded-3xl sm:border sm:bg-white/80 sm:px-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <ScopeTabs value={scope} onChange={setScope} />
              <label className="relative block w-full lg:w-80">
                <span className="sr-only">Search events</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                <input className="input rounded-full pl-10 pr-10" placeholder="Search events, cities, topics…" value={query} onChange={(e) => setQuery(e.target.value)} />
                {query && <button className="absolute right-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink" aria-label="Clear search" onClick={() => setQuery("")}><X className="h-4 w-4" /></button>}
              </label>
            </div>
            {categories.length > 2 && (
              <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1" role="group" aria-label="Filter by topic">
                {categories.map((c) => (
                  <button key={c} onClick={() => setCategory(c)} aria-pressed={category === c} className={cn("chip shrink-0 px-3 py-1 text-xs", category === c && "chip-active")}>{c}</button>
                ))}
              </div>
            )}
          </div>

          {events.error ? (
            <ErrorState message={events.error} onRetry={events.reload} />
          ) : events.loading ? (
            <SkeletonGrid count={6} />
          ) : !filtered.length ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No events match"
              text="Try a different search term, topic or scope."
              action={<button className="btn btn-primary" onClick={() => { setQuery(""); setCategory("All"); setScope("all"); }}>Clear filters</button>}
            />
          ) : (
            <div className="space-y-14">
              {upcoming.length > 0 && (
                <div>
                  <h2 className="mb-6 flex items-center gap-3 text-2xl font-bold"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-forest-500" /> Coming up</h2>
                  <div className="grid gap-4">
                    {upcoming.map((e) => (
                      <Link key={e.id} href={eventHref(e)} className="group grid items-center gap-5 rounded-[1.75rem] bg-white p-4 ring-1 ring-ink/[0.07] transition hover:ring-forest-300 sm:grid-cols-[110px_1fr_auto] sm:p-5">
                        <div className="flex h-24 w-full flex-col items-center justify-center rounded-2xl bg-forest-900 text-white sm:w-[110px]">
                          <span className="text-xs font-semibold uppercase tracking-wider text-volt">{new Date(e.starts_at!).toLocaleString("en-GB", { month: "short" })}</span>
                          <span className="font-display text-4xl font-bold">{new Date(e.starts_at!).getDate()}</span>
                        </div>
                        <div>
                          <h3 className="text-xl font-bold">{e.title}</h3>
                          <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-ink/55">
                            {e.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.city}</span>}
                            <span className="inline-flex items-center gap-1"><Globe2 className="h-3.5 w-3.5" />{scopeLabel(e.scope)}</span>
                          </p>
                          {e.summary && <p className="mt-2 line-clamp-2 text-sm text-ink/60">{e.summary}</p>}
                        </div>
                        <span className="btn btn-primary">Details <ArrowUpRight className="h-4 w-4" /></span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {featured && (
                <Link href={eventHref(featured)} className="group relative block overflow-hidden rounded-[2rem] bg-forest-950 text-white">
                  {featured.cover_image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={featured.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60 transition duration-700 group-hover:scale-105" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-forest-950 via-forest-950/80 to-transparent" />
                  <div className="relative max-w-2xl p-7 sm:p-12 lg:py-16">
                    <span className="badge bg-volt text-ink"><Sparkles className="h-3 w-3" /> Featured event</span>
                    <h2 className="mt-5 display-md">{featured.title}</h2>
                    {featured.summary && <p className="mt-4 line-clamp-3 text-white/75">{featured.summary}</p>}
                    <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/65">
                      <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{eventDateText(featured)}</span>
                      {featured.city && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{featured.city}</span>}
                    </p>
                    <span className="btn btn-volt mt-7">Explore the event <ArrowUpRight className="h-4 w-4" /></span>
                  </div>
                </Link>
              )}

              {grid.length > 0 && (
                <div>
                  <div className="mb-6 flex items-baseline justify-between gap-4">
                    <h2 className="text-2xl font-bold">{upcoming.length ? "Past events" : "The archive"}</h2>
                    <span className="text-sm text-ink/45" role="status">{past.length} {past.length === 1 ? "event" : "events"}</span>
                  </div>
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {grid.map((e) => <EventCard key={e.id} event={e} />)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
