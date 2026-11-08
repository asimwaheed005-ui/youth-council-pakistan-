"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowUpRight, CalendarDays, ClipboardList, ExternalLink, Globe2, Images, MapPin, Share2, Tag } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync, useDocumentTitle } from "@/lib/hooks";
import { formatDateTime, stripHtml } from "@/lib/utils";
import type { YcpEvent, YcpForm } from "@/lib/types";
import { EVENT_CARD_FIELDS, EventCard, Lightbox, PhotoGrid, eventDateText, isUpcoming, scopeLabel } from "@/components/site/events";
import { EmptyState, ErrorState, LoadingBlock, useFeedback } from "@/components/ui/feedback";
import { RichContent } from "@/components/ui/rich-content";

type LinkedForm = Pick<YcpForm, "id" | "title" | "slug" | "description" | "closes_at" | "form_type">;

export function EventDetail() {
  const slug = useSearchParams().get("slug") ?? "";
  const { toast } = useFeedback();
  const [photo, setPhoto] = useState<number | null>(null);

  const result = useAsync(async () => {
    if (!slug) return null;
    const { data, error } = await supabase.from("events").select("*").eq("slug", slug).eq("status", "published").maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const event = data as YcpEvent;
    const [forms, related] = await Promise.all([
      supabase.from("forms").select("id,title,slug,description,closes_at,form_type").eq("event_id", event.id).eq("status", "open"),
      supabase
        .from("events")
        .select(EVENT_CARD_FIELDS)
        .eq("status", "published")
        .neq("id", event.id)
        .eq("scope", event.scope)
        .order("created_at", { ascending: false })
        .limit(3),
    ]);
    const openForms = ((forms.data ?? []) as LinkedForm[]).filter((f) => !f.closes_at || new Date(f.closes_at) > new Date());
    return { event, forms: openForms, related: (related.data ?? []) as unknown as YcpEvent[] };
  }, [slug]);

  const event = result.data?.event;
  useDocumentTitle(event?.title);

  if (result.loading) return <LoadingBlock className="min-h-[60vh]" label="Loading event…" />;
  if (result.error) return <div className="container-x py-20"><ErrorState message={result.error} onRetry={result.reload} /></div>;
  if (!event) {
    return (
      <div className="container-x py-24">
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" />}
          title="Event not found"
          text="This event may have been moved or unpublished."
          action={<Link href="/events" className="btn btn-primary">Browse all events</Link>}
        />
      </div>
    );
  }

  const photos = event.photos?.length ? event.photos : event.cover_image ? [{ src: event.cover_image }] : [];
  const forms = result.data!.forms;
  const related = result.data!.related;
  const upcoming = isUpcoming(event);

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: event!.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied to clipboard");
      }
    } catch { /* user cancelled */ }
  }

  return (
    <>
      <section className="relative overflow-hidden bg-forest-950 text-white">
        {event.cover_image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35 blur-[2px]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/80 to-forest-950/40" />
        <div className="container-x relative pb-14 pt-10 sm:pb-20 sm:pt-14">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/55">
            <Link href="/" className="hover:underline">Home</Link><span>/</span>
            <Link href="/events" className="hover:underline">Events</Link><span>/</span>
            <Link href={`/events?scope=${event.scope}`} className="hover:underline">{scopeLabel(event.scope)}</Link>
          </nav>
          <div className="mt-8 flex flex-wrap gap-2">
            <span className="badge bg-white/10 text-white">{event.scope === "international" ? <Globe2 className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}{scopeLabel(event.scope)}</span>
            {event.category && <span className="badge bg-white/10 text-white"><Tag className="h-3 w-3" />{event.category}</span>}
            {upcoming ? <span className="badge bg-volt text-ink">Upcoming</span> : <span className="badge bg-white/10 text-white/80">Past event</span>}
          </div>
          <h1 className="mt-5 max-w-4xl display-lg">{event.title}</h1>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-white/75">
            <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-volt" />{event.starts_at ? formatDateTime(event.starts_at) : eventDateText(event)}</span>
            {event.city && <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-volt" />{event.city}</span>}
            {photos.length > 0 && <span className="inline-flex items-center gap-2"><Images className="h-4 w-4 text-volt" />{photos.length} {photos.length === 1 ? "photo" : "photos"}</span>}
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="container-x grid gap-10 lg:grid-cols-[1fr_340px] lg:gap-14">
          <div className="min-w-0">
            {event.cover_image && (
              <button onClick={() => setPhoto(0)} className="group block w-full overflow-hidden rounded-[2rem] bg-paper-2" aria-label="Open photo gallery">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={event.cover_image} alt={event.title} className="max-h-[560px] w-full object-cover transition duration-700 group-hover:scale-[1.02]" />
              </button>
            )}
            {event.summary && !stripHtml(event.content).startsWith(event.summary.trim().slice(0, 80)) && <p className="mt-10 font-display text-2xl font-semibold leading-snug tracking-tight">{event.summary}</p>}
            {event.content ? (
              <RichContent html={event.content} className="mt-8" />
            ) : (
              <p className="mt-8 text-ink/60">A detailed report for this event has not been published. Browse the photographs below.</p>
            )}

            {photos.length > 1 && (
              <div className="mt-14">
                <div className="mb-6 flex items-baseline justify-between">
                  <h2 className="text-2xl font-bold">Photo gallery</h2>
                  <span className="text-sm text-ink/45">{photos.length} photos</span>
                </div>
                <PhotoGrid photos={photos} onOpen={setPhoto} title={event.title} />
              </div>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            {forms.length > 0 && (
              <div className="rounded-[1.75rem] bg-volt p-6">
                <p className="eyebrow text-forest-800">Registration open</p>
                <div className="mt-4 space-y-3">
                  {forms.map((f) => (
                    <Link key={f.id} href={`/register/form?slug=${encodeURIComponent(f.slug)}`} className="group flex items-start gap-3 rounded-2xl bg-white/70 p-4 transition hover:bg-white">
                      <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-forest-700" />
                      <span className="flex-1">
                        <span className="block font-semibold leading-snug">{f.title}</span>
                        {f.closes_at && <span className="mt-1 block text-xs text-ink/60">Closes {formatDateTime(f.closes_at)}</span>}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-ink/50 transition group-hover:text-ink" />
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <div className="card card-pad">
              <h2 className="text-base font-bold">At a glance</h2>
              <dl className="mt-4 space-y-4 text-sm">
                <div className="flex gap-3"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /><div><dt className="text-ink/50">Date</dt><dd className="font-semibold">{event.starts_at ? formatDateTime(event.starts_at) : eventDateText(event)}</dd></div></div>
                <div className="flex gap-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /><div><dt className="text-ink/50">Location</dt><dd className="font-semibold">{event.city || "Not stated"}</dd></div></div>
                <div className="flex gap-3"><Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /><div><dt className="text-ink/50">Scope</dt><dd className="font-semibold">{scopeLabel(event.scope)}</dd></div></div>
                {event.category && <div className="flex gap-3"><Tag className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /><div><dt className="text-ink/50">Topic</dt><dd className="font-semibold">{event.category}</dd></div></div>}
              </dl>
              <div className="mt-6 flex flex-wrap gap-2">
                <button onClick={share} className="btn btn-outline btn-sm"><Share2 className="h-3.5 w-3.5" /> Share</button>
                {photos.length > 0 && <button onClick={() => setPhoto(0)} className="btn btn-outline btn-sm"><Images className="h-3.5 w-3.5" /> View photos</button>}
                {event.source_url && <a href={event.source_url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink className="h-3.5 w-3.5" /> Original report</a>}
              </div>
            </div>
            {!upcoming && forms.length === 0 && (
              <div className="rounded-[1.75rem] bg-forest-900 p-6 text-white">
                <p className="font-bold">Want to be at the next one?</p>
                <p className="mt-1 text-sm text-white/65">Members hear about new events and delegations first.</p>
                <Link href="/join" className="btn btn-volt btn-sm mt-4">Become a member <ArrowUpRight className="h-3.5 w-3.5" /></Link>
              </div>
            )}
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="bg-paper-2/60 py-16 sm:py-24">
          <div className="container-x">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="display-md">More {scopeLabel(event.scope).toLowerCase()} events</h2>
              <Link href="/events" className="btn btn-outline"><ArrowLeft className="h-4 w-4" /> All events</Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </div>
        </section>
      )}

      <Lightbox photos={photos} index={photo} onClose={() => setPhoto(null)} onIndex={setPhoto} title={event.title} />
    </>
  );
}
