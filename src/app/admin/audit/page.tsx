"use client";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ScrollText, Search } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";
import type { AuditEntry } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/feedback";

const PAGE_SIZE = 50;
const TABLES = [
  "profiles", "role_invites", "blog_posts", "blog_categories", "events", "forms", "form_submissions",
  "announcements", "newsletter_subscribers", "contact_messages", "site_settings", "faqs", "team_members",
];
const ACTION_STYLE: Record<string, string> = {
  insert: "bg-forest-100 text-forest-800",
  update: "bg-sky-100 text-sky-800",
  delete: "bg-red-50 text-red-700",
};
const ACTION_LABEL: Record<string, string> = { insert: "Created", update: "Updated", delete: "Deleted" };

export default function AuditPage() {
  return (
    <RequireAccess area="audit">
      <AuditInner />
    </RequireAccess>
  );
}

function AuditInner() {
  const [table, setTable] = useState("all");
  const [action, setAction] = useState("all");
  const [actor, setActor] = useState("");
  const [actorQuery, setActorQuery] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setActorQuery(actor.trim()), 300);
    return () => clearTimeout(t);
  }, [actor]);
  useEffect(() => setPage(0), [table, action, actorQuery]);

  const log = useAsync(async () => {
    let q = supabase.from("audit_log").select("*", { count: "exact" }).order("created_at", { ascending: false });
    if (table !== "all") q = q.eq("table_name", table);
    if (action !== "all") q = q.eq("action", action);
    if (actorQuery) q = q.ilike("actor_email", `%${actorQuery.replace(/[%_]/g, "")}%`);
    const { data, error, count } = await q.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (error) throw error;
    return { rows: (data ?? []) as AuditEntry[], total: count ?? 0 };
  }, [table, action, actorQuery, page]);

  const total = log.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <AdminPageHeader title="Audit log" description="Every create, update and delete made by staff — who did what, and when." />
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink/[0.06] p-4 md:flex-row md:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search by staff email</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
            <input className="input pl-10" placeholder="Filter by staff email…" value={actor} onChange={(e) => setActor(e.target.value)} />
          </label>
          <select className="input md:w-56" value={table} onChange={(e) => setTable(e.target.value)} aria-label="Filter by area">
            <option value="all">All areas</option>
            {TABLES.map((t) => <option key={t} value={t}>{t.replaceAll("_", " ")}</option>)}
          </select>
          <select className="input md:w-40" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter by action">
            <option value="all">Any action</option>
            <option value="insert">Created</option>
            <option value="update">Updated</option>
            <option value="delete">Deleted</option>
          </select>
        </div>

        {log.loading && !log.data ? (
          <LoadingBlock />
        ) : log.error ? (
          <div className="p-5"><ErrorState message={log.error} onRetry={log.reload} /></div>
        ) : !log.data?.rows.length ? (
          <div className="p-5"><EmptyState icon={<ScrollText className="h-6 w-6" />} title="No activity found" text="Staff actions will be recorded here as they happen." /></div>
        ) : (
          <div className={cn("overflow-x-auto transition-opacity", log.loading && "opacity-50")}>
            <table className="table-ycp min-w-[760px]">
              <thead>
                <tr><th>When</th><th>Who</th><th>Action</th><th>Area</th><th>Details</th></tr>
              </thead>
              <tbody>
                {log.data.rows.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap">
                      <span className="block font-medium">{timeAgo(a.created_at)}</span>
                      <span className="block text-xs text-ink/45">{formatDateTime(a.created_at)}</span>
                    </td>
                    <td className="max-w-[220px] truncate">{a.actor_email ?? <span className="text-ink/40">Unknown</span>}</td>
                    <td><span className={cn("badge", ACTION_STYLE[a.action] ?? "bg-ink/5")}>{ACTION_LABEL[a.action] ?? a.action}</span></td>
                    <td className="whitespace-nowrap capitalize text-ink/70">{a.table_name.replaceAll("_", " ")}</td>
                    <td className="max-w-[360px]">
                      <span className="line-clamp-2 text-ink/75">{a.summary || "—"}</span>
                      {a.record_id && <span className="block truncate font-mono text-[0.68rem] text-ink/35">{a.record_id}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-ink/[0.06] px-4 py-3 text-sm text-ink/55">
            <span>
              {page * PAGE_SIZE + 1}–{Math.min(total, (page + 1) * PAGE_SIZE)} of {total.toLocaleString()}
            </span>
            <div className="flex items-center gap-1">
              <button className="btn btn-sm btn-outline" disabled={page === 0 || log.loading} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-3.5 w-3.5" /> Newer</button>
              <span className="px-2 text-xs">Page {page + 1} / {pages}</span>
              <button className="btn btn-sm btn-outline" disabled={page + 1 >= pages || log.loading} onClick={() => setPage((p) => p + 1)}>Older <ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
