"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Clock, Globe2, HandHeart, MapPin, Quote, Sparkles, UserPlus, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync, useSiteSetting } from "@/lib/hooks";
import { cn, formatDate } from "@/lib/utils";
import { ABOUT, FOCUS_AREAS, PRESIDENT } from "@/lib/content";
import { PROGRAMS } from "@/lib/programs";
import type { BlogPost, HomepageSettings, YcpEvent } from "@/lib/types";
import { NewsletterForm, SectionHeading } from "@/components/site/chrome";
import { EVENT_CARD_FIELDS, EventCard, SkeletonGrid, eventDateText, eventHref, scopeLabel } from "@/components/site/events";
import { EmptyState } from "@/components/ui/feedback";

const DEFAULT_HOME: HomepageSettings = {
  eyebrow: "Youth-led since 2016",
  headline: "Young Pakistan is ready to lead.",
  subheadline:
    "Youth Council Pakistan connects young people with leadership training, climate action, diplomacy and research — at home and on the world stage.",
  primary_cta_label: "Become a member",
  primary_cta_href: "/join",
  secondary_cta_label: "Explore our work",
  secondary_cta_href: "/programs",
  hero_image: "/images/leadership.jpg",
  stats: [
    { value: "2016", label: "Founded in Swabi, KP" },
    { value: "24+", label: "Documented events" },
    { value: "6", label: "Countries engaged" },
    { value: "15–35", label: "Age range of members" },
  ],
};

type PostCard = Pick<BlogPost, "id" | "title" | "slug" | "excerpt" | "cover_image" | "published_at" | "reading_minutes" | "author_name"> & {
  category: { name: string; slug: string } | null;
};

export function HomeView() {
  const settings = useSiteSetting("homepage");
  const home: HomepageSettings = { ...DEFAULT_HOME, ...(settings.data ?? {}) };
  const stats = home.stats?.length ? home.stats : DEFAULT_HOME.stats;

  return (
    <>
      <Hero home={home} />
      <StatsBand stats={stats} />
      <Marquee />
      <WhoWeAre />
      <ProgramsBento />
      <EventsSection />
      <GetInvolved />
      <PresidentBand />
      <LatestPosts />
    </>
  );
}

function Hero({ home }: { home: HomepageSettings }) {
  const words = home.headline.trim().split(/\s+/);
  const split = words.length > 3 ? words.length - 2 : words.length;
  const lead = words.slice(0, split).join(" ");
  const tail = words.slice(split).join(" ");
  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 text-ink [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_60%)]" />
      <div className="container-x relative grid items-center gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-24">
        <div className="animate-fade-up">
          <p className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white px-3 py-1.5 text-xs font-semibold text-ink/70">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-forest-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-forest-500" /></span>
            {home.eyebrow}
          </p>
          <h1 className="mt-6 display-xl">
            {lead}{" "}
            {tail && (
              <span className="relative inline-block whitespace-nowrap">
                <span className="absolute inset-x-[-0.08em] bottom-[0.06em] top-[0.42em] -z-0 -rotate-1 rounded-lg bg-volt" aria-hidden />
                <span className="relative">{tail}</span>
              </span>
            )}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/65">{home.subheadline}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={home.primary_cta_href || "/join"} className="btn btn-primary btn-lg">{home.primary_cta_label} <ArrowUpRight className="h-4 w-4" /></Link>
            <Link href={home.secondary_cta_href || "/programs"} className="btn btn-outline btn-lg">{home.secondary_cta_label}</Link>
          </div>
          <div className="mt-10 flex items-center gap-4">
            <div className="flex -space-x-3">
              {["/images/community.jpg", "/images/dialogue.jpg", "/images/climate.jpg"].map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" className="h-10 w-10 rounded-full border-2 border-paper object-cover" />
              ))}
              <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-paper bg-forest-700 text-volt"><Users className="h-4 w-4" /></span>
            </div>
            <p className="text-sm leading-snug text-ink/60">
              <strong className="text-ink">A nationwide network</strong><br />of students & young professionals
            </p>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
          <div className="grid grid-cols-6 grid-rows-6 gap-3 sm:gap-4" style={{ aspectRatio: "1 / 1" }}>
            <figure className="relative col-span-4 row-span-6 overflow-hidden rounded-[2rem] bg-paper-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={home.hero_image || "/images/leadership.jpg"} alt="Youth Council Pakistan members gathered together" className="h-full w-full object-cover" fetchPriority="high" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest-950/70 via-transparent to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                <p className="eyebrow text-volt">The YCP community</p>
                <p className="mt-1 font-display text-lg font-bold leading-tight sm:text-xl">Different voices.<br />One shared purpose.</p>
              </figcaption>
            </figure>
            <div className="col-span-2 row-span-3 overflow-hidden rounded-[1.5rem] bg-paper-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/dialogue.jpg" alt="YCP members in dialogue" className="h-full w-full object-cover" />
            </div>
            <div className="col-span-2 row-span-3 overflow-hidden rounded-[1.5rem] bg-paper-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/climate.jpg" alt="YCP climate action activity" className="h-full w-full object-cover" />
            </div>
          </div>
          {/* rotating stamp */}
          <div className="absolute -left-4 -top-4 hidden h-28 w-28 items-center justify-center rounded-full bg-forest-900 text-volt shadow-xl sm:flex" aria-hidden>
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full animate-[spin_18s_linear_infinite]">
              <defs><path id="stamp-circle" d="M50,50 m-36,0 a36,36 0 1,1 72,0 a36,36 0 1,1 -72,0" /></defs>
              <text className="fill-current font-sans text-[9.5px] font-bold uppercase tracking-[0.2em]"><textPath href="#stamp-circle">Inspire · Connect · Lead ·</textPath></text>
            </svg>
            <Globe2 className="h-8 w-8" />
          </div>
          <div className="absolute -bottom-5 right-2 flex items-center gap-3 rounded-2xl bg-white p-3 pr-5 shadow-xl shadow-ink/10 sm:-right-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-volt"><Sparkles className="h-5 w-5" /></span>
            <span className="text-sm leading-tight"><strong className="block">Local roots</strong><span className="text-ink/55">Global reach</span></span>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatsBand({ stats }: { stats: HomepageSettings["stats"] }) {
  return (
    <section className="bg-forest-900 text-white" aria-label="YCP at a glance">
      <div className="container-x grid grid-cols-2 gap-y-8 py-10 sm:py-12 lg:grid-cols-4">
        {stats.slice(0, 4).map((s, i) => (
          <div key={`${s.label}-${i}`} className={cn("px-2 sm:px-6", i > 0 && "lg:border-l lg:border-white/10", i % 2 === 1 && "border-l border-white/10 lg:border-l")}>
            <p className="font-display text-4xl font-bold tracking-tight text-volt sm:text-5xl">{s.value}</p>
            <p className="mt-1 text-sm text-white/60">{s.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Marquee() {
  const items = [...FOCUS_AREAS, ...FOCUS_AREAS];
  return (
    <div className="relative overflow-hidden border-y border-ink/10 bg-volt py-4" aria-hidden>
      <div className="flex w-max animate-marquee gap-8 whitespace-nowrap font-display text-2xl font-bold tracking-tight sm:text-3xl">
        {items.map((t, i) => (
          <span key={i} className="flex items-center gap-8">{t}<span className="text-forest-700">✦</span></span>
        ))}
      </div>
    </div>
  );
}

function WhoWeAre() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-x grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" />Who we are</p>
          <div className="mt-6 hidden overflow-hidden rounded-[2rem] lg:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ABOUT.images.community} alt="Youth Council Pakistan gathering" className="aspect-[4/3] w-full object-cover" loading="lazy" />
          </div>
        </div>
        <div>
          <p className="font-display text-[clamp(1.6rem,3.2vw,2.6rem)] font-semibold leading-[1.15] tracking-tight">
            {ABOUT.tagline.split(" by ")[0]}{" "}
            <span className="text-ink/40">by {ABOUT.tagline.split(" by ")[1] ?? ""}</span>
          </p>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink/65">{ABOUT.whatWeDo}</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl bg-forest-50 p-6">
              <p className="eyebrow text-forest-600">Our mission</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/75">{ABOUT.mission}</p>
            </div>
            <div className="rounded-3xl bg-white p-6 ring-1 ring-ink/[0.07]">
              <p className="eyebrow text-forest-600">Why it matters</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/75">{ABOUT.whyItMatters}</p>
            </div>
          </div>
          <Link href="/about" className="btn btn-dark mt-8">Read our story <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </section>
  );
}

function ProgramsBento() {
  return (
    <section className="bg-paper-2/60 py-20 sm:py-28">
      <div className="container-x">
        <SectionHeading
          eyebrow="What we do"
          title={<>Four pillars. <span className="text-forest-600">One movement.</span></>}
          description="Different paths, a shared ambition: equip young Pakistanis to lead meaningful change."
          action={<Link href="/programs" className="btn btn-outline">All programs <ArrowUpRight className="h-4 w-4" /></Link>}
        />
        <div className="grid gap-4 md:grid-cols-4 md:grid-rows-[minmax(270px,auto)_minmax(270px,auto)]">
          {PROGRAMS.map((p, i) => (
            <Link
              key={p.slug}
              href={`/programs/${p.slug}`}
              className={cn(
                "group relative flex min-h-[270px] flex-col justify-end overflow-hidden rounded-[2rem] p-6 text-white sm:p-7",
                i === 0 ? "md:col-span-2 md:row-span-2" : i === 1 ? "md:col-span-2" : "md:col-span-1",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/55 to-forest-950/10" />
              <span className="absolute left-6 top-6 font-display text-sm font-bold text-white/70">0{i + 1}</span>
              <span className={cn("badge absolute right-6 top-6", p.accent)}>{p.short}</span>
              <div className="relative">
                <h3 className={cn("font-bold leading-tight", i === 0 ? "text-3xl sm:text-4xl" : "text-2xl")}>{p.title}</h3>
                <p className={cn("mt-2 max-w-md text-sm leading-relaxed text-white/75", i > 1 && "md:line-clamp-3")}>{p.summary}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-volt">
                  Explore <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function EventsSection() {
  const { data, loading } = useAsync(async () => {
    const { data, error } = await supabase
      .from("events")
      .select(EVENT_CARD_FIELDS)
      .eq("status", "published")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(7);
    if (error) throw error;
    return (data ?? []) as unknown as YcpEvent[];
  }, []);
  const featured = data?.find((e) => e.is_featured) ?? data?.[0];
  const rest = (data ?? []).filter((e) => e.id !== featured?.id).slice(0, 3);

  return (
    <section className="py-20 sm:py-28">
      <div className="container-x">
        <SectionHeading
          eyebrow="Show up. Connect. Grow."
          title="Where YCP has shown up."
          description="From Islamabad to Bangkok to Manchester — the gatherings, forums and delegations that define our work."
          action={<Link href="/events" className="btn btn-outline">All events <ArrowUpRight className="h-4 w-4" /></Link>}
        />
        {loading ? (
          <SkeletonGrid count={3} />
        ) : !featured ? (
          <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="No events published yet" text="Check back soon for upcoming gatherings and reports." />
        ) : (
          <>
            <Link href={eventHref(featured)} className="group relative mb-6 grid overflow-hidden rounded-[2rem] bg-forest-900 text-white lg:grid-cols-2">
              <div className="relative aspect-[16/10] overflow-hidden lg:aspect-auto lg:min-h-[420px]">
                {featured.cover_image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={featured.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
                )}
              </div>
              <div className="flex flex-col justify-center p-7 sm:p-10">
                <span className="badge w-fit bg-volt text-ink"><Sparkles className="h-3 w-3" /> Featured · {scopeLabel(featured.scope)}</span>
                <h3 className="mt-5 text-3xl font-bold leading-tight sm:text-4xl">{featured.title}</h3>
                {featured.summary && <p className="mt-4 line-clamp-4 leading-relaxed text-white/70">{featured.summary}</p>}
                <div className="mt-6 flex flex-wrap gap-4 text-sm text-white/60">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{eventDateText(featured)}</span>
                  {featured.city && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{featured.city}</span>}
                </div>
                <span className="btn btn-volt mt-8 w-fit">View event <ArrowUpRight className="h-4 w-4" /></span>
              </div>
            </Link>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((e) => <EventCard key={e.id} event={e} />)}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function GetInvolved() {
  const ways = [
    { icon: UserPlus, title: "Become a member", text: "Join a nationwide network of young leaders aged 15–35. Membership is free.", href: "/join", cta: "Apply now", tone: "bg-volt text-ink" },
    { icon: HandHeart, title: "Volunteer", text: "Help run events, campaigns and community projects across Pakistan.", href: "/register/form?slug=volunteer", cta: "Sign up", tone: "bg-white/10 text-white" },
    { icon: Globe2, title: "Partner with us", text: "Universities, NGOs and institutions — let’s create opportunities together.", href: "/contact", cta: "Get in touch", tone: "bg-white/10 text-white" },
  ];
  return (
    <section className="relative overflow-hidden bg-forest-950 py-20 text-white sm:py-28">
      <div className="pointer-events-none absolute -left-32 bottom-0 h-96 w-96 rounded-full bg-forest-600/30 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-volt/10 blur-3xl" />
      <div className="container-x relative">
        <div className="max-w-2xl">
          <p className="eyebrow flex items-center gap-2 text-volt"><span className="h-1.5 w-1.5 rounded-full bg-volt" />Get involved</p>
          <h2 className="mt-3 display-lg">Big ideas need <span className="text-volt">people like you.</span></h2>
          <p className="mt-4 text-lg text-white/65">Bring your passion. Find your community. Make a difference — locally and on the world stage.</p>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {ways.map((w) => (
            <Link key={w.title} href={w.href} className="group flex flex-col rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-6 transition hover:-translate-y-1 hover:border-volt/40 hover:bg-white/[0.07]">
              <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", w.tone)}><w.icon className="h-5 w-5" /></span>
              <h3 className="mt-6 text-xl font-bold">{w.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-white/60">{w.text}</p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-volt">{w.cta} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
            </Link>
          ))}
          <div className="flex flex-col rounded-[1.75rem] bg-volt p-6 text-ink">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-volt"><Sparkles className="h-5 w-5" /></span>
            <h3 className="mt-6 text-xl font-bold">Stay informed</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/70">Get new opportunities and event calls before anyone else.</p>
            <div className="mt-5"><NewsletterForm source="home" /></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PresidentBand() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-x">
        <div className="grid items-center gap-10 rounded-[2.5rem] bg-white p-6 ring-1 ring-ink/[0.06] sm:p-10 lg:grid-cols-[320px_1fr] lg:gap-14 lg:p-14">
          <div className="relative mx-auto w-full max-w-[280px]">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-[2rem] bg-volt" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={PRESIDENT.photo} alt={`${PRESIDENT.name}, ${PRESIDENT.title}`} className="relative aspect-[4/5] w-full rounded-[2rem] bg-forest-100 object-cover" loading="lazy" />
          </div>
          <div>
            <Quote className="h-10 w-10 text-forest-300" />
            <blockquote className="mt-4 font-display text-[clamp(1.5rem,3vw,2.4rem)] font-semibold leading-[1.15] tracking-tight">
              “{PRESIDENT.pullQuote}”
            </blockquote>
            <p className="mt-6 font-semibold">{PRESIDENT.name}</p>
            <p className="text-sm text-ink/55">{PRESIDENT.title}, Youth Council Pakistan</p>
            <Link href="/leadership" className="btn btn-outline mt-6">Read the president’s message <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function LatestPosts() {
  const { data, loading } = useAsync(async () => {
    const { data, error } = await supabase
      .from("blog_posts")
      .select("id,title,slug,excerpt,cover_image,published_at,reading_minutes,author_name,category:blog_categories(name,slug)")
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(3);
    if (error) throw error;
    return (data ?? []) as unknown as PostCard[];
  }, []);
  return (
    <section className="bg-paper-2/60 py-20 sm:py-28">
      <div className="container-x">
        <SectionHeading
          eyebrow="Voices. Ideas. Perspectives."
          title="From the YCP journal."
          action={<Link href="/blog" className="btn btn-outline">Visit the blog <ArrowUpRight className="h-4 w-4" /></Link>}
        />
        {loading ? (
          <SkeletonGrid count={3} />
        ) : !data?.length ? (
          <EmptyState title="No articles yet" text="Our first stories are on the way." />
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {data.map((p) => (
              <article key={p.id} className="group card relative flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-xl hover:shadow-ink/5">
                <div className="aspect-[16/10] overflow-hidden bg-paper-2">
                  {p.cover_image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.cover_image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  )}
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-center gap-3 text-xs font-medium text-ink/50">
                    {p.category && <span className="badge bg-forest-50 text-forest-700">{p.category.name}</span>}
                    <span>{formatDate(p.published_at)}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold leading-snug">
                    <Link href={`/blog/post?slug=${encodeURIComponent(p.slug)}`} className="after:absolute after:inset-0">{p.title}</Link>
                  </h3>
                  {p.excerpt && <p className="mt-2 line-clamp-2 text-sm text-ink/60">{p.excerpt}</p>}
                  <div className="mt-auto flex items-center justify-between pt-5 text-xs text-ink/50">
                    <span>{p.author_name ?? "Youth Council Pakistan"}</span>
                    {p.reading_minutes && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{p.reading_minutes} min read</span>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
