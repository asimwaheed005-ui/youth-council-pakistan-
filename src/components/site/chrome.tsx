"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, Facebook, Instagram, Linkedin, LayoutDashboard, LogOut, Mail, MapPin, Menu, Twitter, UserRound, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync, useSiteSetting } from "@/lib/hooks";
import { cn, errorMessage, initials } from "@/lib/utils";
import type { Announcement } from "@/lib/types";
import { Spinner } from "@/components/ui/feedback";

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="Youth Council Pakistan — home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo.png" alt="" width={44} height={44} className={cn("h-11 w-11 rounded-full transition group-hover:rotate-[-8deg]", light && "ring-2 ring-white/20")} />
      {!compact && (
        <span className={cn("font-display text-[1.05rem] font-bold leading-[0.95] tracking-tight", light ? "text-white" : "text-ink")}>
          Youth Council
          <span className={cn("block text-[0.68rem] font-semibold uppercase tracking-[0.28em]", light ? "text-volt" : "text-forest-600")}>Pakistan</span>
        </span>
      )}
    </Link>
  );
}

const NAV: { label: string; href: string; children?: { label: string; href: string; note: string }[] }[] = [
  {
    label: "About",
    href: "/about",
    children: [
      { label: "Our story", href: "/about", note: "Who we are and why we exist" },
      { label: "Leadership & team", href: "/leadership", note: "The people behind YCP" },
      { label: "Programs", href: "/programs", note: "Four pillars of our work" },
    ],
  },
  {
    label: "Events",
    href: "/events",
    children: [
      { label: "All events", href: "/events", note: "Everything we've done" },
      { label: "Pakistan", href: "/events?scope=domestic", note: "Local & national gatherings" },
      { label: "International", href: "/events?scope=international", note: "Forums beyond borders" },
      { label: "Gallery", href: "/gallery", note: "Moments in photographs" },
    ],
  },
  { label: "Blog", href: "/blog" },
  { label: "Get involved", href: "/register" },
  { label: "Contact", href: "/contact" },
];

function AnnouncementBar() {
  const { data } = useAsync(async () => {
    const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(1);
    if (error) throw error;
    return (data?.[0] as Announcement) ?? null;
  }, []);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (data) {
      try { setHidden(sessionStorage.getItem("ycp-ann") === data.id); } catch {}
    }
  }, [data]);
  if (!data || hidden) return null;
  const tone = data.tone === "urgent" ? "bg-red-600 text-white" : data.tone === "info" ? "bg-ink text-white" : "bg-volt text-ink";
  return (
    <div className={cn("relative text-sm", tone)}>
      <div className="container-x flex items-center justify-center gap-3 py-2 pr-10 text-center font-medium">
        <span>{data.message}</span>
        {data.link_url && (
          <Link href={data.link_url} className="inline-flex shrink-0 items-center gap-1 font-bold underline underline-offset-4">
            {data.link_label || "Learn more"} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <button
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 opacity-70 hover:opacity-100"
        aria-label="Dismiss announcement"
        onClick={() => {
          setHidden(true);
          try { sessionStorage.setItem("ycp-ann", data.id); } catch {}
        }}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function AccountButton({ onNavigate }: { onNavigate?: () => void }) {
  const { user, profile, isStaff, loading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  if (loading) return <span className="h-10 w-10" />;
  if (!user) {
    return (
      <Link href="/login" onClick={onNavigate} className="btn btn-ghost">
        <UserRound className="h-4 w-4" /> Sign in
      </Link>
    );
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-full border border-ink/10 bg-white py-1 pl-1 pr-3 text-sm font-semibold transition hover:border-ink/30" aria-expanded={open}>
        <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-forest-700 text-xs font-bold text-volt">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : initials(profile?.full_name ?? user.email)}
        </span>
        <span className="max-w-[8rem] truncate">{profile?.full_name?.split(" ")[0] ?? "Account"}</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <>
          <button className="fixed inset-0 z-40 cursor-default" aria-hidden tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-60 animate-fade-up rounded-2xl border border-ink/10 bg-white p-2 shadow-xl">
            <div className="px-3 py-2">
              <p className="truncate text-sm font-semibold">{profile?.full_name}</p>
              <p className="truncate text-xs text-ink/50">{user.email}</p>
            </div>
            {isStaff && (
              <Link href="/admin" onClick={() => { setOpen(false); onNavigate?.(); }} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                <LayoutDashboard className="h-4 w-4" /> Staff dashboard
              </Link>
            )}
            <Link href="/account" onClick={() => { setOpen(false); onNavigate?.(); }} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
              <UserRound className="h-4 w-4" /> My account
            </Link>
            <button onClick={() => { setOpen(false); signOut(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href.split("?")[0]));

  return (
    <>
      <AnnouncementBar />
      <header className={cn("sticky top-0 z-50 transition-all duration-300", scrolled ? "border-b border-ink/[0.06] bg-paper/85 backdrop-blur-xl" : "bg-paper")}>
        <div className="container-x flex h-[72px] items-center justify-between gap-6">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((item) => (
              <div key={item.label} className="group relative">
                <Link
                  href={item.href}
                  className={cn("flex items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-ink/5", isActive(item.href) ? "text-forest-700" : "text-ink/75")}
                >
                  {item.label}
                  {item.children && <ChevronDown className="h-3.5 w-3.5 transition group-hover:rotate-180" />}
                </Link>
                {item.children && (
                  <div className="invisible absolute left-1/2 top-full z-50 w-72 -translate-x-1/2 pt-2 opacity-0 transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                    <div className="rounded-3xl border border-ink/[0.08] bg-white p-2 shadow-2xl shadow-ink/10">
                      {item.children.map((c) => (
                        <Link key={c.href} href={c.href} className="group/item flex items-center justify-between rounded-2xl px-4 py-3 transition hover:bg-forest-50">
                          <span>
                            <span className="block text-sm font-semibold">{c.label}</span>
                            <span className="block text-xs text-ink/50">{c.note}</span>
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-ink/30 transition group-hover/item:text-forest-600" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block"><AccountButton /></div>
            <Link href="/join" className="btn btn-primary hidden sm:inline-flex">Join YCP <ArrowUpRight className="h-4 w-4" /></Link>
            <button className="btn-icon lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {open && (
          <div className="fixed inset-x-0 bottom-0 top-[72px] z-40 overflow-y-auto bg-paper lg:hidden">
            <nav className="container-x flex flex-col gap-1 py-6" aria-label="Mobile">
              {NAV.map((item) => (
                <div key={item.label} className="border-b border-ink/[0.07] py-2">
                  <Link href={item.href} className="block py-2 font-display text-2xl font-bold">{item.label}</Link>
                  {item.children && (
                    <div className="grid grid-cols-2 gap-1 pb-2">
                      {item.children.map((c) => <Link key={c.href} href={c.href} className="rounded-xl py-1.5 text-sm text-ink/65">{c.label}</Link>)}
                    </div>
                  )}
                </div>
              ))}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link href="/join" className="btn btn-primary btn-lg flex-1">Join YCP <ArrowUpRight className="h-4 w-4" /></Link>
                <AccountButton onNavigate={() => setOpen(false)} />
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}

export function NewsletterForm({ dark = false, source = "footer" }: { dark?: boolean; source?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("busy");
    setError(null);
    const { error } = await supabase.rpc("subscribe_newsletter", { p_email: email, p_name: null, p_source: source });
    if (error) {
      setError(errorMessage(error));
      setState("idle");
    } else setState("done");
  }
  if (state === "done") {
    return <p className={cn("rounded-2xl px-4 py-3 text-sm font-semibold", dark ? "bg-white/10 text-volt" : "bg-forest-50 text-forest-800")}>You&apos;re on the list — thanks for subscribing! ✦</p>;
  }
  return (
    <form onSubmit={submit} className="w-full">
      <div className={cn("flex items-center gap-2 rounded-full p-1.5", dark ? "bg-white/10 ring-1 ring-white/15" : "bg-white ring-1 ring-ink/10")}>
        <label htmlFor={`nl-${source}`} className="sr-only">Email address</label>
        <input
          id={`nl-${source}`}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className={cn("min-w-0 flex-1 bg-transparent px-4 py-2 text-sm outline-none", dark ? "text-white placeholder:text-white/40" : "placeholder:text-ink/35")}
        />
        <button className="btn btn-volt shrink-0" disabled={state === "busy"}>
          {state === "busy" ? <Spinner className="h-4 w-4" /> : "Subscribe"}
        </button>
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
    </form>
  );
}

const SOCIAL_ICONS: Record<string, typeof Facebook> = { facebook: Facebook, twitter: Twitter, x: Twitter, instagram: Instagram, linkedin: Linkedin };

export function SiteFooter() {
  const { data: contact } = useSiteSetting("contact");
  const socials = Object.entries(contact?.socials ?? {}).filter(([, href]) => href);
  return (
    <footer className="relative overflow-hidden bg-forest-950 text-white">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full border border-white/[0.06]" />
      <div className="pointer-events-none absolute -right-20 -top-20 h-[28rem] w-[28rem] rounded-full border border-white/[0.06]" />
      <div className="container-x relative">
        <div className="grid gap-10 border-b border-white/10 py-16 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="eyebrow text-volt">Stay in the loop</p>
            <h2 className="mt-3 display-md max-w-lg">Opportunities, events and stories — straight to your inbox.</h2>
          </div>
          <div className="flex flex-col justify-end gap-3">
            <NewsletterForm dark />
            <p className="text-xs text-white/45">No spam. Unsubscribe any time by emailing us.</p>
          </div>
        </div>
        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="space-y-5">
            <Logo light />
            <p className="max-w-xs text-sm leading-relaxed text-white/60">A youth-led platform empowering young Pakistanis through leadership, research, advocacy and global dialogue — since 2016.</p>
            {socials.length > 0 && (
              <div className="flex gap-2">
                {socials.map(([name, href]) => {
                  const Icon = SOCIAL_ICONS[name] ?? ArrowUpRight;
                  return (
                    <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.07] text-white/80 transition hover:bg-volt hover:text-ink">
                      <Icon className="h-4 w-4" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
          <FooterCol title="Organisation" links={[["Our story", "/about"], ["Leadership", "/leadership"], ["Programs", "/programs"], ["FAQs", "/faq"]]} />
          <FooterCol title="Take part" links={[["Become a member", "/join"], ["Open registrations", "/register"], ["Events", "/events"], ["Gallery", "/gallery"]]} />
          <div>
            <h3 className="eyebrow mb-4 text-white/40">Contact</h3>
            <ul className="space-y-3 text-sm text-white/75">
              {contact?.email && <li><a href={`mailto:${contact.email}`} className="flex items-center gap-2 hover:text-volt"><Mail className="h-4 w-4" />{contact.email}</a></li>}
              {contact?.address && <li className="flex items-center gap-2"><MapPin className="h-4 w-4" />{contact.address}</li>}
              <li><Link href="/contact" className="inline-flex items-center gap-1 font-semibold text-volt hover:underline">Send a message <ArrowUpRight className="h-3.5 w-3.5" /></Link></li>
            </ul>
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Youth Council Pakistan. All rights reserved.</span>
          <div className="flex gap-5">
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/terms" className="hover:text-white">Terms</Link>
            <Link href="/login" className="hover:text-white">Staff sign in</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h3 className="eyebrow mb-4 text-white/40">{title}</h3>
      <ul className="space-y-3 text-sm">
        {links.map(([label, href]) => (
          <li key={href}><Link href={href} className="text-white/75 transition hover:text-volt">{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}

/** Standard hero for inner pages. */
export function PageHero({
  eyebrow,
  title,
  description,
  children,
  dark = false,
  crumbs,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  dark?: boolean;
  crumbs?: { label: string; href?: string }[];
}) {
  return (
    <section className={cn("relative overflow-hidden", dark ? "bg-forest-900 text-white" : "bg-paper")}>
      <div className={cn("bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_65%)]", dark ? "text-white" : "text-ink")} />
      <div className="container-x relative pb-14 pt-12 sm:pb-20 sm:pt-16">
        {crumbs && (
          <nav aria-label="Breadcrumb" className={cn("mb-8 flex flex-wrap items-center gap-2 text-xs font-medium", dark ? "text-white/50" : "text-ink/45")}>
            <Link href="/" className="hover:underline">Home</Link>
            {crumbs.map((c) => (
              <span key={c.label} className="flex items-center gap-2">
                <span>/</span>
                {c.href ? <Link href={c.href} className="hover:underline">{c.label}</Link> : <span className={dark ? "text-white/80" : "text-ink/70"}>{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <p className={cn("eyebrow flex items-center gap-2", dark ? "text-volt" : "text-forest-600")}>
          <span className={cn("h-1.5 w-1.5 rounded-full", dark ? "bg-volt" : "bg-forest-500")} /> {eyebrow}
        </p>
        <h1 className="mt-4 max-w-4xl display-lg">{title}</h1>
        {description && <p className={cn("mt-5 max-w-2xl text-lg leading-relaxed", dark ? "text-white/70" : "text-ink/65")}>{description}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, action, className }: { eyebrow: string; title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="max-w-2xl">
        <p className="eyebrow flex items-center gap-2 text-forest-600"><span className="h-1.5 w-1.5 rounded-full bg-forest-500" />{eyebrow}</p>
        <h2 className="mt-3 display-md">{title}</h2>
        {description && <p className="mt-3 text-ink/65">{description}</p>}
      </div>
      {action}
    </div>
  );
}
