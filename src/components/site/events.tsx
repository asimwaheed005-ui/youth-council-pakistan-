"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Globe2, Images, MapPin, X } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import type { EventPhoto, YcpEvent } from "@/lib/types";

export const eventHref = (e: Pick<YcpEvent, "slug">) => `/events/view?slug=${encodeURIComponent(e.slug)}`;

export function eventDateText(e: Pick<YcpEvent, "starts_at" | "date_label">) {
  if (e.starts_at) return formatDate(e.starts_at);
  return e.date_label || "Date not published";
}

export const isUpcoming = (e: Pick<YcpEvent, "starts_at">) => !!e.starts_at && new Date(e.starts_at).getTime() >= Date.now();

export const scopeLabel = (s: YcpEvent["scope"]) => (s === "international" ? "International" : "Pakistan");

export const EVENT_CARD_FIELDS = "id,title,slug,scope,category,city,starts_at,date_label,summary,cover_image,photos,is_featured,created_at";

export function EventCard({ event, className }: { event: YcpEvent; className?: string }) {
  const upcoming = isUpcoming(event);
  return (
    <article className={cn("group card relative flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-ink/5", className)}>
      <Link href={eventHref(event)} className="relative block aspect-[4/3] overflow-hidden bg-paper-2" tabIndex={-1} aria-hidden>
        {event.cover_image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.cover_image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        )}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className={cn("badge backdrop-blur", event.scope === "international" ? "bg-ink/70 text-white" : "bg-white/85 text-ink")}>
            {event.scope === "international" ? <Globe2 className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
            {scopeLabel(event.scope)}
          </span>
          {upcoming && <span className="badge bg-volt text-ink">Upcoming</span>}
        </div>
        {event.photos?.length > 1 && (
          <span className="badge absolute bottom-3 right-3 bg-ink/70 text-white backdrop-blur"><Images className="h-3 w-3" />{event.photos.length}</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-ink/50">
          <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{eventDateText(event)}</span>
          {event.city && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{event.city}</span>}
        </div>
        <h3 className="mt-2 text-lg font-bold leading-snug">
          <Link href={eventHref(event)} className="after:absolute after:inset-0 focus:outline-none">
            <span className="relative">{event.title}</span>
          </Link>
        </h3>
        {event.summary && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink/60">{event.summary}</p>}
        <div className="mt-auto flex items-center justify-between pt-5">
          {event.category ? <span className="chip pointer-events-none px-3 py-1 text-xs">{event.category}</span> : <span />}
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-paper text-ink transition group-hover:bg-forest-700 group-hover:text-volt">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="aspect-[4/3] animate-pulse bg-paper-2" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-1/3 animate-pulse rounded bg-paper-2" />
        <div className="h-5 w-4/5 animate-pulse rounded bg-paper-2" />
        <div className="h-3 w-full animate-pulse rounded bg-paper-2" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-paper-2" />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-6 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, i) => <EventCardSkeleton key={i} />)}
    </div>
  );
}

/** Accessible full-screen photo viewer. Esc closes, ←/→ navigate, focus is trapped on the controls. */
export function Lightbox({
  photos,
  index,
  onClose,
  onIndex,
  title,
}: {
  photos: EventPhoto[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
  title?: string;
}) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const open = index !== null && !!photos[index];
  const go = useCallback((delta: number) => {
    if (index === null || photos.length < 2) return;
    onIndex((index + delta + photos.length) % photos.length);
  }, [index, photos.length, onIndex]);

  const handlers = useRef({ onClose, go });
  handlers.current = { onClose, go };

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handlers.current.onClose();
      else if (e.key === "ArrowRight") handlers.current.go(1);
      else if (e.key === "ArrowLeft") handlers.current.go(-1);
      else if (e.key === "Tab" && dialog.current) {
        const items = Array.from(dialog.current.querySelectorAll<HTMLElement>("button"));
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [open]);

  if (!open || index === null) return null;
  const photo = photos[index];
  return (
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={title ? `Photos: ${title}` : "Photo viewer"} className="fixed inset-0 z-[95] flex flex-col bg-forest-950/95 backdrop-blur-sm" onClick={onClose}>
      <div className="flex items-center justify-between gap-4 px-4 py-3 text-white sm:px-6" onClick={(e) => e.stopPropagation()}>
        <p className="truncate text-sm text-white/70">{title && <span className="font-semibold text-white">{title} · </span>}{index + 1} / {photos.length}</p>
        <button ref={closeBtn} onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Close photo viewer"><X className="h-5 w-5" /></button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 sm:px-16">
        <figure className="flex max-h-full flex-col items-center" onClick={(e) => e.stopPropagation()}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.src} alt={photo.caption || title || "Event photograph"} className="max-h-[calc(100vh-11rem)] w-auto max-w-full rounded-2xl object-contain shadow-2xl" />
          {photo.caption && <figcaption className="mt-3 max-w-2xl text-center text-sm text-white/75">{photo.caption}</figcaption>}
        </figure>
        {photos.length > 1 && (
          <>
            <button onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Previous photo" className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-volt hover:text-ink sm:left-4"><ChevronLeft className="h-6 w-6" /></button>
            <button onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Next photo" className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-volt hover:text-ink sm:right-4"><ChevronRight className="h-6 w-6" /></button>
          </>
        )}
      </div>
    </div>
  );
}

export function PhotoGrid({ photos, onOpen, title }: { photos: EventPhoto[]; onOpen: (i: number) => void; title?: string }) {
  return (
    <div className="columns-1 gap-4 min-[480px]:columns-2 lg:columns-3 [&>*]:mb-4">
      {photos.map((p, i) => (
        <button
          key={`${p.src}-${i}`}
          onClick={() => onOpen(i)}
          className="group relative block w-full break-inside-avoid overflow-hidden rounded-3xl bg-paper-2 text-left"
          aria-label={`Open photo ${i + 1}${p.caption ? `: ${p.caption}` : title ? ` from ${title}` : ""}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.src} alt={p.caption || title || ""} loading="lazy" className="w-full transition duration-500 group-hover:scale-[1.03]" />
          <span className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent opacity-0 transition group-hover:opacity-100" />
          {p.caption && <span className="absolute inset-x-0 bottom-0 p-4 text-sm font-medium text-white opacity-0 transition group-hover:opacity-100">{p.caption}</span>}
        </button>
      ))}
    </div>
  );
}

export function ScopeTabs({ value, onChange, children }: { value: string; onChange: (v: string) => void; children?: ReactNode }) {
  const tabs = [["all", "All events"], ["domestic", "Pakistan"], ["international", "International"]];
  return (
    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Event scope">
      {tabs.map(([v, label]) => (
        <button key={v} role="tab" aria-selected={value === v} onClick={() => onChange(v)} className={cn("chip", value === v && "chip-active")}>{label}</button>
      ))}
      {children}
    </div>
  );
}
