import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { PROGRAMS, programBySlug } from "@/lib/programs";
import { cn } from "@/lib/utils";
import { RelatedEvents } from "./related-events";

export const dynamicParams = false;
export function generateStaticParams() {
  return PROGRAMS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = programBySlug((await params).slug);
  return p ? { title: p.title, description: p.summary, openGraph: { images: [p.image] } } : {};
}

export default async function ProgramPage({ params }: { params: Promise<{ slug: string }> }) {
  const program = programBySlug((await params).slug);
  if (!program) notFound();
  const others = PROGRAMS.filter((p) => p.slug !== program.slug);
  return (
    <>
      <section className="relative overflow-hidden bg-forest-950 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={program.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/70 to-forest-950/30" />
        <div className="container-x relative pb-16 pt-12 sm:pb-24 sm:pt-16">
          <Link href="/programs" className="inline-flex items-center gap-1.5 text-sm font-medium text-white/60 hover:text-white"><ArrowLeft className="h-4 w-4" /> All programs</Link>
          <span className={cn("badge mt-10 block w-fit", program.accent)}>{program.short}</span>
          <h1 className="mt-4 max-w-4xl display-lg">{program.title}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/75">{program.summary}</p>
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className="container-x grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
          <div>
            <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" />About this program</p>
            <p className="mt-4 font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">{program.description}</p>
          </div>
          <div className="card card-pad sm:p-8">
            <h2 className="text-lg font-bold">What it includes</h2>
            <ul className="mt-5 space-y-3">
              {program.outcomes.map((o) => (
                <li key={o} className="flex items-start gap-3 text-ink/75">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-volt"><Check className="h-3.5 w-3.5" /></span>{o}
                </li>
              ))}
            </ul>
            <Link href="/join" className="btn btn-primary mt-8 w-full">Join to take part <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      <RelatedEvents category={program.category} />

      <section className="py-16 sm:py-24">
        <div className="container-x">
          <h2 className="display-md">Explore other programs</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {others.map((p) => (
              <Link key={p.slug} href={`/programs/${p.slug}`} className="group relative flex min-h-[220px] flex-col justify-end overflow-hidden rounded-[2rem] p-6 text-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/50 to-transparent" />
                <h3 className="relative text-xl font-bold">{p.title}</h3>
                <span className="relative mt-2 inline-flex items-center gap-1 text-sm font-semibold text-volt">Explore <ArrowUpRight className="h-4 w-4" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
