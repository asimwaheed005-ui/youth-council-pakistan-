"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronDown, MapPin, Quote, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, initials } from "@/lib/utils";
import { PRESIDENT } from "@/lib/content";
import type { TeamMember } from "@/lib/types";
import { PageHero } from "@/components/site/chrome";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

const GROUPS: { key: TeamMember["team_group"]; title: string; note: string }[] = [
  { key: "leadership", title: "Leadership", note: "Steering YCP’s vision and strategy." },
  { key: "advisor", title: "Advisors", note: "Senior voices guiding our work at home and abroad." },
  { key: "executive", title: "Executive council", note: "The team that turns plans into programs." },
  { key: "representative", title: "University & district representatives", note: "Our network across campuses and cities." },
];

export function LeadershipView() {
  const [expanded, setExpanded] = useState(false);
  const team = useAsync(async () => {
    const { data, error } = await supabase
      .from("team_members")
      .select("*")
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    if (error) throw error;
    return (data ?? []) as TeamMember[];
  }, []);
  const members = (team.data ?? []).filter((m) => m.name !== PRESIDENT.name);
  const groups = GROUPS.map((g) => ({ ...g, members: members.filter((m) => m.team_group === g.key) })).filter((g) => g.members.length);
  const visibleMessage = expanded ? PRESIDENT.message : PRESIDENT.message.slice(0, 2);

  return (
    <>
      <PageHero
        eyebrow="Leadership & team"
        crumbs={[{ label: "About", href: "/about" }, { label: "Leadership" }]}
        title={<>The people behind <span className="text-forest-600">the purpose.</span></>}
        description="Youth Council Pakistan is led by young people, guided by experienced advisors, and powered by a network of representatives across the country."
      />

      <section className="pb-20 sm:pb-28">
        <div className="container-x">
          <article className="grid gap-10 overflow-hidden rounded-[2.5rem] bg-white ring-1 ring-ink/[0.06] lg:grid-cols-[400px_1fr]">
            <div className="relative bg-forest-900 p-6 sm:p-10">
              <div className="bg-grid pointer-events-none absolute inset-0 text-white [mask-image:linear-gradient(to_bottom,black,transparent)]" />
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={PRESIDENT.photo} alt={`${PRESIDENT.name}, ${PRESIDENT.title}`} className="mx-auto aspect-[4/5] w-full max-w-[320px] rounded-[2rem] bg-forest-800 object-cover" />
                <div className="mt-6 text-center text-white lg:text-left">
                  <p className="eyebrow text-volt">{PRESIDENT.title}</p>
                  <h2 className="mt-2 text-3xl font-bold">{PRESIDENT.name}</h2>
                  <p className="mt-1 text-sm text-white/60">Founded YCP on 4 December 2016 in Swabi, Khyber Pakhtunkhwa</p>
                </div>
              </div>
            </div>
            <div className="p-6 sm:p-10 lg:py-14 lg:pr-14">
              <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" />Message from the president</p>
              <blockquote className="mt-5 flex gap-4">
                <Quote className="h-8 w-8 shrink-0 text-volt-600" />
                <p className="font-display text-2xl font-semibold leading-snug tracking-tight sm:text-3xl">{PRESIDENT.pullQuote}</p>
              </blockquote>
              <div id="president-message" className="mt-8 space-y-5 text-[1.05rem] leading-relaxed text-ink/75">
                {visibleMessage.map((p, i) => <p key={i} className={p === "Pakistan Zindabad." ? "font-display text-xl font-bold text-forest-700" : undefined}>{p}</p>)}
              </div>
              <button
                className="btn btn-outline mt-6"
                aria-expanded={expanded}
                aria-controls="president-message"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? "Show less" : "Read the full message"}
                <ChevronDown className={cn("h-4 w-4 transition", expanded && "rotate-180")} />
              </button>
              {expanded && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={PRESIDENT.signature} alt={`Signature of ${PRESIDENT.name}`} className="mt-6 h-16 w-auto opacity-80" loading="lazy" />
              )}
            </div>
          </article>
        </div>
      </section>

      <section className="bg-paper-2/60 py-20 sm:py-28">
        <div className="container-x space-y-16">
          {team.loading ? (
            <LoadingBlock label="Loading the team…" />
          ) : team.error ? (
            <ErrorState message={team.error} onRetry={team.reload} />
          ) : !groups.length ? (
            <EmptyState icon={<Users className="h-5 w-5" />} title="Team profiles coming soon" text="We are verifying current office holders. Contact YCP for organisational enquiries." action={<Link href="/contact" className="btn btn-primary">Contact us</Link>} />
          ) : (
            groups.map((g) => (
              <div key={g.key}>
                <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="display-md">{g.title}</h2>
                    <p className="mt-2 text-ink/60">{g.note}</p>
                  </div>
                  <span className="text-sm font-semibold text-ink/40">{g.members.length} {g.members.length === 1 ? "person" : "people"}</span>
                </div>
                <div className="grid gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {g.members.map((m) => <MemberCard key={m.id} member={m} />)}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className="container-x flex flex-col items-start justify-between gap-6 rounded-[2rem] bg-volt p-8 sm:flex-row sm:items-center sm:p-12">
          <div>
            <h2 className="display-md">Want to represent YCP in your city or campus?</h2>
            <p className="mt-2 text-ink/70">Start as a member — leadership roles open up for active members every year.</p>
          </div>
          <Link href="/join" className="btn btn-dark btn-lg shrink-0">Join YCP <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </>
  );
}

function MemberCard({ member }: { member: TeamMember }) {
  return (
    <article className="group card overflow-hidden">
      <div className="relative aspect-[4/5] overflow-hidden bg-forest-100">
        {member.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={member.photo} alt={member.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-forest-700 to-forest-950">
            <span className="font-display text-6xl font-bold text-volt">{initials(member.name)}</span>
          </div>
        )}
      </div>
      <div className="p-5">
        <h3 className="text-lg font-bold leading-tight">{member.name}</h3>
        <p className="mt-1 text-sm font-semibold text-forest-700">{member.position}</p>
        {member.region && <p className="mt-2 inline-flex items-center gap-1 text-xs text-ink/50"><MapPin className="h-3.5 w-3.5" />{member.region}</p>}
        {member.bio && <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-ink/60">{member.bio}</p>}
      </div>
    </article>
  );
}
