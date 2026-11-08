import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Search } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0 text-ink [mask-image:radial-gradient(ellipse_at_center,black,transparent_65%)]" />
        <div className="container-x relative flex min-h-[70vh] flex-col items-center justify-center py-20 text-center">
          <p className="font-display text-[clamp(6rem,22vw,14rem)] font-bold leading-none tracking-tighter text-forest-900">
            4<span className="inline-block -rotate-12 text-volt-600">0</span>4
          </p>
          <h1 className="mt-4 display-md">This page took a different path.</h1>
          <p className="mx-auto mt-4 max-w-md text-ink/60">The page you’re looking for may have moved when we redesigned the website. Try one of these instead.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn btn-primary btn-lg"><ArrowLeft className="h-4 w-4" /> Back home</Link>
            <Link href="/blog" className="btn btn-outline btn-lg"><Search className="h-4 w-4" /> Read the blog</Link>
            <Link href="/events" className="btn btn-outline btn-lg">Browse events <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
