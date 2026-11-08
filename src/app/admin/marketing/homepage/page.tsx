"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, ExternalLink, Globe, Home, Mail, Plus, Save, Search, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { clearSettingsCache } from "@/lib/hooks";
import { cn, errorMessage } from "@/lib/utils";
import type { ContactSettings, HomepageSettings, SeoSettings } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { ErrorState, LoadingBlock, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field, ImageField } from "@/components/ui/fields";

const DEFAULT_HOME: HomepageSettings = {
  eyebrow: "", headline: "", subheadline: "", primary_cta_label: "Become a member", primary_cta_href: "/join",
  secondary_cta_label: "Explore our work", secondary_cta_href: "/programs", hero_image: "/images/leadership.jpg", stats: [],
};
const DEFAULT_CONTACT: ContactSettings = { email: "", phone: "", address: "", maps_url: "", socials: {} };
const DEFAULT_SEO: SeoSettings = { site_title: "Youth Council Pakistan", description: "" };
const SOCIALS = ["facebook", "twitter", "instagram", "linkedin", "youtube", "tiktok"] as const;

type Tab = "homepage" | "contact" | "seo";

export default function HomepageSettingsPage() {
  return (
    <RequireAccess area="homepage">
      <HomepageEditor />
    </RequireAccess>
  );
}

function HomepageEditor() {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [tab, setTab] = useState<Tab>("homepage");
  const [home, setHome] = useState<HomepageSettings>(DEFAULT_HOME);
  const [contact, setContact] = useState<ContactSettings>(DEFAULT_CONTACT);
  const [seo, setSeo] = useState<SeoSettings>(DEFAULT_SEO);
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const snapshot = JSON.stringify({ home, contact, seo });
  const dirty = !loading && snapshot !== saved;

  async function load() {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase.from("site_settings").select("key,value").in("key", ["homepage", "contact", "seo"]);
    if (error) {
      setError(errorMessage(error));
      setLoading(false);
      return;
    }
    const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    const h = { ...DEFAULT_HOME, ...(map.homepage ?? {}) } as HomepageSettings;
    const c = { ...DEFAULT_CONTACT, ...(map.contact ?? {}), socials: { ...(map.contact?.socials ?? {}) } } as ContactSettings;
    const s = { ...DEFAULT_SEO, ...(map.seo ?? {}) } as SeoSettings;
    setHome(h);
    setContact(c);
    setSeo(s);
    setSaved(JSON.stringify({ home: h, contact: c, seo: s }));
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  async function save() {
    if (!home.headline.trim()) {
      setTab("homepage");
      return toast("The homepage headline can't be empty.", "error");
    }
    if (contact.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email)) {
      setTab("contact");
      return toast("Please enter a valid contact email.", "error");
    }
    setSaving(true);
    const cleanSocials = Object.fromEntries(Object.entries(contact.socials).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    const rows = [
      { key: "homepage", value: { ...home, stats: home.stats.filter((s) => s.value.trim() || s.label.trim()) }, updated_by: user?.id ?? null },
      { key: "contact", value: { ...contact, socials: cleanSocials }, updated_by: user?.id ?? null },
      { key: "seo", value: seo, updated_by: user?.id ?? null },
    ];
    const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
    setSaving(false);
    if (error) return toast(errorMessage(error), "error");
    clearSettingsCache();
    setSaved(snapshot);
    toast("Website settings saved — changes are live.");
  }

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void saveRef.current(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const setStat = (i: number, patch: Partial<{ value: string; label: string }>) => setHome((h) => ({ ...h, stats: h.stats.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const moveStat = (i: number, to: number) => setHome((h) => {
    if (to < 0 || to >= h.stats.length) return h;
    const stats = [...h.stats];
    [stats[i], stats[to]] = [stats[to], stats[i]];
    return { ...h, stats };
  });

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <>
      <AdminPageHeader
        title="Homepage & site details"
        description="Control the homepage hero, key numbers, contact details, social links and search-engine text."
        actions={
          <>
            <a href="/" target="_blank" rel="noreferrer" className="btn btn-outline"><ExternalLink className="h-4 w-4" /> View site</a>
            <button className="btn btn-primary" onClick={save} disabled={saving || !dirty}>
              {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} {dirty ? "Save changes" : "Saved"}
            </button>
          </>
        }
      />

      <div className="mb-5 flex gap-2 overflow-x-auto no-scrollbar">
        {([["homepage", "Homepage hero", Home], ["contact", "Contact & social", Mail], ["seo", "Search & sharing", Search]] as const).map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("chip shrink-0", tab === k && "chip-active")}><Icon className="h-4 w-4" /> {label}</button>
        ))}
      </div>

      {tab === "homepage" && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-6">
            <div className="card card-pad space-y-4">
              <h2 className="font-bold">Hero text</h2>
              <Field label="Eyebrow" htmlFor="h-eyebrow" help="Small label above the headline.">
                <input id="h-eyebrow" className="input" value={home.eyebrow} onChange={(e) => setHome({ ...home, eyebrow: e.target.value })} />
              </Field>
              <Field label="Headline" htmlFor="h-head" required help={`${home.headline.length}/90 characters — short and bold works best.`}>
                <input id="h-head" className="input text-lg font-semibold" maxLength={90} value={home.headline} onChange={(e) => setHome({ ...home, headline: e.target.value })} />
              </Field>
              <Field label="Supporting text" htmlFor="h-sub">
                <textarea id="h-sub" className="input" rows={3} maxLength={300} value={home.subheadline} onChange={(e) => setHome({ ...home, subheadline: e.target.value })} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Primary button" htmlFor="h-p1"><input id="h-p1" className="input" value={home.primary_cta_label} onChange={(e) => setHome({ ...home, primary_cta_label: e.target.value })} /></Field>
                <Field label="Primary link" htmlFor="h-p2"><input id="h-p2" className="input font-mono text-sm" value={home.primary_cta_href} onChange={(e) => setHome({ ...home, primary_cta_href: e.target.value })} placeholder="/join" /></Field>
                <Field label="Secondary button" htmlFor="h-s1"><input id="h-s1" className="input" value={home.secondary_cta_label} onChange={(e) => setHome({ ...home, secondary_cta_label: e.target.value })} /></Field>
                <Field label="Secondary link" htmlFor="h-s2"><input id="h-s2" className="input font-mono text-sm" value={home.secondary_cta_href} onChange={(e) => setHome({ ...home, secondary_cta_href: e.target.value })} placeholder="/programs" /></Field>
              </div>
            </div>
            <div className="card card-pad">
              <ImageField label="Hero photograph" folder="marketing" value={home.hero_image} onChange={(v) => setHome({ ...home, hero_image: v ?? "" })} aspect="aspect-[4/3]" help="Landscape, at least 1600px wide. People and energy work best." />
            </div>
            <div className="card card-pad">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="font-bold">Key numbers</h2>
                  <p className="text-xs text-ink/50">Shown in the stats strip. Four work best.</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => setHome({ ...home, stats: [...home.stats, { value: "", label: "" }] })} disabled={home.stats.length >= 6}><Plus className="h-3.5 w-3.5" /> Add</button>
              </div>
              <ul className="space-y-2">
                {home.stats.map((s, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <input className="input w-28 font-display font-bold" placeholder="24+" value={s.value} onChange={(e) => setStat(i, { value: e.target.value })} aria-label={`Stat ${i + 1} value`} />
                    <input className="input" placeholder="Label" value={s.label} onChange={(e) => setStat(i, { label: e.target.value })} aria-label={`Stat ${i + 1} label`} />
                    <button className="btn-icon h-8 w-8 shrink-0" aria-label="Move up" disabled={i === 0} onClick={() => moveStat(i, i - 1)}><ArrowUp className="h-4 w-4" /></button>
                    <button className="btn-icon h-8 w-8 shrink-0" aria-label="Move down" disabled={i === home.stats.length - 1} onClick={() => moveStat(i, i + 1)}><ArrowDown className="h-4 w-4" /></button>
                    <button className="btn-icon h-8 w-8 shrink-0 hover:bg-red-50 hover:text-red-600" aria-label="Remove" onClick={() => setHome({ ...home, stats: home.stats.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
                {!home.stats.length && <li className="rounded-2xl border border-dashed border-ink/15 p-4 text-center text-sm text-ink/45">No numbers yet.</li>}
              </ul>
            </div>
          </div>

          <div className="xl:sticky xl:top-20 xl:self-start">
            <p className="eyebrow mb-2 text-ink/45">Live preview</p>
            <div className="overflow-hidden rounded-3xl bg-paper ring-1 ring-ink/10">
              <div className="grid gap-5 p-6 sm:grid-cols-[1.1fr_1fr] sm:p-8">
                <div>
                  {home.eyebrow && <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" />{home.eyebrow}</p>}
                  <h3 className="mt-3 font-display text-3xl font-bold leading-[0.98] tracking-tight">{home.headline || "Your headline"}</h3>
                  <p className="mt-3 text-sm text-ink/65">{home.subheadline}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {home.primary_cta_label && <span className="btn btn-primary btn-sm">{home.primary_cta_label} <ArrowUpRight className="h-3.5 w-3.5" /></span>}
                    {home.secondary_cta_label && <span className="btn btn-outline btn-sm">{home.secondary_cta_label}</span>}
                  </div>
                </div>
                <div className="aspect-[4/5] overflow-hidden rounded-3xl bg-forest-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {home.hero_image && <img src={home.hero_image} alt="" className="h-full w-full object-cover" />}
                </div>
              </div>
              {home.stats.length > 0 && (
                <div className="grid grid-cols-2 gap-px bg-forest-800 sm:grid-cols-4">
                  {home.stats.slice(0, 4).map((s, i) => (
                    <div key={i} className="bg-forest-900 p-4 text-white">
                      <p className="font-display text-2xl font-bold text-volt">{s.value || "—"}</p>
                      <p className="text-xs text-white/60">{s.label}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "contact" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card card-pad space-y-4">
            <h2 className="font-bold">Contact details</h2>
            <p className="-mt-2 text-xs text-ink/50">Shown in the footer and on the contact page.</p>
            <Field label="Public email" htmlFor="c-email"><input id="c-email" type="email" className="input" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} /></Field>
            <Field label="Phone" htmlFor="c-phone" help="Optional"><input id="c-phone" type="tel" className="input" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></Field>
            <Field label="Address" htmlFor="c-addr"><input id="c-addr" className="input" value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} /></Field>
            <Field label="Google Maps link" htmlFor="c-maps"><input id="c-maps" type="url" className="input" value={contact.maps_url} onChange={(e) => setContact({ ...contact, maps_url: e.target.value })} placeholder="https://maps.google.com/…" /></Field>
          </div>
          <div className="card card-pad space-y-4">
            <h2 className="font-bold">Social channels</h2>
            <p className="-mt-2 text-xs text-ink/50">Leave a field empty to hide that icon.</p>
            {SOCIALS.map((s) => (
              <Field key={s} label={s === "twitter" ? "X / Twitter" : s === "tiktok" ? "TikTok" : s === "youtube" ? "YouTube" : s === "linkedin" ? "LinkedIn" : s[0].toUpperCase() + s.slice(1)} htmlFor={`s-${s}`}>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
                  <input id={`s-${s}`} type="url" className="input pl-10" placeholder="https://" value={contact.socials[s] ?? ""} onChange={(e) => setContact({ ...contact, socials: { ...contact.socials, [s]: e.target.value } })} />
                </div>
              </Field>
            ))}
          </div>
        </div>
      )}

      {tab === "seo" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card card-pad space-y-4">
            <h2 className="font-bold">Search engines & social sharing</h2>
            <Field label="Site title" htmlFor="seo-title" help={`${seo.site_title.length}/60`}>
              <input id="seo-title" className="input" maxLength={60} value={seo.site_title} onChange={(e) => setSeo({ ...seo, site_title: e.target.value })} />
            </Field>
            <Field label="Meta description" htmlFor="seo-desc" help={`${seo.description.length}/160 — the snippet shown under your link in Google.`}>
              <textarea id="seo-desc" className="input" rows={4} maxLength={160} value={seo.description} onChange={(e) => setSeo({ ...seo, description: e.target.value })} />
            </Field>
          </div>
          <div>
            <p className="eyebrow mb-2 text-ink/45">Google preview</p>
            <div className="card card-pad">
              <p className="text-xs text-ink/50">youthcouncil.pk</p>
              <p className="mt-1 text-lg font-medium text-[#1a0dab]">{seo.site_title || "Youth Council Pakistan"}</p>
              <p className="mt-1 text-sm text-ink/70">{seo.description || "Add a description to control this snippet."}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
