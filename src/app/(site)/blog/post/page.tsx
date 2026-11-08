"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Clock, Eye, Facebook, Link2, Linkedin, MessageCircle, Newspaper, Pencil, Twitter } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync, useDocumentTitle } from "@/lib/hooks";
import { canAccess } from "@/lib/roles";
import { cn, formatDate, initials } from "@/lib/utils";
import type { BlogPost } from "@/lib/types";
import { NewsletterForm } from "@/components/site/chrome";
import { RichContent } from "@/components/ui/rich-content";
import { StatusBadge } from "@/components/ui/status";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { PostCard, postHref } from "@/components/blog/post-card";

const SELECT = "*, category:blog_categories(id,name,slug)";

export default function BlogPostPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <PostView />
    </Suspense>
  );
}

function PostView() {
  const slug = useSearchParams().get("slug") ?? "";
  const { role } = useAuth();

  const post = useAsync(async () => {
    if (!slug) return null;
    const { data, error } = await supabase.from("blog_posts").select(SELECT).eq("slug", slug).maybeSingle();
    if (error) throw error;
    return (data as BlogPost) ?? null;
  }, [slug, role]);

  const p = post.data;
  useDocumentTitle(p ? p.seo_title || p.title : slug ? undefined : "Blog");

  // Meta description for client-rendered page
  useEffect(() => {
    if (!p) return;
    const desc = p.seo_description || p.excerpt;
    if (!desc) return;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", "description");
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", desc);
  }, [p]);

  // Count one view per session per article
  useEffect(() => {
    if (!p || p.status !== "published") return;
    const key = `ycp-view-${p.slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    supabase.rpc("increment_post_view", { p_slug: p.slug }).then(() => {});
  }, [p]);

  const neighbours = useAsync(async () => {
    if (!p || p.status !== "published" || !p.published_at) return { prev: null, next: null, related: [] as BlogPost[] };
    const [older, newer, related] = await Promise.all([
      supabase.from("blog_posts").select("title,slug").eq("status", "published").lt("published_at", p.published_at).order("published_at", { ascending: false }).limit(1),
      supabase.from("blog_posts").select("title,slug").eq("status", "published").gt("published_at", p.published_at).order("published_at", { ascending: true }).limit(1),
      (p.category_id
        ? supabase.from("blog_posts").select(SELECT).eq("status", "published").eq("category_id", p.category_id).neq("id", p.id)
        : supabase.from("blog_posts").select(SELECT).eq("status", "published").neq("id", p.id)
      ).order("published_at", { ascending: false }).limit(3),
    ]);
    let rel = (related.data as BlogPost[]) ?? [];
    if (rel.length < 3) {
      const { data } = await supabase.from("blog_posts").select(SELECT).eq("status", "published").neq("id", p.id).order("published_at", { ascending: false }).limit(6);
      const extra = ((data as BlogPost[]) ?? []).filter((x) => !rel.some((r) => r.id === x.id));
      rel = [...rel, ...extra].slice(0, 3);
    }
    return {
      prev: (older.data?.[0] as Pick<BlogPost, "title" | "slug">) ?? null,
      next: (newer.data?.[0] as Pick<BlogPost, "title" | "slug">) ?? null,
      related: rel,
    };
  }, [p?.id]);

  if (post.loading) return <LoadingBlock label="Loading article…" className="py-32" />;
  if (post.error) return <div className="container-x py-24"><ErrorState message={post.error} onRetry={post.reload} /></div>;
  if (!p) {
    return (
      <div className="container-x py-24">
        <EmptyState
          icon={<Newspaper className="h-6 w-6" />}
          title="We couldn't find that article"
          text="It may have been moved, unpublished, or the link is incomplete."
          action={<Link href="/blog" className="btn btn-primary"><ArrowLeft className="h-4 w-4" /> Back to the journal</Link>}
        />
      </div>
    );
  }

  const isPreview = p.status !== "published" || (p.published_at && new Date(p.published_at) > new Date());

  return (
    <article>
      {isPreview && (
        <div className="bg-amber-100 text-amber-900">
          <div className="container-x flex flex-wrap items-center gap-3 py-3 text-sm font-medium">
            <Eye className="h-4 w-4" /> Preview — this article is not published and is only visible to staff.
            <StatusBadge status={p.status} />
            {canAccess(role, "blog") && (
              <Link href={`/admin/blog/edit?id=${p.id}`} className="ml-auto inline-flex items-center gap-1 font-bold underline underline-offset-4">
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-paper">
        <div className="container-x pb-10 pt-10 sm:pt-14">
          <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 text-xs font-medium text-ink/45">
            <Link href="/" className="hover:underline">Home</Link><span>/</span>
            <Link href="/blog" className="hover:underline">Journal</Link>
            {p.category && (<><span>/</span><Link href={`/blog?category=${p.category.slug}`} className="hover:underline">{p.category.name}</Link></>)}
          </nav>
          <div className="mx-auto max-w-4xl text-center">
            {p.category && (
              <Link href={`/blog?category=${p.category.slug}`} className="badge bg-volt px-3 py-1 text-ink">{p.category.name}</Link>
            )}
            <h1 className="mt-5 font-display text-[clamp(2rem,5vw,3.75rem)] font-bold leading-[1.03] tracking-[-0.035em]">{p.title}</h1>
            {p.excerpt && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink/65">{p.excerpt}</p>}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-sm text-ink/60">
              <span className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-700 text-xs font-bold text-volt">{initials(p.author_name ?? "YCP")}</span>
                <span className="font-semibold text-ink">{p.author_name ?? "Youth Council Pakistan"}</span>
              </span>
              <span>{formatDate(p.published_at ?? p.created_at)}</span>
              {p.reading_minutes ? <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" />{p.reading_minutes} min read</span> : null}
            </div>
          </div>
        </div>
        {p.cover_image && (
          <div className="container-x">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.cover_image} alt="" className="mx-auto aspect-[16/8] w-full max-w-6xl rounded-4xl object-cover shadow-2xl shadow-forest-950/10" />
          </div>
        )}
      </header>

      {/* Body */}
      <div className={cn("bg-paper", p.cover_image ? "pt-12" : "pt-2")}>
        <div className="container-x grid gap-10 pb-20 lg:grid-cols-[80px_1fr_80px]">
          <aside className="hidden lg:block">
            <div className="sticky top-28"><ShareBar title={p.title} vertical /></div>
          </aside>
          <div className="mx-auto w-full max-w-3xl">
            <RichContent html={p.content} />
            {p.tags?.length > 0 && (
              <div className="mt-10 flex flex-wrap gap-2">
                {p.tags.map((t) => <span key={t} className="chip">#{t}</span>)}
              </div>
            )}
            <div className="mt-10 flex flex-col gap-4 border-y border-ink/10 py-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold">Share this article</p>
              <ShareBar title={p.title} />
            </div>

            {/* Prev / next */}
            {(neighbours.data?.prev || neighbours.data?.next) && (
              <nav className="mt-10 grid gap-4 sm:grid-cols-2" aria-label="More articles">
                {neighbours.data?.prev ? (
                  <Link href={postHref(neighbours.data.prev.slug)} className="card card-pad group transition hover:border-forest-300">
                    <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-ink/45"><ArrowLeft className="h-3.5 w-3.5" /> Previous</span>
                    <span className="mt-2 line-clamp-2 block font-display font-bold group-hover:text-forest-700">{neighbours.data.prev.title}</span>
                  </Link>
                ) : <span />}
                {neighbours.data?.next && (
                  <Link href={postHref(neighbours.data.next.slug)} className="card card-pad group text-right transition hover:border-forest-300">
                    <span className="flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-wider text-ink/45">Next <ArrowRight className="h-3.5 w-3.5" /></span>
                    <span className="mt-2 line-clamp-2 block font-display font-bold group-hover:text-forest-700">{neighbours.data.next.title}</span>
                  </Link>
                )}
              </nav>
            )}

            <div className="mt-10 rounded-4xl bg-forest-900 p-7 text-white sm:p-9">
              <p className="eyebrow text-volt">Never miss a story</p>
              <p className="mt-2 font-display text-2xl font-bold">Get the YCP journal in your inbox.</p>
              <div className="mt-5"><NewsletterForm dark source="article" /></div>
            </div>
          </div>
          <div className="hidden lg:block" />
        </div>
      </div>

      {/* Related */}
      {neighbours.data && neighbours.data.related.length > 0 && (
        <section className="bg-white py-16 sm:py-20">
          <div className="container-x">
            <div className="mb-10 flex items-end justify-between gap-4">
              <h2 className="display-md">Keep reading</h2>
              <Link href="/blog" className="btn btn-outline">All stories <ArrowUpRight className="h-4 w-4" /></Link>
            </div>
            <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {neighbours.data.related.map((r) => <PostCard key={r.id} post={r} />)}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}

function ShareBar({ title, vertical = false }: { title: string; vertical?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(window.location.href), []);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: "Share on WhatsApp", icon: MessageCircle, href: `https://wa.me/?text=${t}%20${u}` },
    { label: "Share on X", icon: Twitter, href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { label: "Share on LinkedIn", icon: Linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: "Share on Facebook", icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
  ];
  return (
    <div className={cn("flex gap-2", vertical && "flex-col items-center")}>
      {vertical && <span className="eyebrow mb-1 text-ink/40">Share</span>}
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noreferrer" aria-label={l.label} title={l.label} className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 bg-white text-ink/70 transition hover:border-forest-600 hover:bg-forest-700 hover:text-white">
          <l.icon className="h-4 w-4" />
        </a>
      ))}
      <button
        type="button"
        aria-label="Copy link"
        title="Copy link"
        onClick={() => {
          navigator.clipboard?.writeText(url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          });
        }}
        className={cn("flex h-10 w-10 items-center justify-center rounded-full border transition", copied ? "border-forest-600 bg-volt text-ink" : "border-ink/10 bg-white text-ink/70 hover:border-forest-600 hover:bg-forest-700 hover:text-white")}
      >
        {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
      </button>
    </div>
  );
}
