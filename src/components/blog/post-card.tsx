import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import { cn, formatShortDate } from "@/lib/utils";
import type { BlogPost } from "@/lib/types";

export const postHref = (slug: string) => `/blog/post?slug=${encodeURIComponent(slug)}`;

export function PostCard({ post, className }: { post: BlogPost; className?: string }) {
  return (
    <article className={cn("group flex flex-col", className)}>
      <Link href={postHref(post.slug)} className="relative block aspect-[4/3] overflow-hidden rounded-3xl bg-forest-100">
        {post.cover_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.cover_image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-forest-800 font-display text-5xl font-bold text-volt">✦</div>
        )}
        {post.category && (
          <span className="absolute left-4 top-4 badge bg-white/90 text-ink backdrop-blur">{post.category.name}</span>
        )}
        <span className="absolute bottom-4 right-4 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-volt text-ink opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="h-5 w-5" />
        </span>
      </Link>
      <div className="mt-4 flex items-center gap-3 text-xs font-medium text-ink/50">
        <span>{formatShortDate(post.published_at ?? post.created_at)}</span>
        {post.reading_minutes ? (
          <>
            <span className="h-1 w-1 rounded-full bg-ink/25" />
            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{post.reading_minutes} min read</span>
          </>
        ) : null}
      </div>
      <h3 className="mt-2 text-xl font-bold leading-snug tracking-tight">
        <Link href={postHref(post.slug)} className="bg-gradient-to-r from-volt to-volt bg-[length:0%_40%] bg-left-bottom bg-no-repeat transition-[background-size] duration-300 group-hover:bg-[length:100%_40%]">
          {post.title}
        </Link>
      </h3>
      {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink/60">{post.excerpt}</p>}
      {post.author_name && <p className="mt-3 text-xs font-semibold text-forest-700">By {post.author_name}</p>}
    </article>
  );
}

export function PostCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[4/3] rounded-3xl bg-ink/[0.06]" />
      <div className="mt-4 h-3 w-24 rounded bg-ink/[0.06]" />
      <div className="mt-3 h-5 w-full rounded bg-ink/[0.08]" />
      <div className="mt-2 h-5 w-2/3 rounded bg-ink/[0.08]" />
    </div>
  );
}
