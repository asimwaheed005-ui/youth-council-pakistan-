import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Compass, Eye, Target } from "lucide-react";
import { PageHero, SectionHeading } from "@/components/site/chrome";
import { ABOUT, ORG, PRESIDENT } from "@/lib/content";
import { PROGRAMS } from "@/lib/programs";

export const metadata: Metadata = {
  title: "About us",
  description: ABOUT.tagline,
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Our story"
        crumbs={[{ label: "About" }]}
        title={<>A movement to awaken, empower and <span className="text-forest-600">connect</span> the youth of Pakistan.</>}
        description={ABOUT.tagline}
      />

      <section className="pb-20 sm:pb-28">
        <div className="container-x">
          <div className="grid gap-4 sm:grid-cols-3 sm:grid-rows-2" style={{ minHeight: 0 }}>
            <div className="overflow-hidden rounded-[2rem] sm:col-span-2 sm:row-span-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ABOUT.images.community} alt="Youth Council Pakistan members at a gathering" className="h-full max-h-[560px] w-full object-cover" />
            </div>
            <div className="flex flex-col justify-between rounded-[2rem] bg-forest-900 p-7 text-white">
              <p className="eyebrow text-volt">Founded</p>
              <div>
                <p className="font-display text-5xl font-bold tracking-tight">2016</p>
                <p className="mt-2 text-sm text-white/65">{ORG.founded} in {ORG.foundedPlace}.</p>
              </div>
            </div>
            <div className="overflow-hidden rounded-[2rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ABOUT.images.diplomacy} alt="YCP youth diplomacy engagement" className="h-full min-h-[200px] w-full object-cover" loading="lazy" />
            </div>
          </div>
        </div>
      </section>

      <section className="pb-20 sm:pb-28">
        <div className="container-x grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div>
            <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" />What we do</p>
            <h2 className="mt-3 display-md">Shaping the leaders of tomorrow — starting today.</h2>
          </div>
          <div className="space-y-5 text-lg leading-relaxed text-ink/70">
            <p>{ABOUT.whatWeDo}</p>
            <p>{PRESIDENT.message[1]}</p>
            <p>{ABOUT.whyItMatters}</p>
          </div>
        </div>
      </section>

      <section className="bg-forest-950 py-20 text-white sm:py-28">
        <div className="container-x grid gap-4 lg:grid-cols-3">
          {[
            { icon: Target, label: "Mission", text: ABOUT.mission },
            { icon: Eye, label: "Vision", text: ABOUT.vision },
            { icon: Compass, label: "Approach", text: "We connect grassroots action with global opportunities — combining training, research, advocacy and diplomacy so young people can lead progress on the UN Sustainable Development Goals." },
          ].map((b, i) => (
            <div key={b.label} className={i === 0 ? "rounded-[2rem] bg-volt p-8 text-ink" : "rounded-[2rem] border border-white/10 bg-white/[0.04] p-8"}>
              <b.icon className="h-8 w-8" />
              <h2 className="mt-8 text-2xl font-bold">Our {b.label.toLowerCase()}</h2>
              <p className={i === 0 ? "mt-3 leading-relaxed text-ink/75" : "mt-3 leading-relaxed text-white/65"}>{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <div className="container-x">
          <SectionHeading eyebrow="How we work" title="Four commitments behind everything we do." />
          <ol className="grid gap-px overflow-hidden rounded-[2rem] bg-ink/10 sm:grid-cols-2">
            {ABOUT.pillars.map((p, i) => (
              <li key={p.title} className="bg-paper p-7 sm:p-9">
                <span className="font-display text-5xl font-bold text-forest-200">0{i + 1}</span>
                <h3 className="mt-4 text-xl font-bold">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-ink/65">{p.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-paper-2/60 py-20 sm:py-28">
        <div className="container-x">
          <SectionHeading eyebrow="Our values" title="What we stand for." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {ABOUT.values.map((v) => (
              <div key={v.title} className="card card-pad">
                <span className="text-xl text-forest-600">✦</span>
                <h3 className="mt-3 text-lg font-bold">{v.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink/60">{v.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <div className="container-x">
          <SectionHeading
            eyebrow="Programs"
            title="Where our work happens."
            action={<Link href="/programs" className="btn btn-outline">All programs <ArrowUpRight className="h-4 w-4" /></Link>}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PROGRAMS.map((p) => (
              <Link key={p.slug} href={`/programs/${p.slug}`} className="group card overflow-hidden transition hover:-translate-y-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
                <div className="p-5">
                  <h3 className="font-bold leading-snug">{p.title}</h3>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-forest-700">Learn more <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-20 sm:pb-28">
        <div className="container-x">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-forest-800 px-6 py-14 text-center text-white sm:px-12 sm:py-20">
            <div className="bg-grid pointer-events-none absolute inset-0 text-white [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
            <div className="relative">
              <p className="eyebrow text-volt">Your next chapter</p>
              <h2 className="mx-auto mt-3 max-w-3xl display-lg">The youth of Pakistan are the force of today.</h2>
              <p className="mx-auto mt-4 max-w-xl text-white/70">Join young people across Pakistan who are learning, leading and representing their country with purpose.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/join" className="btn btn-volt btn-lg">Become a member <ArrowUpRight className="h-4 w-4" /></Link>
                <Link href="/leadership" className="btn btn-outline-light btn-lg">Meet our leadership</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
