"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, HelpCircle, Mail, Minus, Plus, Search } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Faq } from "@/lib/types";
import { PageHero } from "@/components/site/chrome";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

export function FaqView() {
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const faqs = useAsync(async () => {
    const { data, error } = await supabase.from("faqs").select("*").eq("is_published", true).order("sort_order", { ascending: true });
    if (error) throw error;
    return (data ?? []) as Faq[];
  }, []);
  const q = query.trim().toLowerCase();
  const list = (faqs.data ?? []).filter((f) => !q || `${f.question} ${f.answer}`.toLowerCase().includes(q));
  const openId = open ?? (q ? null : list[0]?.id ?? null);

  return (
    <>
      <PageHero
        eyebrow="Frequently asked questions"
        crumbs={[{ label: "FAQs" }]}
        title={<>A little clarity <span className="text-forest-600">goes a long way.</span></>}
        description="Answers to common questions about YCP, membership and taking part."
      />
      <section className="pb-20 sm:pb-28">
        <div className="container-x grid gap-10 lg:grid-cols-[320px_1fr] lg:gap-16">
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <label className="relative block">
              <span className="sr-only">Search FAQs</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
              <input className="input rounded-full pl-10" placeholder="Search questions…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="rounded-[1.75rem] bg-forest-900 p-6 text-white">
              <HelpCircle className="h-7 w-7 text-volt" />
              <h2 className="mt-4 text-xl font-bold">Still have a question?</h2>
              <p className="mt-1 text-sm text-white/65">Our team usually replies within a few working days.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href="/contact" className="btn btn-volt btn-sm">Contact us <ArrowUpRight className="h-3.5 w-3.5" /></Link>
                <a href="mailto:info@youthcouncil.pk" className="btn btn-outline-light btn-sm"><Mail className="h-3.5 w-3.5" /> Email</a>
              </div>
            </div>
          </aside>

          <div>
            {faqs.error ? (
              <ErrorState message={faqs.error} onRetry={faqs.reload} />
            ) : faqs.loading ? (
              <LoadingBlock />
            ) : !list.length ? (
              <EmptyState icon={<Search className="h-5 w-5" />} title={q ? "No matching questions" : "No FAQs yet"} text={q ? "Try another word, or ask us directly." : "Check back soon."} />
            ) : (
              <div className="divide-y divide-ink/10 rounded-[2rem] bg-white px-5 ring-1 ring-ink/[0.06] sm:px-8">
                {list.map((f, i) => {
                  const isOpen = openId === f.id;
                  return (
                    <div key={f.id}>
                      <h3>
                        <button
                          className="flex w-full items-start gap-4 py-6 text-left"
                          aria-expanded={isOpen}
                          aria-controls={`faq-${f.id}`}
                          onClick={() => setOpen(isOpen ? "" : f.id)}
                        >
                          <span className="mt-0.5 font-display text-sm font-bold text-forest-400">{String(i + 1).padStart(2, "0")}</span>
                          <span className="flex-1 text-lg font-bold leading-snug">{f.question}</span>
                          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition", isOpen ? "bg-forest-700 text-volt" : "bg-paper text-ink")}>
                            {isOpen ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                          </span>
                        </button>
                      </h3>
                      <div id={`faq-${f.id}`} hidden={!isOpen} className="pb-6 pl-9 pr-12">
                        <p className="whitespace-pre-line leading-relaxed text-ink/70">{f.answer}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
