"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Copy, ExternalLink, Eye, EyeOff, FileText, MoreHorizontal, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, formatShortDate, timeAgo } from "@/lib/utils";
import type { BlogCategory, BlogPost, PostStatus } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, useFeedback } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status";

const TABS: { key: PostStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "in_review", label: "In review" },
  { key: "published", label: "Published" },
  { key: "archived", label: "Archived" },
];

type Row = Omit<BlogPost, "content">;

export default function BlogManagerPage() {
  return (
    <RequireAccess area="blog">
      <BlogManager />
    </RequireAccess>
  );
}

function BlogManager() {
  const { profile } = useAuth();
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState<PostStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [menu, setMenu] = useState<string | null>(null);

  const posts = useAsync(async () => {
    const { data, error } = await supabase
      .from("blog_posts")
      .select("id,title,slug,excerpt,cover_image,category_id,tags,status,is_featured,author_id,author_name,seo_title,seo_description,reading_minutes,view_count,published_at,created_at,updated_at,category:blog_categories(id,name,slug)")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as Row[];
  }, []);

  const categories = useAsync(async () => {
    const { data, error } = await supabase.from("blog_categories").select("*").order("name");
    if (error) throw error;
    return (data ?? []) as BlogCategory[];
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: posts.data?.length ?? 0 };
    for (const p of posts.data ?? []) c[p.status] = (c[p.status] ?? 0) + 1;
    return c;
  }, [posts.data]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (posts.data ?? []).filter(
      (p) =>
        (tab === "all" || p.status === tab) &&
        (category === "all" || (category === "none" ? !p.category_id : p.category_id === category)) &&
        (!q || `${p.title} ${p.author_name ?? ""} ${p.tags.join(" ")}`.toLowerCase().includes(q)),
    );
  }, [posts.data, tab, query, category]);

  function patchLocal(id: string, patch: Partial<Row>) {
    posts.setData((list) => (list ?? []).map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  async function setStatus(p: Row, status: PostStatus) {
    setMenu(null);
    const patch: Partial<Row> = { status };
    if (status === "published" && !p.published_at) patch.published_at = new Date().toISOString();
    const { data, error } = await supabase.from("blog_posts").update(patch).eq("id", p.id).select("status,published_at,updated_at").single();
    if (error) return toast(errorMessage(error), "error");
    patchLocal(p.id, data as Partial<Row>);
    toast(status === "published" ? "Post published." : status === "draft" ? "Post moved back to drafts." : status === "archived" ? "Post archived." : "Post updated.");
  }

  async function toggleFeatured(p: Row) {
    setMenu(null);
    const { error } = await supabase.from("blog_posts").update({ is_featured: !p.is_featured }).eq("id", p.id);
    if (error) return toast(errorMessage(error), "error");
    patchLocal(p.id, { is_featured: !p.is_featured });
    toast(p.is_featured ? "Removed from featured." : "Marked as featured.");
  }

  async function duplicate(p: Row) {
    setMenu(null);
    const { data: full, error: readErr } = await supabase.from("blog_posts").select("*").eq("id", p.id).single();
    if (readErr) return toast(errorMessage(readErr), "error");
    const src = full as BlogPost;
    const slug = `${src.slug}-copy-${Date.now().toString(36).slice(-4)}`;
    const { error } = await supabase.from("blog_posts").insert({
      title: `${src.title} (copy)`,
      slug,
      excerpt: src.excerpt,
      content: src.content,
      cover_image: src.cover_image,
      category_id: src.category_id,
      tags: src.tags,
      status: "draft",
      author_id: profile?.id ?? null,
      author_name: src.author_name,
      seo_title: src.seo_title,
      seo_description: src.seo_description,
    });
    if (error) return toast(errorMessage(error), "error");
    toast("Draft copy created.");
    posts.reload();
  }

  async function remove(p: Row) {
    setMenu(null);
    const ok = await confirm({ title: `Delete “${p.title}”?`, message: "This permanently removes the post. Consider archiving it instead if you might need it later.", confirmLabel: "Delete post", danger: true });
    if (!ok) return;
    const { error } = await supabase.from("blog_posts").delete().eq("id", p.id);
    if (error) return toast(errorMessage(error), "error");
    posts.setData((list) => (list ?? []).filter((x) => x.id !== p.id));
    toast("Post deleted.");
  }

  return (
    <>
      <AdminPageHeader
        title="Blog posts"
        description="Write, review and publish stories for the YCP blog."
        actions={<Link href="/admin/blog/edit" className="btn btn-primary"><Plus className="h-4 w-4" /> New post</Link>}
      />

      <div className="card overflow-visible">
        <div className="flex gap-1 overflow-x-auto border-b border-ink/[0.06] px-3 pt-3 no-scrollbar">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-2 border-b-2 px-3 pb-3 pt-1 text-sm font-semibold transition",
                tab === t.key ? "border-forest-600 text-ink" : "border-transparent text-ink/50 hover:text-ink",
              )}
            >
              {t.label}
              <span className={cn("rounded-full px-2 py-0.5 text-xs", tab === t.key ? "bg-forest-100 text-forest-800" : "bg-ink/5 text-ink/50")}>{counts[t.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 border-b border-ink/[0.06] p-4 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search posts</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
            <input className="input pl-10" placeholder="Search title, author or tag…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <select className="input sm:w-56" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>
            <option value="none">Uncategorised</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        {posts.loading && !posts.data ? (
          <LoadingBlock />
        ) : posts.error ? (
          <div className="p-5"><ErrorState message={posts.error} onRetry={posts.reload} /></div>
        ) : !visible.length ? (
          <div className="p-5">
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title={posts.data?.length ? "No posts match" : "No posts yet"}
              text={posts.data?.length ? "Try a different tab, search or category." : "Write the first story for the YCP blog."}
              action={<Link href="/admin/blog/edit" className="btn btn-primary"><Plus className="h-4 w-4" /> New post</Link>}
            />
          </div>
        ) : (
          <ul className="divide-y divide-ink/[0.06]">
            {visible.map((p) => (
              <li key={p.id} className="group flex items-center gap-4 px-4 py-3 transition hover:bg-forest-50/40 sm:px-5">
                <Link href={`/admin/blog/edit?id=${p.id}`} className="relative hidden h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-paper min-[480px]:block">
                  {p.cover_image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.cover_image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-ink/25"><FileText className="h-5 w-5" /></span>
                  )}
                  {p.is_featured && <span className="absolute left-1 top-1 rounded-full bg-volt p-1"><Star className="h-3 w-3 fill-ink text-ink" /></span>}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/blog/edit?id=${p.id}`} className="line-clamp-1 font-semibold hover:text-forest-700">{p.title}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/50">
                    <StatusBadge status={p.status} />
                    <span>{p.category?.name ?? "Uncategorised"}</span>
                    <span>{p.author_name ?? "Unknown author"}</span>
                    <span className="hidden sm:inline">
                      {p.status === "published" && p.published_at ? `Published ${formatShortDate(p.published_at)}` : `Updated ${timeAgo(p.updated_at)}`}
                    </span>
                  </div>
                </div>
                <div className="hidden w-20 text-right text-sm md:block">
                  <span className="font-semibold">{p.view_count.toLocaleString()}</span>
                  <span className="block text-xs text-ink/45">views</span>
                </div>
                <div className="flex items-center gap-1">
                  <Link href={`/admin/blog/edit?id=${p.id}`} className="btn-icon" aria-label={`Edit ${p.title}`}><Pencil className="h-4 w-4" /></Link>
                  <div className="relative">
                    <button className="btn-icon" aria-label="More actions" aria-expanded={menu === p.id} onClick={() => setMenu(menu === p.id ? null : p.id)}>
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    {menu === p.id && (
                      <>
                        <button className="fixed inset-0 z-30 cursor-default" aria-hidden tabIndex={-1} onClick={() => setMenu(null)} />
                        <div className="absolute right-0 z-40 mt-1 w-52 animate-fade-up rounded-2xl border border-ink/10 bg-white p-1.5 shadow-xl">
                          <MenuItem icon={ExternalLink} label={p.status === "published" ? "View live" : "Preview"} href={`/blog/post?slug=${p.slug}`} />
                          {p.status === "published" ? (
                            <MenuItem icon={EyeOff} label="Unpublish" onClick={() => setStatus(p, "draft")} />
                          ) : (
                            <MenuItem icon={Eye} label="Publish now" onClick={() => setStatus(p, "published")} />
                          )}
                          <MenuItem icon={Star} label={p.is_featured ? "Unfeature" : "Feature"} onClick={() => toggleFeatured(p)} />
                          <MenuItem icon={Copy} label="Duplicate" onClick={() => duplicate(p)} />
                          {p.status !== "archived" && <MenuItem icon={FileText} label="Archive" onClick={() => setStatus(p, "archived")} />}
                          <div className="my-1 h-px bg-ink/[0.07]" />
                          <MenuItem icon={Trash2} label="Delete" danger onClick={() => remove(p)} />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function MenuItem({ icon: Icon, label, onClick, href, danger }: { icon: typeof Eye; label: string; onClick?: () => void; href?: string; danger?: boolean }) {
  const cls = cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition", danger ? "text-red-700 hover:bg-red-50" : "hover:bg-forest-50");
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}><Icon className="h-4 w-4" />{label}</a>;
  return <button className={cls} onClick={onClick}><Icon className="h-4 w-4" />{label}</button>;
}
