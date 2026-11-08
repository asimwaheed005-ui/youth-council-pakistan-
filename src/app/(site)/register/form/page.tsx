"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CalendarDays, ClipboardList, Clock, MapPin, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync, useDocumentTitle } from "@/lib/hooks";
import { formatDateTime } from "@/lib/utils";
import type { YcpEvent, YcpForm } from "@/lib/types";
import { FormRenderer, formAvailability } from "@/components/forms/form-renderer";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

type FormRow = YcpForm & { event: Pick<YcpEvent, "title" | "slug" | "city" | "date_label" | "starts_at" | "cover_image"> | null };

const TYPE_LABEL: Record<YcpForm["form_type"], string> = {
  membership: "Membership",
  event: "Event registration",
  volunteer: "Volunteering",
  conference: "Conference",
  general: "Application",
};

export default function RegisterFormPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const slug = useSearchParams().get("slug") ?? "";
  const form = useAsync(async () => {
    if (!slug) return null;
    const { data, error } = await supabase.from("forms").select("*, event:events(title,slug,city,date_label,starts_at,cover_image)").eq("slug", slug).maybeSingle();
    if (error) throw error;
    return (data as FormRow) ?? null;
  }, [slug]);
  const f = form.data;
  useDocumentTitle(f?.title ?? (slug ? undefined : "Registration"));

  if (form.loading) return <LoadingBlock label="Loading form…" className="py-32" />;
  if (form.error) return <div className="container-x py-24"><ErrorState message={form.error} onRetry={form.reload} /></div>;
  if (!f) {
    return (
      <div className="container-x py-24">
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="This form isn't available"
          text="It may have been closed or the link is incomplete."
          action={<Link href="/register" className="btn btn-primary"><ArrowLeft className="h-4 w-4" /> All open registrations</Link>}
        />
      </div>
    );
  }

  const avail = formAvailability(f);
  const eventDate = f.event?.date_label || (f.event?.starts_at ? formatDateTime(f.event.starts_at) : null);

  return (
    <>
      <section className="relative overflow-hidden bg-forest-900 text-white">
        {f.cover_image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.cover_image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-forest-950 via-forest-950/85 to-forest-950/40" />
        <div className="container-x relative pb-16 pt-10 sm:pt-14">
          <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 text-xs font-medium text-white/50">
            <Link href="/" className="hover:underline">Home</Link><span>/</span>
            <Link href="/register" className="hover:underline">Get involved</Link><span>/</span>
            <span className="text-white/80">{f.title}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge bg-volt text-ink">{TYPE_LABEL[f.form_type]}</span>
            <span className={avail.open ? "badge bg-white/15 text-white" : "badge bg-red-500/90 text-white"}>{avail.open ? "Accepting responses" : "Closed"}</span>
          </div>
          <h1 className="mt-4 max-w-3xl display-lg">{f.title}</h1>
          {f.description && <p className="mt-5 max-w-2xl whitespace-pre-line text-lg leading-relaxed text-white/70">{f.description}</p>}
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/75">
            {f.closes_at && <span className="inline-flex items-center gap-2"><Clock className="h-4 w-4 text-volt" />Deadline: {formatDateTime(f.closes_at)}</span>}
            {f.opens_at && new Date(f.opens_at) > new Date() && <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-volt" />Opens {formatDateTime(f.opens_at)}</span>}
            {f.capacity && <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-volt" />{f.capacity} places</span>}
          </div>
        </div>
      </section>

      <section className="bg-paper py-12 sm:py-16">
        <div className="container-x grid gap-10 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <FormRenderer form={f} />
          </div>
          <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
            {f.event && (
              <Link href={`/events/view?slug=${f.event.slug}`} className="group block overflow-hidden rounded-3xl border border-ink/[0.07] bg-white transition hover:shadow-lg">
                {f.event.cover_image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.event.cover_image} alt="" className="aspect-[16/9] w-full object-cover" />
                )}
                <div className="p-5">
                  <p className="eyebrow text-forest-600">Linked event</p>
                  <p className="mt-1 font-display text-lg font-bold leading-snug group-hover:text-forest-700">{f.event.title}</p>
                  <div className="mt-3 space-y-1 text-xs text-ink/60">
                    {eventDate && <p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{eventDate}</p>}
                    {f.event.city && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{f.event.city}</p>}
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-forest-700">View event <ArrowUpRight className="h-4 w-4" /></span>
                </div>
              </Link>
            )}
            <div className="card card-pad text-sm">
              <p className="font-bold">Need help?</p>
              <p className="mt-1 text-ink/60">Questions about this form or your application? Our team is happy to help.</p>
              <Link href="/contact" className="btn btn-outline btn-sm mt-4">Contact us</Link>
            </div>
            <Link href="/register" className="inline-flex items-center gap-1 text-sm font-semibold text-ink/60 hover:text-ink"><ArrowLeft className="h-4 w-4" /> All opportunities</Link>
          </aside>
        </div>
      </section>
    </>
  );
}
