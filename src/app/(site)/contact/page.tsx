"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight, CheckCircle2, Facebook, Instagram, Linkedin, Mail, MapPin, Phone, Twitter } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useDocumentTitle, useSiteSetting } from "@/lib/hooks";
import { errorMessage } from "@/lib/utils";
import { NewsletterForm, PageHero } from "@/components/site/chrome";
import { Field } from "@/components/ui/fields";
import { ErrorState, Spinner } from "@/components/ui/feedback";

const SOCIAL_ICONS: Record<string, typeof Facebook> = { facebook: Facebook, twitter: Twitter, x: Twitter, instagram: Instagram, linkedin: Linkedin };
const TOPICS = ["General enquiry", "Partnership / collaboration", "Membership", "Events", "Media & press", "Write for the journal"];

export default function ContactPage() {
  useDocumentTitle("Contact us");
  const { data: contact } = useSiteSetting("contact");
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: TOPICS[0], message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.from("contact_messages").insert({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim() || null,
      subject: form.subject || null,
      message: form.message.trim(),
    });
    setBusy(false);
    if (error) setError(errorMessage(error));
    else setSent(true);
  }

  const socials = Object.entries(contact?.socials ?? {}).filter(([, href]) => href);

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title={<>Let&apos;s build something <span className="text-forest-600">together.</span></>}
        description="Partnerships, media, membership or a simple question — send us a message and the right person on our team will get back to you."
        crumbs={[{ label: "Contact" }]}
      />

      <section className="bg-paper pb-20">
        <div className="container-x grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          {/* Details */}
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-4xl bg-forest-900 p-7 text-white sm:p-9">
              <span className="pointer-events-none absolute -bottom-16 -right-10 font-display text-[11rem] font-bold leading-none text-white/[0.04]">✦</span>
              <p className="eyebrow text-volt">Reach us directly</p>
              <ul className="relative mt-6 space-y-5">
                {contact?.email && (
                  <li>
                    <a href={`mailto:${contact.email}`} className="group flex items-start gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-volt"><Mail className="h-5 w-5" /></span>
                      <span><span className="block text-xs uppercase tracking-wider text-white/45">Email</span><span className="block font-semibold group-hover:text-volt">{contact.email}</span></span>
                    </a>
                  </li>
                )}
                {contact?.phone && (
                  <li>
                    <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="group flex items-start gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-volt"><Phone className="h-5 w-5" /></span>
                      <span><span className="block text-xs uppercase tracking-wider text-white/45">Phone</span><span className="block font-semibold group-hover:text-volt">{contact.phone}</span></span>
                    </a>
                  </li>
                )}
                {contact?.address && (
                  <li className="flex items-start gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-volt"><MapPin className="h-5 w-5" /></span>
                    <span>
                      <span className="block text-xs uppercase tracking-wider text-white/45">Office</span>
                      <span className="block font-semibold">{contact.address}</span>
                      {contact.maps_url && <a href={contact.maps_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-volt hover:underline">Open in Maps <ArrowUpRight className="h-3.5 w-3.5" /></a>}
                    </span>
                  </li>
                )}
              </ul>
              {socials.length > 0 && (
                <div className="relative mt-8 border-t border-white/10 pt-6">
                  <p className="text-xs uppercase tracking-wider text-white/45">Follow us</p>
                  <div className="mt-3 flex gap-2">
                    {socials.map(([name, href]) => {
                      const Icon = SOCIAL_ICONS[name] ?? ArrowUpRight;
                      return (
                        <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition hover:bg-volt hover:text-ink">
                          <Icon className="h-4 w-4" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="card card-pad">
              <p className="font-bold">Newsletter</p>
              <p className="mb-4 mt-1 text-sm text-ink/60">Events, opportunities and stories, a few times a month.</p>
              <NewsletterForm source="contact" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Link href="/faq" className="card card-pad group transition hover:border-forest-300">
                <p className="font-bold group-hover:text-forest-700">FAQs</p>
                <p className="mt-1 text-xs text-ink/55">Quick answers</p>
              </Link>
              <Link href="/join" className="card card-pad group transition hover:border-forest-300">
                <p className="font-bold group-hover:text-forest-700">Join YCP</p>
                <p className="mt-1 text-xs text-ink/55">Become a member</p>
              </Link>
            </div>
          </div>

          {/* Form */}
          <div className="card card-pad sm:p-10">
            {sent ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center" role="status">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-volt"><CheckCircle2 className="h-8 w-8 text-forest-800" /></div>
                <h2 className="mt-5 display-md">Message sent.</h2>
                <p className="mt-3 max-w-sm text-ink/65">Thanks, {form.name.split(" ")[0]}! We&apos;ve received your message and will reply to <strong>{form.email}</strong> as soon as we can.</p>
                <button className="btn btn-outline mt-8" onClick={() => { setSent(false); setForm({ name: "", email: "", phone: "", subject: TOPICS[0], message: "" }); }}>Send another message</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-5">
                <div>
                  <h2 className="display-md">Send us a message</h2>
                  <p className="mt-2 text-sm text-ink/55">We usually reply within two working days.</p>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Full name" required htmlFor="c-name">
                    <input id="c-name" className="input" required maxLength={120} autoComplete="name" value={form.name} onChange={set("name")} />
                  </Field>
                  <Field label="Email" required htmlFor="c-email">
                    <input id="c-email" type="email" className="input" required maxLength={254} autoComplete="email" value={form.email} onChange={set("email")} />
                  </Field>
                  <Field label="Phone" help="Optional" htmlFor="c-phone">
                    <input id="c-phone" type="tel" className="input" maxLength={40} autoComplete="tel" value={form.phone} onChange={set("phone")} />
                  </Field>
                  <Field label="Topic" htmlFor="c-subject">
                    <select id="c-subject" className="input" value={form.subject} onChange={set("subject")}>
                      {TOPICS.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </Field>
                </div>
                <Field label="Message" required htmlFor="c-message" help={`${form.message.length}/5000`}>
                  <textarea id="c-message" className="input" rows={6} required maxLength={5000} value={form.message} onChange={set("message")} placeholder="How can we help?" />
                </Field>
                {error && <ErrorState message={error} />}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <p className="text-xs text-ink/50">By sending this message you agree to our <Link href="/privacy" className="link-underline">privacy notice</Link>.</p>
                  <button className="btn btn-primary btn-lg" disabled={busy}>
                    {busy ? <Spinner className="h-4 w-4" /> : null}
                    {busy ? "Sending…" : "Send message"} {!busy && <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
