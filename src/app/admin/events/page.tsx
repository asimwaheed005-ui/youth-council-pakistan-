"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, ExternalLink, Globe2, Images, MapPin, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, formatShortDate } from "@/lib/utils";
import type { EventScope, PublishStatus, YcpEvent } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, useFeedback } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status";

type Row = Pick<YcpEvent, "id" | "title" | "slug" | "scope" | "category" | "city" | "starts_at" | "date_label" | "cover_image" | "photos" | "status" | "is_featured" | "created_at">;

const eventDate = (e: Pick<YcpEvent, "starts_at" | "date_label">) => (e.starts_at ? formatShortDate(e.starts_at) : e.date_label || "Date not set");

export default function EventsAdminPage() {
  return (
    <RequireAccess area="events">
      <EventsList />
    </RequireAccess>
  );
}

function EventsList() {
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<EventScope | "all">("all");
  const [status, setStatus] = useState<PublishStatus | "all">("all");

  const events = useAsync(async () => {
    const { data, error } = await supabase
      .from("events")
      .select("id,title,slug,scope,category,city,starts_at,date_label,cover_image,photos,status,is_featured,created_at")
      .order("starts_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Row[];
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (events.data ?? []).filter(
      (e) => (scope === "all" || e.scope === scope) && (status === "all" || e.status === status) && (!q || `${e.title} ${e.city ?? ""} ${e.category ?? ""}`.toLowerCase().includes(q)),
    );
  }, [events.data, query, scope, status]);

  const patch = async (e: Row, values: Partial<Row>, message: string) => {
    const { error } = await supabase.from("events").update(values).eq("id", e.id);
    if (error) return toast(errorMessage(error), "error");
    events.setData((d) => (d ?? []).map((x) => (x.id === e.id ? { ...x, ...values } : x)));
    toast(message);
  };

  async function remove(e: Row) {
    if (!(await confirm({ title: `Delete “${e.title}”?`, message: "The event page and its photo gallery will be removed from the website. Linked registration forms are kept but unlinked.", confirmLabel: "Delete event", danger: true }))) return;
    const { error } = await supabase.from("events").delete().eq("id", e.id);
    if (error) return toast(errorMessage(error), "error");
    events.setData((d) => (d ?? []).filter((x) => x.id !== e.id));
    toast("Event deleted.");
  }

  const counts = useMemo(() => {
    const all = events.data ?? [];
    return { all: all.length, published: all.filter((e) => e.status === "published").length, draft: all.filter((e) => e.status === "draft").length, archived: all.filter((e) => e.status === "archived").length };
  }, [events.data]);

  return (
    <>
      <AdminPageHeader
        title="Events"
        description="Upcoming events and the archive of past activities, with photo galleries."
        actions={<Link href="/admin/events/edit" className="btn btn-primary"><Plus className="h-4 w-4" /> New event</Link>}
      />

      <div className="card mb-4 flex flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-2">
          {(["all", "published", "draft", "archived"] as const).map((s) => (
            <button key={s} className={cn("chip", status === s && "chip-active")} onClick={() => setStatus(s)}>
              {s === "all" ? "All" : s[0].toUpperCase() + s.slice(1)} <span className="opacity-60">{counts[s]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-1 gap-2 lg:justify-end">
          <select className="input w-auto" value={scope} onChange={(e) => setScope(e.target.value as EventScope | "all")} aria-label="Scope">
            <option value="all">All scopes</option>
            <option value="domestic">Pakistan</option>
            <option value="international">International</option>
          </select>
          <label className="relative block flex-1 lg:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input className="input pl-10" placeholder="Search events…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search events" />
          </label>
        </div>
      </div>

      {events.error ? (
        <ErrorState message={events.error} onRetry={events.reload} />
      ) : events.loading ? (
        <LoadingBlock />
      ) : !list.length ? (
        <EmptyState icon={<CalendarDays className="h-6 w-6" />} title={counts.all ? "No events match" : "No events yet"} action={!counts.all && <Link href="/admin/events/edit" className="btn btn-primary"><Plus className="h-4 w-4" /> New event</Link>} />
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-ink/[0.06]">
            {list.map((e) => (
              <li key={e.id} className="flex flex-col gap-3 p-3 transition hover:bg-forest-50/40 sm:flex-row sm:items-center sm:p-4">
                <Link href={`/admin/events/edit?id=${e.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-forest-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {e.cover_image ? <img src={e.cover_image} alt="" className="h-full w-full object-cover" loading="lazy" /> : <CalendarDays className="m-auto h-full w-6 text-forest-400" />}
                    {e.is_featured && <span className="absolute left-1 top-1 rounded-full bg-volt p-1"><Star className="h-3 w-3 fill-ink text-ink" /></span>}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{e.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink/55">
                      <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{eventDate(e)}</span>
                      {e.city && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{e.city}</span>}
                      <span className="flex items-center gap-1"><Globe2 className="h-3 w-3" />{e.scope === "domestic" ? "Pakistan" : "International"}</span>
                      <span className="flex items-center gap-1"><Images className="h-3 w-3" />{e.photos?.length ?? 0}</span>
                    </p>
                  </div>
                </Link>
                <div className="flex items-center gap-1 sm:shrink-0">
                  <StatusBadge status={e.status} className="mr-2" />
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => patch(e, { status: e.status === "published" ? "draft" : "published" }, e.status === "published" ? "Event unpublished." : "Event published.")}
                  >
                    {e.status === "published" ? "Unpublish" : "Publish"}
                  </button>
                  <button
                    className={cn("btn-icon h-8 w-8", e.is_featured && "text-amber-500")}
                    aria-label={e.is_featured ? "Unfeature" : "Feature"}
                    title={e.is_featured ? "Remove from featured" : "Feature on the homepage"}
                    onClick={() => patch(e, { is_featured: !e.is_featured }, e.is_featured ? "Removed from featured." : "Event featured.")}
                  >
                    <Star className={cn("h-4 w-4", e.is_featured && "fill-current")} />
                  </button>
                  <Link href={`/admin/events/edit?id=${e.id}`} className="btn-icon h-8 w-8" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
                  {e.status === "published" && <a href={`/events/view?slug=${e.slug}`} target="_blank" rel="noreferrer" className="btn-icon h-8 w-8" aria-label="View on site"><ExternalLink className="h-4 w-4" /></a>}
                  <button className="btn-icon h-8 w-8 hover:bg-red-50 hover:text-red-600" aria-label="Delete" onClick={() => remove(e)}><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-ink/[0.06] px-4 py-3 text-xs text-ink/50">{list.length} of {counts.all} events</div>
        </div>
      )}
    </>
  );
}
