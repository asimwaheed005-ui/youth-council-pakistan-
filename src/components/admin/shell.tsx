"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUpRight, BarChart3, CalendarDays, ClipboardList, FileText, FolderTree, HelpCircle, Home, Image as ImageIcon,
  Inbox, LayoutDashboard, LogOut, Mail, Megaphone, Menu, ScrollText, ShieldAlert, ShieldCheck, Users, UsersRound, X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { canAccess, ROLE_BADGE, ROLE_LABELS, type AccessArea } from "@/lib/roles";
import { cn, initials } from "@/lib/utils";
import { LoadingBlock } from "@/components/ui/feedback";

type NavItem = { label: string; href: string; icon: typeof Home; area: AccessArea; exact?: boolean };
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "Overview", items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard, area: "dashboard", exact: true }] },
  {
    title: "Content",
    items: [
      { label: "Blog posts", href: "/admin/blog", icon: FileText, area: "blog" },
      { label: "Categories", href: "/admin/categories", icon: FolderTree, area: "categories" },
      { label: "Events", href: "/admin/events", icon: CalendarDays, area: "events" },
      { label: "Media library", href: "/admin/media", icon: ImageIcon, area: "media" },
    ],
  },
  {
    title: "Registrations",
    items: [
      { label: "Forms", href: "/admin/forms", icon: ClipboardList, area: "forms" },
      { label: "Submissions", href: "/admin/submissions", icon: Inbox, area: "submissions" },
    ],
  },
  {
    title: "Marketing",
    items: [
      { label: "Homepage", href: "/admin/marketing/homepage", icon: Home, area: "homepage" },
      { label: "Announcements", href: "/admin/marketing/announcements", icon: Megaphone, area: "announcements" },
      { label: "Subscribers", href: "/admin/marketing/subscribers", icon: Mail, area: "subscribers" },
      { label: "Messages", href: "/admin/marketing/messages", icon: BarChart3, area: "messages" },
      { label: "FAQs", href: "/admin/marketing/faqs", icon: HelpCircle, area: "faqs" },
      { label: "Team", href: "/admin/marketing/team", icon: UsersRound, area: "team" },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Users & roles", href: "/admin/users", icon: Users, area: "users" },
      { label: "Audit log", href: "/admin/audit", icon: ScrollText, area: "audit" },
    ],
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { loading, user, profile, role, isStaff, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);
  useEffect(() => setOpen(false), [pathname]);

  if (loading || !user) return <div className="flex min-h-screen items-center justify-center bg-paper"><LoadingBlock label="Checking your access…" /></div>;

  if (!isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6">
        <div className="card card-pad max-w-md text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600"><ShieldAlert className="h-7 w-7" /></div>
          <h1 className="mt-5 text-2xl font-bold">{profile && !profile.is_active ? "Your account is suspended" : "Staff access only"}</h1>
          <p className="mt-2 text-sm text-ink/60">
            {profile && !profile.is_active
              ? "An administrator has deactivated this account. Contact YCP if you think this is a mistake."
              : "You are signed in as a member. If you should have staff access, ask an administrator to assign you a role."}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link href="/" className="btn btn-outline">Back to website</Link>
            <Link href="/account" className="btn btn-primary">My account</Link>
          </div>
        </div>
      </div>
    );
  }

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href || pathname === item.href + "/" : pathname.startsWith(item.href));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo.png" alt="" className="h-10 w-10 rounded-full ring-2 ring-white/10" />
        <div className="leading-tight">
          <p className="font-display text-[0.95rem] font-bold text-white">YCP Workspace</p>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-volt">Staff portal</p>
        </div>
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4 pt-1 no-scrollbar" aria-label="Admin">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => canAccess(role, i.area));
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <p className="eyebrow mb-1.5 px-3 text-white/35">{group.title}</p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = isActive(item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "group flex items-center gap-3 rounded-xl px-3 py-[0.4rem] text-sm font-medium transition",
                          active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/[0.05] hover:text-white",
                        )}
                      >
                        <item.icon className={cn("h-[18px] w-[18px]", active ? "text-volt" : "text-white/45 group-hover:text-white/80")} />
                        {item.label}
                        {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-volt" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link href="/" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-white/60 hover:bg-white/[0.05] hover:text-white">
          <ArrowUpRight className="h-4 w-4" /> View website
        </Link>
        <button onClick={async () => { await signOut(); router.replace("/login"); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-white/60 hover:bg-white/[0.05] hover:text-white">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f4ef]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-forest-950 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-ink/50" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-forest-950 shadow-2xl">
            <button className="absolute right-3 top-5 text-white/70" aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-ink/[0.07] bg-[#f4f4ef]/85 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button className="btn-icon lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <div className="hidden text-sm text-ink/50 lg:block">Youth Council Pakistan</div>
          <Link href="/account" className="flex items-center gap-3 rounded-full py-1 pl-3 pr-1 transition hover:bg-white">
            <span className="hidden text-right sm:block">
              <span className="block text-sm font-semibold leading-tight">{profile?.full_name}</span>
              <span className={cn("badge mt-0.5 px-2 py-0 text-[0.65rem]", role && ROLE_BADGE[role])}><ShieldCheck className="h-3 w-3" />{role && ROLE_LABELS[role]}</span>
            </span>
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-forest-700 text-xs font-bold text-volt">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : initials(profile?.full_name)}
            </span>
          </Link>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

/** Gate an admin page by area. Shows a friendly message instead of the page when not permitted. */
export function RequireAccess({ area, children }: { area: AccessArea; children: ReactNode }) {
  const { role } = useAuth();
  if (!canAccess(role, area)) {
    return (
      <div className="card card-pad mx-auto mt-10 max-w-lg text-center sm:p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><ShieldAlert className="h-6 w-6" /></div>
        <h1 className="mt-4 text-xl font-bold">This area belongs to another role</h1>
        <p className="mt-2 text-sm text-ink/60">Your role ({role ? ROLE_LABELS[role] : "none"}) can&apos;t open this section. Ask an administrator if you need access.</p>
        <Link href="/admin" className="btn btn-primary mt-6">Go to dashboard</Link>
      </div>
    );
  }
  return <>{children}</>;
}

export function AdminPageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {back && <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-ink/50 hover:text-ink">← {back.label}</Link>}
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink/55">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Small KPI tile used on dashboards. */
export function StatTile({ label, value, icon: Icon, hint, href }: { label: string; value: ReactNode; icon: typeof Home; hint?: string; href?: string }) {
  const body = (
    <div className="card card-pad h-full transition hover:border-ink/15">
      <div className="flex items-center justify-between text-sm font-medium text-ink/55">
        {label}
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-50 text-forest-700"><Icon className="h-4 w-4" /></span>
      </div>
      <p className="mt-3 font-display text-3xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/45">{hint}</p>}
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}
