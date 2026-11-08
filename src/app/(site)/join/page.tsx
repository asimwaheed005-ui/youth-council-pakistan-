"use client";
import Link from "next/link";
import { ArrowUpRight, CalendarHeart, Globe2, GraduationCap, Handshake, Megaphone, Sparkles, UsersRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync, useDocumentTitle } from "@/lib/hooks";
import type { YcpForm } from "@/lib/types";
import { FormRenderer } from "@/components/forms/form-renderer";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

const BENEFITS = [
  { icon: GraduationCap, title: "Leadership training", text: "Workshops, webinars and mentoring that build real-world skills." },
  { icon: Globe2, title: "Global platforms", text: "Represent Pakistan at international forums, conferences and dialogues." },
  { icon: Megaphone, title: "A voice in policy", text: "Shape advocacy on climate, education, governance and youth rights." },
  { icon: Handshake, title: "A national network", text: "Connect with young changemakers across every province." },
];

const STEPS = [
  { title: "Apply online", text: "Complete the membership form below — it takes about 8 minutes." },
  { title: "We review", text: "Our membership team reviews every application personally." },
  { title: "Welcome aboard", text: "You'll hear from us by email with your next steps and onboarding." },
];

export default function JoinPage() {
  useDocumentTitle("Become a member");
  const form = useAsync(async () => {
    const { data, error } = await supabase.from("forms").select("*").eq("slug", "membership").maybeSingle();
    if (error) throw error;
    return (data as YcpForm) ?? null;
  }, []);

  return (
    <>
      <section className="relative overflow-hidden bg-forest-900 text-white">
        <div className="bg-grid pointer-events-none absolute inset-0 text-white [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_60%)]" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-volt/20 blur-3xl" />
        <div className="container-x relative grid gap-10 pb-20 pt-14 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:pt-20">
          <div>
            <p className="eyebrow flex items-center gap-2 text-volt"><span className="h-1.5 w-1.5 rounded-full bg-volt" /> Membership · Ages 15–35</p>
            <h1 className="mt-4 display-xl">
              Your seat at <br className="hidden sm:block" />the table <span className="text-volt">is waiting.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              Join a youth-led movement shaping Pakistan&apos;s future — through leadership, research, advocacy and dialogue at home and abroad.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#apply" className="btn btn-volt btn-lg">Start your application <ArrowUpRight className="h-4 w-4" /></a>
              <Link href="/faq" className="btn btn-outline-light btn-lg">Read the FAQs</Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { v: "2016", l: "Founded in Swabi" },
              { v: "15–35", l: "Age range" },
              { v: "Free", l: "General membership" },
              { v: "6+", l: "Countries engaged" },
            ].map((s) => (
              <div key={s.l} className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur">
                <p className="font-display text-3xl font-bold text-volt">{s.v}</p>
                <p className="mt-1 text-sm text-white/60">{s.l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-paper py-16 sm:py-24" id="apply">
        <div className="container-x grid gap-12 lg:grid-cols-[minmax(0,380px)_1fr]">
          <aside className="space-y-10 lg:sticky lg:top-28 lg:self-start">
            <div>
              <p className="eyebrow text-forest-600">Why join</p>
              <h2 className="mt-2 display-md">More than a membership card.</h2>
              <ul className="mt-6 space-y-5">
                {BENEFITS.map((b) => (
                  <li key={b.title} className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-forest-700 text-volt"><b.icon className="h-5 w-5" /></span>
                    <span>
                      <span className="block font-bold">{b.title}</span>
                      <span className="block text-sm text-ink/60">{b.text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card card-pad">
              <p className="flex items-center gap-2 font-bold"><UsersRound className="h-5 w-5 text-forest-600" /> Who can join?</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">
                Any young person aged <strong>15–35</strong> who wants to create social impact — students, professionals and entrepreneurs, from any province or background. General membership is free.
              </p>
            </div>

            <div>
              <p className="flex items-center gap-2 font-bold"><Sparkles className="h-5 w-5 text-forest-600" /> What happens next</p>
              <ol className="mt-4 space-y-4 border-l-2 border-forest-200 pl-5">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="relative">
                    <span className="absolute -left-[31px] flex h-5 w-5 items-center justify-center rounded-full bg-volt text-[0.65rem] font-bold text-ink">{i + 1}</span>
                    <span className="block text-sm font-bold">{s.title}</span>
                    <span className="block text-sm text-ink/60">{s.text}</span>
                  </li>
                ))}
              </ol>
            </div>

            <Link href="/register" className="group flex items-center gap-4 rounded-3xl bg-volt p-5 transition hover:bg-volt-600">
              <CalendarHeart className="h-8 w-8 shrink-0" />
              <span className="flex-1">
                <span className="block font-bold">Prefer to volunteer or attend an event?</span>
                <span className="block text-sm text-ink/70">See all open registrations</span>
              </span>
              <ArrowUpRight className="h-5 w-5 transition group-hover:rotate-45" />
            </Link>
          </aside>

          <div className="min-w-0">
            {form.loading ? (
              <div className="card"><LoadingBlock label="Loading the application form…" /></div>
            ) : form.error ? (
              <ErrorState message={form.error} onRetry={form.reload} />
            ) : !form.data ? (
              <EmptyState
                icon={<UsersRound className="h-6 w-6" />}
                title="Membership applications are currently closed"
                text="We open new intakes regularly. Subscribe to our newsletter or get in touch and we'll let you know when applications reopen."
                action={<Link href="/contact" className="btn btn-primary">Contact the team</Link>}
                className="bg-white"
              />
            ) : (
              <>
                <div className="mb-6">
                  <p className="eyebrow text-forest-600">Membership application</p>
                  <h2 className="mt-2 display-md">{form.data.title}</h2>
                  {form.data.description && <p className="mt-3 max-w-2xl text-ink/65">{form.data.description}</p>}
                </div>
                <FormRenderer form={form.data} />
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
