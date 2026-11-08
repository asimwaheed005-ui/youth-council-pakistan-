import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { PageHero } from "@/components/site/chrome";
import { PROGRAMS } from "@/lib/programs";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Programs",
  description: "Leadership development, climate action, youth diplomacy and education & research — the four pillars of Youth Council Pakistan.",
};

export default function ProgramsPage() {
  return (
    <>
      <PageHero
        eyebrow="Programs & initiatives"
        crumbs={[{ label: "Programs" }]}
        title={<>Purpose, in <span className="text-forest-600">every direction.</span></>}
        description="Explore the four areas where learning, leadership and meaningful participation come together."
      />
      <section className="pb-20 sm:pb-28">
        <div className="container-x space-y-6">
          {PROGRAMS.map((p, i) => (
            <article key={p.slug} className={cn("group grid overflow-hidden rounded-[2rem] bg-white ring-1 ring-ink/[0.06] lg:grid-cols-2", i % 2 === 1 && "lg:[&>*:first-child]:order-2")}>
              <Link href={`/programs/${p.slug}`} className="relative block min-h-[260px] overflow-hidden" tabIndex={-1} aria-hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" loading={i ? "lazy" : undefined} />
                <span className={cn("badge absolute left-5 top-5", p.accent)}>0{i + 1} · {p.short}</span>
              </Link>
              <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-14">
                <h2 className="display-md">{p.title}</h2>
                <p className="mt-4 text-lg leading-relaxed text-ink/65">{p.summary}</p>
                <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                  {p.outcomes.map((o) => (
                    <li key={o} className="flex items-start gap-2 text-sm text-ink/75">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-forest-100 text-forest-700"><Check className="h-3 w-3" /></span>{o}
                    </li>
                  ))}
                </ul>
                <Link href={`/programs/${p.slug}`} className="btn btn-primary mt-8 w-fit">Explore {p.short.toLowerCase()} <ArrowUpRight className="h-4 w-4" /></Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="pb-20 sm:pb-28">
        <div className="container-x flex flex-col items-start justify-between gap-6 rounded-[2rem] bg-forest-900 p-8 text-white sm:flex-row sm:items-center sm:p-12">
          <div>
            <h2 className="display-md">One connected mission.</h2>
            <p className="mt-2 max-w-xl text-white/65">Our programs connect education, advocacy, leadership and dialogue to empower young Pakistanis.</p>
          </div>
          <Link href="/join" className="btn btn-volt btn-lg shrink-0">Get involved <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </>
  );
}
