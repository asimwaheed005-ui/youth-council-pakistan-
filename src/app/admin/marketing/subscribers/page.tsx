"use client";
import { useMemo, useState, type FormEvent } from "react";
import { Download, Mail, Plus, Search, Trash2, TrendingUp, UserMinus, UserPlus, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, downloadCsv, errorMessage, formatDateTime, formatShortDate } from "@/lib/utils";
import type { NewsletterSubscriber } from "@/lib/types";
import { AdminPageHeader, RequireAccess, StatTile } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field } from "@/components/ui/fields";
import { StatusBadge } from "@/components/ui/status";

export default function SubscribersPage() {
  return (
    <RequireAccess area="subscribers">
      <Subscribers />
    </RequireAccess>
  );
}

function Subscribers() {
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "subscribed" | "unsubscribed">("subscribed");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ email: "", name: "" });
  const [busy, setBusy] = useState(false);

  const subs = useAsync(async () => {
    const { data, error } = await supabase.from("newsletter_subscribers").select("*").order("created_at", { ascending: false }).range(0, 9999);
    if (error) throw error;
    return (data ?? []) as NewsletterSubscriber[];
  }, []);

  const stats = useMemo(() => {
    const all = subs.data ?? [];
    const cutoff = Date.now() - 30 * 86400000;
    const active = all.filter((s) => s.status === "subscribed");
    return {
      active: active.length,
      recent: active.filter((s) => new Date(s.created_at).getTime() >= cutoff).length,
      unsub: all.length - active.length,
      all: all.length,
    };
  }, [subs.data]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (subs.data ?? []).filter((s) => (status === "all" || s.status === status) && (!q || `${s.email} ${s.name ?? ""} ${s.source ?? ""}`.toLowerCase().includes(q)));
  }, [subs.data, query, status]);

  async function add(e: FormEvent) {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Please enter a valid email address.", "error");
    setBusy(true);
    const { data, error } = await supabase.from("newsletter_subscribers").insert({ email, name: form.name.trim() || null, source: "manual" }).select().single();
    setBusy(false);
    if (error) return toast(errorMessage(error), "error");
    subs.setData((d) => [data as NewsletterSubscriber, ...(d ?? [])]);
    setForm({ email: "", name: "" });
    setAdding(false);
    toast(`${email} added.`);
  }

  async function toggle(s: NewsletterSubscriber) {
    const next = s.status === "subscribed" ? "unsubscribed" : "subscribed";
    const { error } = await supabase.from("newsletter_subscribers").update({ status: next }).eq("id", s.id);
    if (error) return toast(errorMessage(error), "error");
    subs.setData((d) => (d ?? []).map((x) => (x.id === s.id ? { ...x, status: next } : x)));
    toast(next === "subscribed" ? `${s.email} resubscribed.` : `${s.email} unsubscribed.`);
  }

  async function remove(s: NewsletterSubscriber) {
    if (!(await confirm({ title: `Delete ${s.email}?`, message: "Use this for data-removal requests. To simply stop emailing someone, unsubscribe them instead.", confirmLabel: "Delete", danger: true }))) return;
    const { error } = await supabase.from("newsletter_subscribers").delete().eq("id", s.id);
    if (error) return toast(errorMessage(error), "error");
    subs.setData((d) => (d ?? []).filter((x) => x.id !== s.id));
    toast("Subscriber deleted.");
  }

  function exportCsv() {
    if (!list.length) return toast("Nothing to export.", "info");
    downloadCsv(`ycp-subscribers-${new Date().toISOString().slice(0, 10)}.csv`, ["Email", "Name", "Status", "Source", "Subscribed"], list.map((s) => [s.email, s.name, s.status, s.source, formatDateTime(s.created_at)]));
    toast(`Exported ${list.length} subscriber${list.length === 1 ? "" : "s"}.`);
  }

  return (
    <>
      <AdminPageHeader
        title="Newsletter subscribers"
        description="Everyone who signed up through the website. Export the list to your email tool."
        actions={
          <>
            <button className="btn btn-outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</button>
            <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add subscriber</button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
        <StatTile label="Active subscribers" value={subs.loading ? "—" : stats.active.toLocaleString()} icon={Users} />
        <StatTile label="New in last 30 days" value={subs.loading ? "—" : `+${stats.recent}`} icon={TrendingUp} hint={stats.active ? `${Math.round((stats.recent / stats.active) * 100)}% of the list` : undefined} />
        <StatTile label="Unsubscribed" value={subs.loading ? "—" : stats.unsub.toLocaleString()} icon={UserMinus} />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink/[0.07] p-3 sm:flex-row sm:items-center sm:p-4">
          <div className="flex gap-2">
            {(["subscribed", "unsubscribed", "all"] as const).map((s) => (
              <button key={s} className={cn("chip", status === s && "chip-active")} onClick={() => setStatus(s)}>
                {s === "all" ? "All" : s[0].toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          <label className="relative block flex-1 sm:ml-auto sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input className="input pl-10" placeholder="Search email, name, source…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search subscribers" />
          </label>
        </div>
        {subs.error ? (
          <div className="p-4"><ErrorState message={subs.error} onRetry={subs.reload} /></div>
        ) : subs.loading ? (
          <LoadingBlock />
        ) : !list.length ? (
          <EmptyState className="m-4" icon={<Mail className="h-6 w-6" />} title={stats.all ? "No subscribers match" : "No subscribers yet"} text={stats.all ? "Try a different filter." : "The footer newsletter form adds people here automatically."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-ycp min-w-[640px]">
              <thead><tr><th>Subscriber</th><th>Source</th><th>Joined</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id}>
                    <td><span className="block font-semibold">{s.email}</span>{s.name && <span className="block text-xs text-ink/50">{s.name}</span>}</td>
                    <td className="text-ink/60">{s.source ?? "—"}</td>
                    <td className="whitespace-nowrap text-ink/60">{formatShortDate(s.created_at)}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        <button className="btn btn-ghost btn-sm" onClick={() => toggle(s)}>
                          {s.status === "subscribed" ? <><UserMinus className="h-3.5 w-3.5" /> Unsubscribe</> : <><UserPlus className="h-3.5 w-3.5" /> Resubscribe</>}
                        </button>
                        <button className="btn-icon h-8 w-8 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${s.email}`} onClick={() => remove(s)}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!!list.length && <div className="border-t border-ink/[0.06] px-4 py-3 text-xs text-ink/50">{list.length} shown · {stats.all} total</div>}
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add a subscriber" size="sm">
        <form onSubmit={add} className="space-y-4">
          <Field label="Email" htmlFor="ns-email" required><input id="ns-email" type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoFocus /></Field>
          <Field label="Name" htmlFor="ns-name" help="Optional"><input id="ns-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <p className="text-xs text-ink/50">Only add people who have agreed to receive YCP emails.</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setAdding(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Add</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
