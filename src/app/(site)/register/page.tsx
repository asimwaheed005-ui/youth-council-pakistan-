"use client";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, ClipboardList, Clock, Lock, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync, useDocumentTitle } from "@/lib/hooks";
import { cn, formatDate, truncate } from "@/lib/utils";
import type { YcpEvent, YcpForm } from "@/lib/types";
import { PageHero } from "@/components/site/chrome";
import { formAvailability } from "@/components/forms/form-renderer";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

type FormRow = YcpForm & { event: Pick<YcpEvent, "title" | "slug"> | null };

const FORM_TYPE_LABEL: Record<YcpForm["form_type"], string> = {
  membership: "Membership",
  event: "Event registration",
  volunteer: "Volunteering",
  conference: "Conference",
  general: "Application",
};

const TYPE_STYLE: Record<YcpForm["form_type"], string> = {
  membership: "bg-forest-700 text-volt",
  event: "bg-sky-100 text-sky-800",
  volunteer: "bg-amber-100 text-amber-800",
  conference: "bg-violet-100 text-violet-800",
  general: "bg-ink/5 text-ink/70",
};

export default function RegisterPage() {
  useDocumentTitle("Get involved");
  const forms = useAsync(async () => {
    const { data, error } = await supabase
      .from("forms")
      .select("*, event:events(title,slug)")
      .in("status", ["open", "closed"])
      .order("created_at", { ascending: false });
    if (error) throw error;
    const rows = data as FormRow[];
    return rows
      .map((f) => ({ form: f, avail: formAvailability(f) }))
      .sort((a, b) => Number(b.avail.open) - Number(a.avail.open));
  }, []);

  const open = forms.data?.filter((f) => f.avail.open) ?? [];
  const closed = forms.data?.filter((f) => !f.avail.open) ?? [];

  return (
    <>
      <PageHero
        eyebrow="Get involved"
        title={<>Pick your way in. <span className="text-forest-600">Make it count.</span></>}
        description="Membership, volunteering, events and conferences — every open opportunity to take part in Youth Council Pakistan, in one place."
        crumbs={[{ label: "Get involved" }]}
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/join" className="btn btn-primary btn-lg">Become a member <ArrowUpRight className="h-4 w-4" /></Link>
          <Link href="/events" className="btn btn-outline btn-lg">Browse events</Link>
        </div>
      </PageHero>

      <section className="bg-white py-16 sm:py-20">
        <div className="container-x">
          {forms.loading ? (
            <LoadingBlock label="Loading opportunities…" />
          ) : forms.error ? (
            <ErrorState message={forms.error} onRetry={forms.reload} />
          ) : !forms.data?.length ? (
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title="No open registrations right now"
              text="New opportunities are posted regularly. Subscribe to our newsletter at the bottom of the page to hear first."
              action={<Link href="/contact" className="btn btn-primary">Get in touch</Link>}
            />
          ) : (
            <>
              <div className="mb-8 flex items-end justify-between gap-4">
                <h2 className="display-md">Open now</h2>
                <span className="badge bg-volt px-3 py-1 text-ink">{open.length} open</span>
              </div>
              {open.length ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {open.map(({ form }) => <FormCard key={form.id} form={form} />)}
                </div>
              ) : (
                <EmptyState icon={<Clock className="h-6 w-6" />} title="Nothing open at the moment" text="Check back soon — recently closed opportunities are listed below." />
              )}

              {closed.length > 0 && (
                <div className="mt-20">
                  <h2 className="mb-6 text-xl font-bold text-ink/60">Recently closed</h2>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {closed.map(({ form, avail }) => (
                      <Link key={form.id} href={`/register/form?slug=${form.slug}`} className="card card-pad flex items-start gap-3 opacity-75 transition hover:opacity-100">
                        <Lock className="mt-1 h-4 w-4 shrink-0 text-ink/40" />
                        <span>
                          <span className="block font-bold">{form.title}</span>
                          <span className="block text-xs text-ink/50">{avail.reason}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

function FormCard({ form }: { form: FormRow }) {
  const deadlineSoon = form.closes_at && new Date(form.closes_at).getTime() - Date.now() < 7 * 86400000;
  return (
    <Link href={`/register/form?slug=${form.slug}`} className="group flex flex-col overflow-hidden rounded-4xl border border-ink/[0.07] bg-paper transition hover:-translate-y-1 hover:shadow-xl hover:shadow-forest-900/10">
      <div className="relative aspect-[16/9] overflow-hidden bg-forest-800">
        {form.cover_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={form.cover_image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="bg-grid flex h-full w-full items-center justify-center text-white">
            <ClipboardList className="h-12 w-12 text-volt" />
          </div>
        )}
        <span className={cn("badge absolute left-4 top-4", TYPE_STYLE[form.form_type])}>{FORM_TYPE_LABEL[form.form_type]}</span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-xl font-bold leading-snug">{form.title}</h3>
        {form.description && <p className="mt-2 text-sm leading-relaxed text-ink/60">{truncate(form.description, 140)}</p>}
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-ink/60">
          {form.event && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{form.event.title}</span>}
          {form.closes_at && (
            <span className={cn("inline-flex items-center gap-1", deadlineSoon && "font-bold text-red-700")}>
              <Clock className="h-3.5 w-3.5" />Closes {formatDate(form.closes_at)}
            </span>
          )}
          {form.capacity && <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{form.capacity} places</span>}
          {form.requires_login && <span className="inline-flex items-center gap-1"><Lock className="h-3.5 w-3.5" />Account needed</span>}
        </div>
        <span className="mt-6 inline-flex items-center gap-2 self-start rounded-full bg-forest-700 px-4 py-2 text-sm font-semibold text-white transition group-hover:bg-forest-800">
          Apply now <ArrowUpRight className="h-4 w-4 transition group-hover:rotate-45" />
        </span>
      </div>
    </Link>
  );
}
