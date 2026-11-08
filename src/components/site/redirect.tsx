"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/feedback";

/**
 * Client-side redirect for the static export (no server redirects available).
 * The <meta refresh> covers no-JS visitors and crawlers; React hoists it into <head>.
 */
export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(to);
  }, [router, to]);
  return (
    <>
      <meta httpEquiv="refresh" content={`0;url=${to}`} />
      <link rel="canonical" href={to} />
      <div className="container-x flex min-h-[50vh] flex-col items-center justify-center gap-3 py-20 text-center text-sm text-ink/60">
        <Spinner className="text-forest-600" />
        <p>This page has moved.</p>
        <Link href={to} className="btn btn-primary btn-sm">Continue</Link>
      </div>
    </>
  );
}
