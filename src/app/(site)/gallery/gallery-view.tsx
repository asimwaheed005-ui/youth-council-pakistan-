"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Images, MapPin } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import type { EventPhoto, YcpEvent } from "@/lib/types";
import { PageHero } from "@/components/site/chrome";
import { Lightbox, ScopeTabs, SkeletonGrid, eventDateText, eventHref, scopeLabel } from "@/components/site/events";
import { EmptyState, ErrorState } from "@/components/ui/feedback";

type Album = Pick<YcpEvent, "id" | "title" | "slug" | "scope" | "city" | "starts_at" | "date_label" | "cover_image" | "photos">;

export function GalleryView() {
  const [scope, setScope] = useState("all");
  const [open, setOpen] = useState<{ album: Album; index: number } | null>(null);
  const albums = useAsync(async () => {
    const { data, error } = await supabase
      .from("events")
      .select("id,title,slug,scope,city,starts_at,date_label,cover_image,photos")
      .eq("status", "published")
      .order("starts_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return ((data ?? []) as Album[]).filter((a) => (a.photos?.length ?? 0) > 0 || a.cover_image);
  }, []);

  const list = (albums.data ?? []).filter((a) => scope === "all" || a.scope === scope);
  const totalPhotos = list.reduce((n, a) => n + Math.max(1, a.photos?.length ?? 0), 0);
  const photosOf = (a: Album): EventPhoto[] => (a.photos?.length ? a.photos : a.cover_image ? [{ src: a.cover_image }] : []);

  return (
    <>
      <PageHero
        eyebrow="Gallery"
        crumbs={[{ label: "Gallery" }]}
        title={<>A shared journey, <span className="text-forest-600">in photographs.</span></>}
        description="Every gathering has a story. Browse albums from our events, forums and delegations."
      />
      <section className="pb-20 sm:pb-28">
        <div className="container-x">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <ScopeTabs value={scope} onChange={setScope} />
            {!albums.loading && <p className="text-sm text-ink/50" role="status">{list.length} albums · {totalPhotos} photos</p>}
          </div>
          {albums.error ? (
            <ErrorState message={albums.error} onRetry={albums.reload} />
          ) : albums.loading ? (
            <SkeletonGrid count={6} />
          ) : !list.length ? (
            <EmptyState icon={<Images className="h-5 w-5" />} title="No albums yet" text="Photos will appear here as events are published." />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((a) => {
                const photos = photosOf(a);
                return (
                  <article key={a.id} className="group">
                    <button
                      onClick={() => setOpen({ album: a, index: 0 })}
                      className="relative block aspect-[4/3] w-full overflow-hidden rounded-[1.75rem] bg-paper-2"
                      aria-label={`Open album: ${a.title} (${photos.length} photos)`}
                    >
                      {/* stacked preview */}
                      {photos[1] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photos[1].src} alt="" loading="lazy" className="absolute inset-0 h-full w-full scale-95 rotate-2 rounded-[1.75rem] object-cover opacity-60" />
                      )}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.cover_image || photos[0]?.src} alt="" loading="lazy" className="relative h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                      <span className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
                      <span className="badge absolute right-4 top-4 bg-white/90 text-ink"><Images className="h-3 w-3" />{photos.length}</span>
                      <span className="absolute bottom-4 left-4 badge bg-ink/60 text-white backdrop-blur">{scopeLabel(a.scope)}</span>
                    </button>
                    <div className="mt-4 flex items-start justify-between gap-3 px-1">
                      <div>
                        <h2 className="font-bold leading-snug">{a.title}</h2>
                        <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink/50">
                          <span>{eventDateText(a)}</span>
                          {a.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{a.city}</span>}
                        </p>
                      </div>
                      <Link href={eventHref(a)} className="btn-icon shrink-0 bg-white ring-1 ring-ink/10" aria-label={`View event: ${a.title}`}>
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
      <Lightbox
        photos={open ? photosOf(open.album) : []}
        index={open?.index ?? null}
        title={open?.album.title}
        onClose={() => setOpen(null)}
        onIndex={(i) => setOpen((o) => (o ? { ...o, index: i } : o))}
      />
    </>
  );
}
