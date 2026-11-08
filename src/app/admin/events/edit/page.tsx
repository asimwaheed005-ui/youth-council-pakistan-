"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, ImagePlus, Save, Star, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { cn, errorMessage, fromLocalInput, slugify, toLocalInput, uploadMedia } from "@/lib/utils";
import type { EventPhoto, YcpEvent } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { RichEditor } from "@/components/admin/rich-editor";
import { ErrorState, LoadingBlock, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field, ImageField, Toggle } from "@/components/ui/fields";
import { StatusBadge } from "@/components/ui/status";

type Draft = Pick<
  YcpEvent,
  "title" | "slug" | "scope" | "category" | "city" | "starts_at" | "ends_at" | "date_label" | "summary" | "content" | "cover_image" | "photos" | "status" | "is_featured" | "source_url"
>;

const emptyDraft = (): Draft => ({
  title: "", slug: "", scope: "domestic", category: "", city: "", starts_at: null, ends_at: null, date_label: "", summary: "", content: "",
  cover_image: null, photos: [], status: "draft", is_featured: false, source_url: "",
});

export default function EventEditorPage() {
  return (
    <RequireAccess area="events">
      <Suspense fallback={<LoadingBlock />}>
        <EventEditor />
      </Suspense>
    </RequireAccess>
  );
}

function EventEditor() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saved, setSaved] = useState(JSON.stringify(emptyDraft()));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const photoInput = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(draft) !== saved;

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError(null);
      const cats = await supabase.from("events").select("category");
      if (active && cats.data) setCategories([...new Set(cats.data.map((c) => c.category as string | null).filter((c): c is string => !!c))].sort());
      if (id) {
        const { data, error } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
        if (!active) return;
        if (error || !data) {
          setLoadError(error ? errorMessage(error) : "This event could not be found.");
          setLoading(false);
          return;
        }
        const e = data as YcpEvent;
        const d: Draft = {
          title: e.title, slug: e.slug, scope: e.scope, category: e.category ?? "", city: e.city ?? "", starts_at: e.starts_at, ends_at: e.ends_at,
          date_label: e.date_label ?? "", summary: e.summary ?? "", content: e.content ?? "", cover_image: e.cover_image, photos: e.photos ?? [],
          status: e.status, is_featured: e.is_featured, source_url: e.source_url ?? "",
        };
        setDraft(d);
        setSaved(JSON.stringify(d));
        setSlugTouched(true);
      } else {
        setDraft(emptyDraft());
        setSaved(JSON.stringify(emptyDraft()));
        setSlugTouched(false);
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setTitle = (title: string) => setDraft((d) => ({ ...d, title, slug: slugTouched ? d.slug : slugify(title) }));

  const save = useCallback(async () => {
    if (saving) return;
    if (!draft.title.trim()) return toast("Give the event a title.", "error");
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug)) return toast("The URL slug may only contain lowercase letters, numbers and hyphens.", "error");
    if (draft.starts_at && draft.ends_at && new Date(draft.ends_at) < new Date(draft.starts_at)) return toast("The end must be after the start.", "error");
    if (uploading) return toast("Wait for the photo uploads to finish.", "info");
    setSaving(true);
    const payload = {
      ...draft,
      title: draft.title.trim(),
      category: draft.category?.trim() || null,
      city: draft.city?.trim() || null,
      date_label: draft.date_label?.trim() || null,
      summary: draft.summary?.trim() || null,
      source_url: draft.source_url?.trim() || null,
      photos: draft.photos.map((p) => ({ src: p.src, caption: p.caption?.trim() ?? "" })),
    };
    const res = id
      ? await supabase.from("events").update(payload).eq("id", id).select("id").single()
      : await supabase.from("events").insert({ ...payload, created_by: user?.id ?? null }).select("id").single();
    setSaving(false);
    if (res.error) return toast(errorMessage(res.error), "error");
    setSaved(JSON.stringify(draft));
    toast(id ? "Event saved." : "Event created.");
    if (!id) router.replace(`/admin/events/edit?id=${res.data.id}`);
  }, [saving, draft, id, user, toast, router, uploading]);

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void saveRef.current(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  async function leave() {
    if (dirty && !(await confirm({ title: "Discard unsaved changes?", confirmLabel: "Discard", danger: true }))) return;
    router.push("/admin/events");
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const src = await uploadMedia(file, "events");
        setDraft((d) => ({ ...d, photos: [...d.photos, { src, caption: "" }], cover_image: d.cover_image || src }));
      } catch (e) {
        toast(`${file.name}: ${errorMessage(e)}`, "error");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (photoInput.current) photoInput.current.value = "";
  }

  const setPhoto = (i: number, patch: Partial<EventPhoto>) => setDraft((d) => ({ ...d, photos: d.photos.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const movePhoto = (i: number, to: number) =>
    setDraft((d) => {
      if (to < 0 || to >= d.photos.length) return d;
      const photos = [...d.photos];
      [photos[i], photos[to]] = [photos[to], photos[i]];
      return { ...d, photos };
    });

  if (loading) return <LoadingBlock label="Loading event…" />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
    <>
      <AdminPageHeader
        title={id ? draft.title || "Untitled event" : "New event"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={draft.status} />
            {dirty ? <span className="font-semibold text-amber-700">Unsaved changes</span> : id ? <span>All changes saved</span> : null}
          </span>
        }
        actions={
          <>
            <button className="btn btn-ghost" onClick={leave}>← Events</button>
            {id && draft.status === "published" && <a href={`/events/view?slug=${draft.slug}`} target="_blank" rel="noreferrer" className="btn btn-outline"><ExternalLink className="h-4 w-4" /> View</a>}
            <button className="btn btn-primary" onClick={save} disabled={saving} title="Save (Ctrl+S)">
              {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} {id ? "Save" : "Create event"}
            </button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <div className="card card-pad space-y-4">
            <Field label="Title" htmlFor="ev-title" required>
              <input id="ev-title" className="input text-lg font-semibold" value={draft.title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Youth Climate Dialogue 2026" />
            </Field>
            <Field label="Summary" htmlFor="ev-summary" help="One or two sentences shown on event cards and in search results.">
              <textarea id="ev-summary" className="input min-h-0" rows={3} maxLength={400} value={draft.summary ?? ""} onChange={(e) => set("summary", e.target.value)} />
            </Field>
          </div>

          <div>
            <p className="label">Event report / details</p>
            <RichEditor value={draft.content} onChange={(html) => set("content", html)} folder="events" resetKey={id ?? "new"} placeholder="Describe the event: who took part, what was discussed, outcomes…" minHeight={320} />
          </div>

          <div className="card card-pad">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold">Photo gallery <span className="text-sm font-medium text-ink/40">{draft.photos.length}</span></h2>
                <p className="text-xs text-ink/50">Upload several at once. Drag order with the arrows; the star sets the cover.</p>
              </div>
              <button type="button" className="btn btn-outline" onClick={() => photoInput.current?.click()} disabled={uploading > 0}>
                {uploading > 0 ? <><Spinner className="h-4 w-4" /> Uploading {uploading}…</> : <><ImagePlus className="h-4 w-4" /> Add photos</>}
              </button>
              <input ref={photoInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addPhotos(e.target.files)} />
            </div>
            {draft.photos.length ? (
              <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
                {draft.photos.map((p, i) => {
                  const isCover = draft.cover_image === p.src;
                  return (
                    <li key={`${p.src}-${i}`} className={cn("overflow-hidden rounded-2xl border bg-white", isCover ? "border-volt-600 ring-2 ring-volt" : "border-ink/10")}>
                      <div className="relative aspect-[4/3] bg-paper">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.src} alt={p.caption || ""} className="h-full w-full object-cover" loading="lazy" />
                        {isCover && <span className="badge absolute left-2 top-2 bg-volt text-ink">Cover</span>}
                      </div>
                      <div className="p-2">
                        <input className="input py-1.5 text-xs" placeholder="Caption (optional)" value={p.caption ?? ""} onChange={(e) => setPhoto(i, { caption: e.target.value })} aria-label={`Caption for photo ${i + 1}`} />
                        <div className="mt-1.5 flex items-center">
                          <button type="button" className="btn-icon h-8 w-8" aria-label="Move earlier" disabled={i === 0} onClick={() => movePhoto(i, i - 1)}><ArrowLeft className="h-4 w-4" /></button>
                          <button type="button" className="btn-icon h-8 w-8" aria-label="Move later" disabled={i === draft.photos.length - 1} onClick={() => movePhoto(i, i + 1)}><ArrowRight className="h-4 w-4" /></button>
                          <button type="button" className={cn("btn-icon h-8 w-8", isCover && "text-amber-500")} aria-label="Use as cover" title="Use as cover" onClick={() => set("cover_image", p.src)}><Star className={cn("h-4 w-4", isCover && "fill-current")} /></button>
                          <button
                            type="button"
                            className="btn-icon ml-auto h-8 w-8 hover:bg-red-50 hover:text-red-600"
                            aria-label="Remove photo"
                            onClick={() => setDraft((d) => ({ ...d, photos: d.photos.filter((_, j) => j !== i), cover_image: d.cover_image === p.src ? d.photos.find((_, j) => j !== i)?.src ?? null : d.cover_image }))}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <button
                type="button"
                onClick={() => photoInput.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); addPhotos(e.dataTransfer.files); }}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ink/20 bg-paper py-12 text-sm text-ink/55 transition hover:bg-forest-50 hover:text-forest-700"
              >
                <ImagePlus className="h-7 w-7" />
                <span className="font-semibold">Upload or drop photos</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <div className="card card-pad space-y-4">
            <Field label="Status">
              <div className="grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1">
                {(["draft", "published", "archived"] as const).map((s) => (
                  <button key={s} type="button" onClick={() => set("status", s)} className={cn("rounded-xl py-2 text-xs font-semibold capitalize transition", draft.status === s ? "bg-white shadow-sm ring-1 ring-ink/10" : "text-ink/55 hover:text-ink")}>{s}</button>
                ))}
              </div>
            </Field>
            <Toggle checked={draft.is_featured} onChange={(v) => set("is_featured", v)} label="Featured" description="Highlighted on the homepage and events page." />
            <Field label="URL slug" htmlFor="ev-slug" help={<span className="font-mono">/events/view?slug={draft.slug || "…"}</span>}>
              <input id="ev-slug" className="input font-mono text-sm" value={draft.slug} onChange={(e) => { setSlugTouched(true); set("slug", slugify(e.target.value)); }} />
            </Field>
          </div>

          <div className="card card-pad space-y-4">
            <h2 className="font-bold">When & where</h2>
            <Field label="Scope">
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-paper p-1">
                {([["domestic", "Pakistan"], ["international", "International"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => set("scope", k)} className={cn("rounded-xl py-2 text-xs font-semibold transition", draft.scope === k ? "bg-white shadow-sm ring-1 ring-ink/10" : "text-ink/55 hover:text-ink")}>{l}</button>
                ))}
              </div>
            </Field>
            <Field label="Starts" htmlFor="ev-start"><input id="ev-start" type="datetime-local" className="input" value={toLocalInput(draft.starts_at)} onChange={(e) => set("starts_at", fromLocalInput(e.target.value))} /></Field>
            <Field label="Ends" htmlFor="ev-end" help="Optional"><input id="ev-end" type="datetime-local" className="input" value={toLocalInput(draft.ends_at)} onChange={(e) => set("ends_at", fromLocalInput(e.target.value))} /></Field>
            <Field label="Date text" htmlFor="ev-dl" help="Optional override, e.g. “15–17 April 2025” or “August 2025”.">
              <input id="ev-dl" className="input" value={draft.date_label ?? ""} onChange={(e) => set("date_label", e.target.value)} />
            </Field>
            <Field label="City / venue" htmlFor="ev-city"><input id="ev-city" className="input" value={draft.city ?? ""} onChange={(e) => set("city", e.target.value)} placeholder="Islamabad · NUST" /></Field>
            <Field label="Category" htmlFor="ev-cat">
              <input id="ev-cat" className="input" list="ev-cats" value={draft.category ?? ""} onChange={(e) => set("category", e.target.value)} placeholder="Leadership, Climate…" />
              <datalist id="ev-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
          </div>

          <div className="card card-pad space-y-4">
            <ImageField label="Cover image" folder="events" value={draft.cover_image} onChange={(v) => set("cover_image", v)} />
            <Field label="Source / press link" htmlFor="ev-src" help="Optional external report or news link.">
              <input id="ev-src" type="url" className="input" value={draft.source_url ?? ""} onChange={(e) => set("source_url", e.target.value)} placeholder="https://" />
            </Field>
          </div>
        </div>
      </div>
    </>
  );
}
