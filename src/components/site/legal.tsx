import Link from "next/link";
import type { ReactNode } from "react";
import { PageHero } from "./chrome";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

export function LegalPage({ eyebrow, title, intro, updated, sections }: { eyebrow: string; title: string; intro: string; updated: string; sections: LegalSection[] }) {
  return (
    <>
      <PageHero eyebrow={eyebrow} crumbs={[{ label: eyebrow }]} title={title} description={intro} />
      <section className="pb-20 sm:pb-28">
        <div className="container-x grid gap-10 lg:grid-cols-[260px_1fr] lg:gap-16">
          <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
            <p className="eyebrow text-ink/45">On this page</p>
            <ol className="mt-4 space-y-2 border-l border-ink/10 text-sm">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="-ml-px block border-l-2 border-transparent py-0.5 pl-4 text-ink/60 transition hover:border-forest-500 hover:text-ink">
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-xs text-ink/45">Last updated {updated}</p>
          </nav>
          <article className="max-w-3xl space-y-12">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-28">
                <h2 className="text-2xl font-bold"><span className="mr-2 text-forest-400">{i + 1}.</span>{s.title}</h2>
                <div className="mt-4 space-y-4 leading-relaxed text-ink/75 [&_a]:font-medium [&_a]:text-forest-700 [&_a]:underline [&_a]:decoration-forest-300 [&_a]:underline-offset-4[&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">{s.body}</div>
              </section>
            ))}
            <div className="rounded-[1.75rem] bg-forest-50 p-6 text-sm text-forest-900">
              Questions about this policy? Email <a className="font-semibold underline" href="mailto:info@youthcouncil.pk">info@youthcouncil.pk</a> or use our <Link className="font-semibold underline" href="/contact">contact form</Link>.
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
