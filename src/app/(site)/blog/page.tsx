"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Clock, Newspaper, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, formatDate } from "@/lib/utils";
import type { BlogCategory, BlogPost } from "@/lib/types";
import { NewsletterForm } from "@/components/site/chrome";
import { EmptyState, ErrorState, LoadingBlock, Spinner } from "@/components/ui/feedback";
import { PostCard, PostCardSkeleton, postHref } from "@/components/blog/post-card";

const PAGE_SIZE = 9;
const SELECT = "*, category:blog_categories(id,name,slug)";

export default function BlogPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <BlogIndex />
    </Suspense>
  );
}

function BlogIndex() {
  const params = useSearchParams();
  const router = useRouter();
  const categorySlug = params.get("category") ?? "";
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [search, setSearch] = useState(params.get("q") ?? "");

  // debounce search input
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const categories = useAsync(async () => {
    const { data, error } = await supabase.from("blog_categories").select("*").order("name");
    if (error) throw error;
    return data as BlogCategory[];
  }, []);

  const activeCategory = categories.data?.find((c) => c.slug === categorySlug) ?? null;
  const filtering = !!categorySlug || !!search;

  const featured = useAsync(async () => {
    const { data, error } = await supabase
      .from("blog_posts")
      .select(SELECT)
      .eq("status", "published")
      .order("is_featured", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(3);
    if (error) throw error;
    return data as BlogPost[];
  }, []);

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const excludeIds = useMemo(() => (filtering ? [] : (featured.data ?? []).map((p) => p.id)), [filtering, featured.data]);
  const ready = !categorySlug || !!categories.data;
  const waitForFeatured = !filtering && featured.loading;

  async function fetchPage(offset: number) {
    let q = supabase.from("blog_posts").select(SELECT, { count: "exact" }).eq("status", "published");
    if (categorySlug) {
      if (!activeCategory) return { rows: [] as BlogPost[], count: 0 };
      q = q.eq("category_id", activeCategory.id);
    }
    if (search) {
      const safe = search.replace(/[,()%*\\]/g, " ").trim();
      if (safe) q = q.or(`title.ilike.%${safe}%,excerpt.ilike.%${safe}%,author_name.ilike.%${safe}%`);
    }
    if (excludeIds.length) q = q.not("id", "in", `(${excludeIds.join(",")})`);
    const { data, error, count } = await q.order("published_at", { ascending: false }).range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    return { rows: data as BlogPost[], count: count ?? 0 };
  }

  useEffect(() => {
    if (!ready || waitForFeatured) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchPage(0)
      .then(({ rows, count }) => {
        if (cancelled) return;
        setPosts(rows);
        setTotal(count);
      })
      .catch((e) => !cancelled && setError(errorMessage(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, waitForFeatured, categorySlug, search, activeCategory?.id, excludeIds.join(",")]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const { rows, count } = await fetchPage(posts.length);
      setPosts((p) => [...p, ...rows]);
      setTotal(count);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  }

  function setCategory(slug: string) {
    const next = new URLSearchParams(params.toString());
    if (slug) next.set("category", slug);
    else next.delete("category");
    router.replace(`/blog${next.toString() ? `?${next}` : ""}`, { scroll: false });
  }

  const [lead, ...secondary] = featured.data ?? [];

  return (
    <>
      {/* Masthead */}
      <section className="relative overflow-hidden bg-paper">
        <div className="bg-grid pointer-events-none absolute inset-0 text-ink [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_60%)]" />
        <div className="container-x relative pb-10 pt-12 sm:pt-16">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" /> The YCP Journal</p>
              <h1 className="mt-4 display-xl">
                Ideas, reports &amp;<br />
                <span className="relative inline-block">
                  <span className="relative z-10">voices</span>
                  <span className="absolute inset-x-0 bottom-[0.08em] z-0 h-[0.32em] -rotate-1 rounded bg-volt" />
                </span>{" "}
                of young Pakistan.
              </h1>
            </div>
            <p className="max-w-sm text-ink/65 lg:pb-3">Analysis, event reports and opinion from Youth Council Pakistan members on leadership, climate, diplomacy and youth development.</p>
          </div>

          {/* Search + categories */}
          <div className="mt-10 flex flex-col gap-4 border-y border-ink/10 py-4 lg:flex-row lg:items-center">
            <label className="relative w-full shrink-0 lg:w-72">
              <span className="sr-only">Search articles</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search articles, authors…" className="input rounded-full pl-11 pr-10" />
              {query && (
                <button className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink/40 hover:text-ink" aria-label="Clear search" onClick={() => setQuery("")}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" role="tablist" aria-label="Categories">
              <button role="tab" aria-selected={!categorySlug} className={cn("chip shrink-0", !categorySlug && "chip-active")} onClick={() => setCategory("")}>All stories</button>
              {categories.data?.map((c) => (
                <button key={c.id} role="tab" aria-selected={categorySlug === c.slug} className={cn("chip shrink-0", categorySlug === c.slug && "chip-active")} onClick={() => setCategory(c.slug)}>
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured */}
      {!filtering && (
        <section className="bg-paper pb-16">
          <div className="container-x">
            {featured.error ? (
              <ErrorState message={featured.error} onRetry={featured.reload} />
            ) : featured.loading ? (
              <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
                <div className="aspect-[16/10] animate-pulse rounded-4xl bg-ink/[0.06]" />
                <div className="space-y-6"><PostCardSkeleton /></div>
              </div>
            ) : lead ? (
              <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
                <Link href={postHref(lead.slug)} className="group relative block min-h-[420px] overflow-hidden rounded-4xl bg-forest-900 text-white">
                  {lead.cover_image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={lead.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-700 group-hover:scale-[1.03]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/60 to-transparent" />
                  <div className="relative flex h-full min-h-[420px] flex-col justify-end p-6 sm:p-10">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge bg-volt text-ink">{lead.is_featured ? "Featured" : "Latest"}</span>
                      {lead.category && <span className="badge bg-white/15 text-white backdrop-blur">{lead.category.name}</span>}
                    </div>
                    <h2 className="mt-4 max-w-2xl font-display text-[clamp(1.7rem,3.6vw,2.9rem)] font-bold leading-[1.05] tracking-tight">{lead.title}</h2>
                    {lead.excerpt && <p className="mt-3 line-clamp-2 max-w-xl text-white/75">{lead.excerpt}</p>}
                    <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-white/70">
                      {lead.author_name && <span className="font-semibold text-white">{lead.author_name}</span>}
                      <span>{formatDate(lead.published_at)}</span>
                      {lead.reading_minutes ? <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{lead.reading_minutes} min</span> : null}
                      <span className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-volt text-ink transition group-hover:rotate-45"><ArrowUpRight className="h-5 w-5" /></span>
                    </div>
                  </div>
                </Link>
                <div className="flex flex-col gap-6">
                  <p className="eyebrow text-ink/45">Also worth reading</p>
                  {secondary.map((p, i) => (
                    <Link key={p.id} href={postHref(p.slug)} className="group flex gap-4 border-b border-ink/10 pb-6 last:border-0">
                      <span className="font-display text-3xl font-bold text-forest-300">0{i + 2}</span>
                      <div className="min-w-0 flex-1">
                        {p.category && <p className="eyebrow text-forest-600">{p.category.name}</p>}
                        <h3 className="mt-1 text-lg font-bold leading-snug group-hover:text-forest-700">{p.title}</h3>
                        <p className="mt-1 text-xs text-ink/50">{formatDate(p.published_at)}</p>
                      </div>
                      {p.cover_image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.cover_image} alt="" loading="lazy" className="hidden h-20 w-20 shrink-0 rounded-2xl object-cover sm:block" />
                      )}
                    </Link>
                  ))}
                  <div className="mt-auto rounded-3xl bg-forest-900 p-6 text-white">
                    <p className="font-display text-xl font-bold">Get new stories by email.</p>
                    <p className="mt-1 text-sm text-white/60">One thoughtful update — no spam.</p>
                    <div className="mt-4"><NewsletterForm dark source="blog" /></div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      )}

      {/* Grid */}
      <section className="bg-white py-16 sm:py-20">
        <div className="container-x">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-forest-600">{search ? "Search results" : activeCategory ? "Category" : "Archive"}</p>
              <h2 className="mt-2 display-md">{search ? <>Results for “{search}”</> : activeCategory ? activeCategory.name : "All stories"}</h2>
              {activeCategory?.description && <p className="mt-2 max-w-xl text-ink/60">{activeCategory.description}</p>}
            </div>
            {total !== null && !loading && <p className="text-sm text-ink/50">{total + excludeIds.length} {total + excludeIds.length === 1 ? "story" : "stories"}</p>}
          </div>

          {error ? (
            <ErrorState message={error} />
          ) : loading ? (
            <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <PostCardSkeleton key={i} />)}</div>
          ) : posts.length === 0 ? (
            categorySlug && categories.data && !activeCategory ? (
              <EmptyState icon={<Newspaper className="h-6 w-6" />} title="Category not found" text="This category doesn't exist any more." action={<button className="btn btn-primary" onClick={() => setCategory("")}>See all stories</button>} />
            ) : filtering ? (
              <EmptyState icon={<Search className="h-6 w-6" />} title="No stories match" text="Try a different search term or category." action={<button className="btn btn-outline" onClick={() => { setQuery(""); setCategory(""); }}>Clear filters</button>} />
            ) : excludeIds.length ? null : (
              <EmptyState icon={<Newspaper className="h-6 w-6" />} title="No stories yet" text="New articles will appear here as soon as they're published." />
            )
          ) : (
            <>
              <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {posts.map((p) => <PostCard key={p.id} post={p} />)}
              </div>
              {total !== null && posts.length < total && (
                <div className="mt-14 flex justify-center">
                  <button className="btn btn-outline btn-lg" onClick={loadMore} disabled={loadingMore}>
                    {loadingMore && <Spinner className="h-4 w-4" />} Load more stories
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Write for us */}
      <section className="bg-paper py-16">
        <div className="container-x">
          <div className="relative overflow-hidden rounded-4xl bg-volt p-8 sm:p-12">
            <span className="pointer-events-none absolute -right-6 -top-10 font-display text-[12rem] font-bold leading-none text-ink/[0.06]">✦</span>
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <p className="eyebrow text-forest-800">Write for the journal</p>
                <h2 className="mt-2 display-md">Have a perspective young Pakistan needs to hear?</h2>
                <p className="mt-3 text-ink/70">Members and contributors can pitch op-eds, research summaries and event reports to our editorial team.</p>
              </div>
              <Link href="/contact" className="btn btn-dark btn-lg self-start lg:self-auto">Pitch a story <ArrowUpRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
