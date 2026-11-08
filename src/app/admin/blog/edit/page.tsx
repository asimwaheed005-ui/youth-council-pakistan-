"use client";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Archive, Check, ExternalLink, Plus, Save, Send, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, fromLocalInput, slugify, stripHtml, timeAgo, toLocalInput, truncate } from "@/lib/utils";
import type { BlogCategory, BlogPost, PostStatus } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { RichEditor } from "@/components/admin/rich-editor";
import { ErrorState, LoadingBlock, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field, ImageField, Toggle } from "@/components/ui/fields";
import { StatusBadge } from "@/components/ui/status";

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const STATUSES: { key: PostStatus; label: string; hint: string }[] = [
  { key: "draft", label: "Draft", hint: "Only staff can see it." },
  { key: "in_review", label: "In review", hint: "Ready for an editor to check." },
  { key: "published", label: "Published", hint: "Live on the website." },
  { key: "archived", label: "Archived", hint: "Hidden from the website." },
];

interface Draft {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string | null;
  category_id: string | null;
  tags: string[];
  status: PostStatus;
  is_featured: boolean;
  author_name: string;
  seo_title: string;
  seo_description: string;
  published_at: string | null;
}

const EMPTY: Draft = {
  title: "", slug: "", excerpt: "", content: "", cover_image: null, category_id: null, tags: [], status: "draft",
  is_featured: false, author_name: "", seo_title: "", seo_description: "", published_at: null,
};

function toDraft(p: BlogPost): Draft {
  return {
    title: p.title, slug: p.slug, excerpt: p.excerpt ?? "", content: p.content ?? "", cover_image: p.cover_image,
    category_id: p.category_id, tags: p.tags ?? [], status: p.status, is_featured: p.is_featured,
    author_name: p.author_name ?? "", seo_title: p.seo_title ?? "", seo_description: p.seo_description ?? "",
    published_at: p.published_at,
  };
}

export default function PostEditorPage() {
  return (
    <RequireAccess area="blog">
      <Suspense fallback={<LoadingBlock />}>
        <PostEditor />
      </Suspense>
    </RequireAccess>
  );
}

function PostEditor() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("id");
  const { profile } = useAuth();
  const { toast } = useFeedback();

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [saved, setSaved] = useState<Draft>(EMPTY);
  const [meta, setMeta] = useState<Pick<BlogPost, "id" | "updated_at" | "view_count" | "reading_minutes"> | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editorKey, setEditorKey] = useState<string>("new");
  const loadedId = useRef<string | null>(null);

  const categories = useAsync(async () => {
    const { data, error } = await supabase.from("blog_categories").select("*").order("name");
    if (error) throw error;
    return (data ?? []) as BlogCategory[];
  }, []);

  // Load (or reset for a new post) whenever the id changes from outside.
  useEffect(() => {
    if (id && id === loadedId.current) return;
    if (!id) {
      loadedId.current = null;
      const fresh = { ...EMPTY, author_name: profile?.full_name ?? "" };
      setDraft(fresh);
      setSaved(fresh);
      setMeta(null);
      setSlugTouched(false);
      setEditorKey(`new-${Date.now()}`);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    supabase.from("blog_posts").select("*").eq("id", id).maybeSingle().then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) {
        setLoadError(error ? errorMessage(error) : "This post doesn't exist or was deleted.");
      } else {
        const post = data as BlogPost;
        const d = toDraft(post);
        loadedId.current = post.id;
        setDraft(d);
        setSaved(d);
        setMeta({ id: post.id, updated_at: post.updated_at, view_count: post.view_count, reading_minutes: post.reading_minutes });
        setSlugTouched(true);
        setEditorKey(post.id);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Default author for new posts once the profile arrives.
  useEffect(() => {
    if (!id && profile?.full_name) {
      setDraft((d) => (d.author_name ? d : { ...d, author_name: profile.full_name! }));
      setSaved((d) => (d.author_name ? d : { ...d, author_name: profile.full_name! }));
    }
  }, [id, profile?.full_name]);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  function setTitle(title: string) {
    setDraft((d) => ({ ...d, title, slug: slugTouched ? d.slug : slugify(title) }));
  }

  const slugError = draft.slug && !SLUG_RE.test(draft.slug) ? "Use lowercase letters, numbers and single hyphens only." : null;

  const save = useCallback(
    async (overrideStatus?: PostStatus) => {
      if (saving) return;
      const next: Draft = { ...draft, status: overrideStatus ?? draft.status };
      if (!next.title.trim()) return toast("Give the post a title before saving.", "error");
      if (!next.slug) next.slug = slugify(next.title);
      if (!SLUG_RE.test(next.slug)) return toast("The URL slug is invalid — use lowercase letters, numbers and hyphens.", "error");
      if (next.status === "published" && !stripHtml(next.content)) return toast("Add some content before publishing.", "error");
      if (next.status === "published" && !next.published_at) next.published_at = new Date().toISOString();

      setSaving(true);
      const payload = {
        title: next.title.trim(),
        slug: next.slug,
        excerpt: next.excerpt.trim() || null,
        content: next.content,
        cover_image: next.cover_image,
        category_id: next.category_id,
        tags: next.tags,
        status: next.status,
        is_featured: next.is_featured,
        author_name: next.author_name.trim() || null,
        seo_title: next.seo_title.trim() || null,
        seo_description: next.seo_description.trim() || null,
        published_at: next.published_at,
      };
      const res = meta
        ? await supabase.from("blog_posts").update(payload).eq("id", meta.id).select("*").single()
        : await supabase.from("blog_posts").insert({ ...payload, author_id: profile?.id ?? null }).select("*").single();
      setSaving(false);
      if (res.error) return toast(errorMessage(res.error), "error");
      const post = res.data as BlogPost;
      const d = toDraft(post);
      // Keep the editor's live HTML (identical content) to avoid resetting the cursor.
      d.content = next.content;
      setDraft(d);
      setSaved(d);
      setSlugTouched(true);
      setMeta({ id: post.id, updated_at: post.updated_at, view_count: post.view_count, reading_minutes: post.reading_minutes });
      toast(
        overrideStatus === "published" && saved.status !== "published"
          ? "Published! The post is now live."
          : overrideStatus === "in_review"
            ? "Submitted for review."
            : "Changes saved.",
      );
      if (!meta) {
        loadedId.current = post.id;
        router.replace(`/admin/blog/edit?id=${post.id}`);
      }
    },
    [draft, meta, profile?.id, router, saved.status, saving, toast],
  );

  // Ctrl/Cmd + S
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  if (loading) return <LoadingBlock label="Loading post…" />;
  if (loadError) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <ErrorState message={loadError} />
        <Link href="/admin/blog" className="btn btn-outline">Back to posts</Link>
      </div>
    );
  }

  const isPublished = saved.status === "published" && !!meta;

  return (
    <>
      <AdminPageHeader
        back={{ href: "/admin/blog", label: "All posts" }}
        title={meta ? "Edit post" : "New post"}
        description={
          meta ? (
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge status={saved.status} />
              <span>Last saved {timeAgo(meta.updated_at)}</span>
              {dirty && <span className="font-semibold text-amber-700">· Unsaved changes</span>}
            </span>
          ) : dirty ? <span className="font-semibold text-amber-700">Unsaved draft</span> : "Start writing — save any time with Ctrl/⌘ + S."
        }
        actions={
          <>
            {meta && (
              <a href={`/blog/post?slug=${saved.slug}`} target="_blank" rel="noreferrer" className="btn btn-outline">
                <ExternalLink className="h-4 w-4" /> {isPublished ? "View live" : "Preview"}
              </a>
            )}
            <button className="btn btn-outline" onClick={() => save()} disabled={saving || (!dirty && !!meta)}>
              {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save
            </button>
            {!isPublished ? (
              <button className="btn btn-primary" onClick={() => save("published")} disabled={saving}>
                <Send className="h-4 w-4" /> Publish
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => save()} disabled={saving || !dirty}>
                <Check className="h-4 w-4" /> Update
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <div className="card px-5 pb-4 pt-5 sm:px-8">
            <label htmlFor="post-title" className="sr-only">Title</label>
            <textarea
              id="post-title"
              rows={1}
              value={draft.title}
              onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
              placeholder="Post title"
              className="w-full resize-none bg-transparent font-display text-3xl font-bold leading-tight tracking-tight outline-none placeholder:text-ink/25 sm:text-4xl [field-sizing:content]"
              maxLength={300}
            />
            <div className="mt-2 flex flex-wrap items-center gap-1 text-xs text-ink/45">
              <span>youthcouncil.pk/blog/post?slug=</span>
              <span className="font-mono text-ink/70">{draft.slug || "your-post-url"}</span>
            </div>
          </div>
          <RichEditor value={draft.content} onChange={(html) => set("content", html)} folder="blog" resetKey={editorKey} placeholder="Tell the story… Paste or drop images straight in." />
          <p className="px-2 text-xs text-ink/45">
            {stripHtml(draft.content).split(/\s+/).filter(Boolean).length.toLocaleString()} words
            {meta?.reading_minutes ? ` · ~${meta.reading_minutes} min read` : ""}
            {meta ? ` · ${meta.view_count.toLocaleString()} views` : ""}
          </p>
        </div>

        <aside className="space-y-4">
          <section className="card card-pad space-y-4">
            <h2 className="text-sm font-bold">Status</h2>
            <div className="grid grid-cols-2 gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => set("status", s.key)}
                  className={cn("rounded-2xl border px-3 py-2 text-left transition", draft.status === s.key ? "border-forest-500 bg-forest-50 ring-2 ring-forest-500/15" : "border-ink/10 hover:border-ink/25")}
                >
                  <span className="block text-sm font-semibold">{s.label}</span>
                  <span className="block text-[0.7rem] leading-tight text-ink/50">{s.hint}</span>
                </button>
              ))}
            </div>
            {draft.status === "draft" && meta && (
              <button className="btn btn-outline w-full" onClick={() => save("in_review")} disabled={saving}><Send className="h-4 w-4" /> Submit for review</button>
            )}
            <Field label="Publish date" help="Leave empty to use the moment it's published. A future date schedules the post.">
              <input type="datetime-local" className="input" value={toLocalInput(draft.published_at)} onChange={(e) => set("published_at", fromLocalInput(e.target.value))} />
            </Field>
            <Toggle checked={draft.is_featured} onChange={(v) => set("is_featured", v)} label="Featured post" description="Highlighted on the homepage and blog." />
            {draft.status !== "archived" && meta && (
              <button className="flex items-center gap-2 text-xs font-semibold text-ink/50 hover:text-ink" onClick={() => save("archived")} disabled={saving}><Archive className="h-3.5 w-3.5" /> Archive this post</button>
            )}
          </section>

          <section className="card card-pad space-y-4">
            <h2 className="text-sm font-bold">Details</h2>
            <Field label="URL slug" error={slugError} help="Changing the slug of a published post breaks existing links.">
              <input
                className="input font-mono text-sm"
                value={draft.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                }}
                onBlur={() => draft.slug && set("slug", slugify(draft.slug))}
                placeholder="my-post-title"
              />
            </Field>
            <CategoryPicker
              categories={categories.data ?? []}
              value={draft.category_id}
              onChange={(v) => set("category_id", v)}
              onCreated={(c) => categories.setData((list) => [...(list ?? []), c].sort((a, b) => a.name.localeCompare(b.name)))}
            />
            <TagInput tags={draft.tags} onChange={(t) => set("tags", t)} />
            <Field label="Author name" help="Shown publicly on the post.">
              <input className="input" value={draft.author_name} onChange={(e) => set("author_name", e.target.value)} placeholder="Youth Council Pakistan" />
            </Field>
          </section>

          <section className="card card-pad space-y-4">
            <ImageField label="Cover image" value={draft.cover_image} onChange={(v) => set("cover_image", v)} folder="blog" />
            <Field label="Excerpt" help={`${draft.excerpt.length}/320 · A short summary for cards and previews.`}>
              <textarea className="input min-h-[90px]" maxLength={320} value={draft.excerpt} onChange={(e) => set("excerpt", e.target.value)} placeholder="One or two sentences that make people want to read more." />
            </Field>
          </section>

          <section className="card card-pad space-y-4">
            <h2 className="text-sm font-bold">Search & social</h2>
            <Field label="SEO title" help={`${(draft.seo_title || draft.title).length}/60 recommended`}>
              <input className="input" value={draft.seo_title} onChange={(e) => set("seo_title", e.target.value)} placeholder={draft.title || "Defaults to the post title"} maxLength={120} />
            </Field>
            <Field label="Meta description" help={`${(draft.seo_description || draft.excerpt).length}/160 recommended`}>
              <textarea className="input min-h-[80px]" value={draft.seo_description} onChange={(e) => set("seo_description", e.target.value)} placeholder={draft.excerpt || "Defaults to the excerpt"} maxLength={300} />
            </Field>
            <div className="rounded-2xl border border-ink/[0.08] bg-paper/60 p-4">
              <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-ink/40">Search preview</p>
              <p className="mt-2 truncate text-xs text-ink/55">youthcouncil.pk › blog › {draft.slug || "post"}</p>
              <p className="mt-0.5 line-clamp-1 text-[1.05rem] font-medium text-[#1a0dab]">{truncate(draft.seo_title || draft.title || "Your post title", 60)} | Youth Council Pakistan</p>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink/65">
                {truncate(draft.seo_description || draft.excerpt || stripHtml(draft.content) || "Add an excerpt or meta description to control what appears here.", 160)}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

function CategoryPicker({ categories, value, onChange, onCreated }: { categories: BlogCategory[]; value: string | null; onChange: (v: string | null) => void; onCreated: (c: BlogCategory) => void }) {
  const { toast } = useFeedback();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    const { data, error } = await supabase.from("blog_categories").insert({ name: n, slug: slugify(n) }).select("*").single();
    setBusy(false);
    if (error) return toast(errorMessage(error), "error");
    onCreated(data as BlogCategory);
    onChange((data as BlogCategory).id);
    setName("");
    setAdding(false);
    toast(`Category “${n}” created.`);
  }

  return (
    <Field label="Category">
      {adding ? (
        <div className="flex gap-2">
          <input
            className="input"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New category name"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void create();
              } else if (e.key === "Escape") setAdding(false);
            }}
          />
          <button type="button" className="btn btn-primary btn-sm" onClick={create} disabled={busy || !name.trim()}>{busy ? <Spinner className="h-3.5 w-3.5" /> : "Add"}</button>
          <button type="button" className="btn-icon" aria-label="Cancel" onClick={() => setAdding(false)}><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="flex gap-2">
          <select className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
            <option value="">Uncategorised</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="button" className="btn btn-outline btn-sm shrink-0" onClick={() => setAdding(true)} title="New category"><Plus className="h-3.5 w-3.5" /> New</button>
        </div>
      )}
    </Field>
  );
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [text, setText] = useState("");
  function commit(raw = text) {
    const added = raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (added.length) onChange([...new Set([...tags, ...added])].slice(0, 15));
    setText("");
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && !text && tags.length) onChange(tags.slice(0, -1));
  }
  return (
    <Field label="Tags" help="Press Enter or comma to add.">
      <div className="flex min-h-[46px] flex-wrap items-center gap-1.5 rounded-xl border border-ink/12 bg-white px-2 py-1.5 focus-within:border-forest-500 focus-within:ring-4 focus-within:ring-forest-500/15">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-forest-50 py-0.5 pl-2.5 pr-1 text-xs font-semibold text-forest-800">
            {t}
            <button type="button" aria-label={`Remove tag ${t}`} className="rounded-full p-0.5 hover:bg-forest-100" onClick={() => onChange(tags.filter((x) => x !== t))}><X className="h-3 w-3" /></button>
          </span>
        ))}
        <input className="min-w-[6rem] flex-1 bg-transparent px-1.5 py-1 text-sm outline-none" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onBlur={() => commit()} placeholder={tags.length ? "" : "climate, leadership…"} />
      </div>
    </Field>
  );
}
