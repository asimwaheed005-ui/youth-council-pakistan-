"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight, CalendarDays, ClipboardList, Eye, FileText, Image as ImageIcon, Inbox, Mail, Megaphone, MessageSquare,
  PenLine, Plus, ScrollText, ShieldCheck, Users,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync } from "@/lib/hooks";
import { canAccess, ROLE_DESCRIPTIONS, ROLE_LABELS, type AccessArea } from "@/lib/roles";
import { timeAgo, truncate } from "@/lib/utils";
import type { AuditEntry, BlogPost, ContactMessage, FormSubmission } from "@/lib/types";
import { AdminPageHeader, RequireAccess, StatTile } from "@/components/admin/shell";
import { ErrorState, LoadingBlock } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status";

interface CountQuery extends PromiseLike<{ count: number | null; error: unknown }> {
  eq: (column: string, value: string) => CountQuery;
  neq: (column: string, value: string) => CountQuery;
}

async function count(table: string, apply?: (q: CountQuery) => CountQuery): Promise<number> {
  let q = supabase.from(table).select("id", { count: "exact", head: true }) as unknown as CountQuery;
  if (apply) q = apply(q);
  const { count: n, error } = await q;
  if (error) throw error;
  return n ?? 0;
}

interface Stats {
  published?: number;
  drafts?: number;
  inReview?: number;
  views?: number;
  events?: number;
  openForms?: number;
  newSubmissions?: number;
  totalSubmissions?: number;
  subscribers?: number;
  unread?: number;
  users?: number;
  staff?: number;
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function AdminDashboard() {
  const { profile, role } = useAuth();
  const can = (a: AccessArea) => canAccess(role, a);

  const stats = useAsync<Stats>(async () => {
    const s: Stats = {};
    const jobs: Promise<void>[] = [];
    if (can("blog")) {
      jobs.push(count("blog_posts", (q) => q.eq("status", "published")).then((n) => void (s.published = n)));
      jobs.push(count("blog_posts", (q) => q.eq("status", "draft")).then((n) => void (s.drafts = n)));
      jobs.push(count("blog_posts", (q) => q.eq("status", "in_review")).then((n) => void (s.inReview = n)));
      jobs.push(
        (async () => {
          const { data, error } = await supabase.from("blog_posts").select("view_count");
          if (error) throw error;
          s.views = (data ?? []).reduce((sum, r) => sum + ((r as { view_count: number }).view_count || 0), 0);
        })(),
      );
    }
    if (can("events")) jobs.push(count("events").then((n) => void (s.events = n)));
    if (can("forms")) {
      jobs.push(count("forms", (q) => q.eq("status", "open")).then((n) => void (s.openForms = n)));
      jobs.push(count("form_submissions", (q) => q.eq("status", "submitted")).then((n) => void (s.newSubmissions = n)));
      jobs.push(count("form_submissions").then((n) => void (s.totalSubmissions = n)));
    }
    if (can("subscribers")) jobs.push(count("newsletter_subscribers", (q) => q.eq("status", "subscribed")).then((n) => void (s.subscribers = n)));
    if (can("messages")) jobs.push(count("contact_messages", (q) => q.eq("status", "new")).then((n) => void (s.unread = n)));
    if (can("users")) {
      jobs.push(count("profiles").then((n) => void (s.users = n)));
      jobs.push(count("profiles", (q) => q.neq("role", "member")).then((n) => void (s.staff = n)));
    }
    await Promise.all(jobs);
    return s;
  }, [role]);

  const s = stats.data;
  const fmt = (n: number | undefined) => (n === undefined ? "—" : n.toLocaleString());

  const actions: { label: string; href: string; icon: typeof Plus; area: AccessArea }[] = [
    { label: "New blog post", href: "/admin/blog/edit", icon: PenLine, area: "blog" },
    { label: "New event", href: "/admin/events/edit", icon: CalendarDays, area: "events" },
    { label: "New registration form", href: "/admin/forms/edit", icon: ClipboardList, area: "forms" },
    { label: "Review submissions", href: "/admin/submissions", icon: Inbox, area: "submissions" },
    { label: "Post an announcement", href: "/admin/marketing/announcements", icon: Megaphone, area: "announcements" },
    { label: "Open the inbox", href: "/admin/marketing/messages", icon: MessageSquare, area: "messages" },
    { label: "Invite a teammate", href: "/admin/users", icon: Users, area: "users" },
    { label: "Upload media", href: "/admin/media", icon: ImageIcon, area: "media" },
  ];

  return (
    <RequireAccess area="dashboard">
      <AdminPageHeader
        title={`${greeting()}, ${profile?.full_name?.split(" ")[0] ?? "there"}.`}
        description={<>You&apos;re signed in as <strong className="text-ink/80">{role ? ROLE_LABELS[role] : ""}</strong>. Here&apos;s what&apos;s happening across YCP.</>}
        actions={<Link href="/" className="btn btn-outline">View website <ArrowUpRight className="h-4 w-4" /></Link>}
      />

      {stats.error && <div className="mb-6"><ErrorState message={stats.error} onRetry={stats.reload} /></div>}

      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
        {can("blog") && <StatTile label="Published posts" value={fmt(s?.published)} icon={FileText} hint={`${fmt(s?.drafts)} drafts · ${fmt(s?.inReview)} in review`} href="/admin/blog" />}
        {can("blog") && <StatTile label="Total blog views" value={fmt(s?.views)} icon={Eye} hint="Across all posts" href="/admin/blog" />}
        {can("events") && <StatTile label="Events" value={fmt(s?.events)} icon={CalendarDays} hint="In the archive" href="/admin/events" />}
        {can("forms") && <StatTile label="Open forms" value={fmt(s?.openForms)} icon={ClipboardList} hint="Accepting responses" href="/admin/forms" />}
        {can("submissions") && <StatTile label="New submissions" value={fmt(s?.newSubmissions)} icon={Inbox} hint={`${fmt(s?.totalSubmissions)} received in total`} href="/admin/submissions" />}
        {can("subscribers") && <StatTile label="Subscribers" value={fmt(s?.subscribers)} icon={Mail} hint="Newsletter list" href="/admin/marketing/subscribers" />}
        {can("messages") && <StatTile label="Unread messages" value={fmt(s?.unread)} icon={MessageSquare} hint="From the contact form" href="/admin/marketing/messages" />}
        {can("users") && <StatTile label="Users" value={fmt(s?.users)} icon={Users} hint={`${fmt(s?.staff)} with staff roles`} href="/admin/users" />}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div className="space-y-6">
          {can("blog") && <PostsAwaitingReview />}
          {can("submissions") && <LatestSubmissions />}
          {can("messages") && <LatestMessages />}
          {can("audit") && <RecentAudit />}
        </div>
        <div className="space-y-6">
          <div className="card card-pad">
            <h2 className="text-base font-bold">Quick actions</h2>
            <div className="mt-4 grid gap-2">
              {actions.filter((a) => can(a.area)).map((a) => (
                <Link key={a.href} href={a.href} className="group flex items-center gap-3 rounded-2xl border border-ink/[0.06] px-3 py-2.5 text-sm font-semibold transition hover:border-forest-200 hover:bg-forest-50">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-50 text-forest-700 group-hover:bg-white"><a.icon className="h-4 w-4" /></span>
                  {a.label}
                  <ArrowUpRight className="ml-auto h-4 w-4 text-ink/30 group-hover:text-forest-600" />
                </Link>
              ))}
            </div>
          </div>
          <div className="relative overflow-hidden rounded-3xl bg-forest-900 p-6 text-white">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full border border-white/10" />
            <ShieldCheck className="h-6 w-6 text-volt" />
            <h2 className="mt-3 text-base font-bold">Your permissions</h2>
            <p className="mt-1 text-sm font-semibold text-volt">{role ? ROLE_LABELS[role] : ""}</p>
            <p className="mt-2 text-sm leading-relaxed text-white/70">{role ? ROLE_DESCRIPTIONS[role] : ""}</p>
            <p className="mt-4 text-xs text-white/45">Permissions are enforced by the database, not just this interface.</p>
          </div>
        </div>
      </div>
    </RequireAccess>
  );
}

function Panel({ title, href, linkLabel = "View all", children }: { title: string; href?: string; linkLabel?: string; children: ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-ink/[0.06] px-5 py-4 sm:px-6">
        <h2 className="text-base font-bold">{title}</h2>
        {href && <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-forest-700 hover:underline">{linkLabel} <ArrowUpRight className="h-3.5 w-3.5" /></Link>}
      </div>
      {children}
    </section>
  );
}

function PanelBody<T>({ state, empty, render }: { state: { data: T[] | undefined; loading: boolean; error: string | null; reload: () => void }; empty: string; render: (item: T) => ReactNode }) {
  if (state.loading && !state.data) return <LoadingBlock className="py-10" />;
  if (state.error) return <div className="p-5"><ErrorState message={state.error} onRetry={state.reload} /></div>;
  if (!state.data?.length) return <p className="px-6 py-10 text-center text-sm text-ink/50">{empty}</p>;
  return <ul className="divide-y divide-ink/[0.06]">{state.data.map(render)}</ul>;
}

function PostsAwaitingReview() {
  const state = useAsync(async () => {
    const { data, error } = await supabase
      .from("blog_posts")
      .select("id,title,status,author_name,updated_at")
      .in("status", ["in_review", "draft"])
      .order("updated_at", { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []) as Pick<BlogPost, "id" | "title" | "status" | "author_name" | "updated_at">[];
  }, []);
  return (
    <Panel title="Drafts & posts awaiting review" href="/admin/blog">
      <PanelBody
        state={state}
        empty="Nothing waiting — every post is published."
        render={(p) => (
          <li key={p.id}>
            <Link href={`/admin/blog/edit?id=${p.id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-forest-50/50 sm:px-6">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.title}</p>
                <p className="text-xs text-ink/50">{p.author_name ?? "Unknown author"} · updated {timeAgo(p.updated_at)}</p>
              </div>
              <StatusBadge status={p.status} />
            </Link>
          </li>
        )}
      />
    </Panel>
  );
}

function LatestSubmissions() {
  const state = useAsync(async () => {
    const { data, error } = await supabase
      .from("form_submissions")
      .select("id,reference,name,email,status,created_at,form_id,forms(title)")
      .order("created_at", { ascending: false })
      .limit(6);
    if (error) throw error;
    return (data ?? []) as unknown as (Pick<FormSubmission, "id" | "reference" | "name" | "email" | "status" | "created_at" | "form_id"> & { forms: { title: string } | null })[];
  }, []);
  return (
    <Panel title="Latest applications" href="/admin/submissions">
      <PanelBody
        state={state}
        empty="No applications yet. They'll appear here as soon as someone submits a form."
        render={(s) => (
          <li key={s.id}>
            <Link href={`/admin/submissions?form=${s.form_id}`} className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-forest-50/50 sm:px-6">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{s.name || s.email || s.reference}</p>
                <p className="truncate text-xs text-ink/50">{s.forms?.title ?? "Form"} · {timeAgo(s.created_at)}</p>
              </div>
              <StatusBadge status={s.status} />
            </Link>
          </li>
        )}
      />
    </Panel>
  );
}

function LatestMessages() {
  const state = useAsync(async () => {
    const { data, error } = await supabase
      .from("contact_messages")
      .select("id,name,subject,message,status,created_at")
      .order("created_at", { ascending: false })
      .limit(5);
    if (error) throw error;
    return (data ?? []) as Pick<ContactMessage, "id" | "name" | "subject" | "message" | "status" | "created_at">[];
  }, []);
  return (
    <Panel title="Latest messages" href="/admin/marketing/messages" linkLabel="Open inbox">
      <PanelBody
        state={state}
        empty="Your inbox is empty."
        render={(m) => (
          <li key={m.id}>
            <Link href="/admin/marketing/messages" className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-forest-50/50 sm:px-6">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{m.name}{m.subject ? ` — ${m.subject}` : ""}</p>
                <p className="truncate text-xs text-ink/50">{truncate(m.message, 90)} · {timeAgo(m.created_at)}</p>
              </div>
              <StatusBadge status={m.status} />
            </Link>
          </li>
        )}
      />
    </Panel>
  );
}

function RecentAudit() {
  const state = useAsync(async () => {
    const { data, error } = await supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(8);
    if (error) throw error;
    return (data ?? []) as AuditEntry[];
  }, []);
  return (
    <Panel title="Recent staff activity" href="/admin/audit" linkLabel="Full audit log">
      <PanelBody
        state={state}
        empty="No staff activity recorded yet."
        render={(a) => (
          <li key={a.id} className="flex items-start gap-3 px-5 py-3 sm:px-6">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-paper text-ink/50"><ScrollText className="h-3.5 w-3.5" /></span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate">
                <span className="font-semibold">{a.actor_email ?? "System"}</span>{" "}
                <span className="text-ink/55">{a.action === "insert" ? "created" : a.action === "delete" ? "deleted" : "updated"} {a.table_name.replaceAll("_", " ")}</span>
              </p>
              {a.summary && <p className="truncate text-xs text-ink/50">{a.summary}</p>}
            </div>
            <span className="shrink-0 text-xs text-ink/40">{timeAgo(a.created_at)}</span>
          </li>
        )}
      />
    </Panel>
  );
}
