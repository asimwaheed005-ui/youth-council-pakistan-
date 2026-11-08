"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarDays, ClipboardList, Copy, ExternalLink, Inbox, LayoutTemplate, Lock, Pencil, Plus, Search, Trash2, Unlock, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, formatShortDate } from "@/lib/utils";
import type { FormStatus, YcpForm } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, useFeedback } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status";
import { FORM_TEMPLATES } from "./templates";

type FormRow = YcpForm & { event: { title: string } | null };

const TYPE_LABEL: Record<YcpForm["form_type"], string> = {
  membership: "Membership", event: "Event", volunteer: "Volunteer", conference: "Conference", general: "General",
};

export default function FormsAdminPage() {
  return (
    <RequireAccess area="forms">
      <FormsList />
    </RequireAccess>
  );
}

function FormsList() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<FormStatus | "all">("all");
  const [picker, setPicker] = useState(false);

  const forms = useAsync(async () => {
    const [f, s] = await Promise.all([
      supabase.from("forms").select("*, event:events(title)").order("updated_at", { ascending: false }),
      supabase.from("form_submissions").select("form_id, status"),
    ]);
    if (f.error) throw f.error;
    if (s.error) throw s.error;
    const counts: Record<string, { total: number; pending: number }> = {};
    for (const row of (s.data ?? []) as { form_id: string; status: string }[]) {
      counts[row.form_id] ??= { total: 0, pending: 0 };
      counts[row.form_id].total++;
      if (row.status === "submitted" || row.status === "under_review") counts[row.form_id].pending++;
    }
    return { forms: (f.data ?? []) as FormRow[], counts };
  }, []);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (forms.data?.forms ?? []).filter(
      (f) => (status === "all" || f.status === status) && (!q || `${f.title} ${f.slug} ${f.event?.title ?? ""}`.toLowerCase().includes(q)),
    );
  }, [forms.data, query, status]);

  async function toggleOpen(f: FormRow) {
    const next: FormStatus = f.status === "open" ? "closed" : "open";
    const { error } = await supabase.from("forms").update({ status: next }).eq("id", f.id);
    if (error) return toast(errorMessage(error), "error");
    forms.setData((d) => ({ ...d!, forms: d!.forms.map((x) => (x.id === f.id ? { ...x, status: next } : x)) }));
    toast(next === "open" ? `“${f.title}” is now accepting responses.` : `“${f.title}” is closed.`);
  }

  async function duplicate(f: FormRow) {
    const suffix = Math.random().toString(36).slice(2, 6);
    const { event: _event, id: _id, created_at: _c, updated_at: _u, ...rest } = f;
    void _event; void _id; void _c; void _u;
    const { data, error } = await supabase
      .from("forms")
      .insert({ ...rest, title: `${f.title} (copy)`, slug: `${f.slug}-copy-${suffix}`.slice(0, 100), status: "draft", created_by: user?.id ?? null })
      .select("id")
      .single();
    if (error) return toast(errorMessage(error), "error");
    toast("Form duplicated as a draft.");
    router.push(`/admin/forms/edit?id=${data.id}`);
  }

  async function remove(f: FormRow) {
    const n = forms.data?.counts[f.id]?.total ?? 0;
    const ok = await confirm({
      title: `Delete “${f.title}”?`,
      message: n ? `This permanently deletes the form AND its ${n} submission${n === 1 ? "" : "s"}. Consider closing or archiving it instead.` : "This permanently deletes the form.",
      confirmLabel: "Delete form",
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.from("forms").delete().eq("id", f.id);
    if (error) return toast(errorMessage(error), "error");
    forms.setData((d) => ({ ...d!, forms: d!.forms.filter((x) => x.id !== f.id) }));
    toast("Form deleted.");
  }

  const totals = useMemo(() => {
    const all = forms.data?.forms ?? [];
    return { all: all.length, open: all.filter((f) => f.status === "open").length, draft: all.filter((f) => f.status === "draft").length, closed: all.filter((f) => f.status === "closed").length, archived: all.filter((f) => f.status === "archived").length };
  }, [forms.data]);

  return (
    <>
      <AdminPageHeader
        title="Registration forms"
        description="Build application and registration forms, open them to the public and review responses."
        actions={
          <>
            <Link href="/admin/submissions" className="btn btn-outline"><Inbox className="h-4 w-4" /> All submissions</Link>
            <button className="btn btn-primary" onClick={() => setPicker(true)}><Plus className="h-4 w-4" /> New form</button>
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(["all", "open", "draft", "closed", "archived"] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={cn("chip", status === s && "chip-active")}>
              {s === "all" ? "All" : s[0].toUpperCase() + s.slice(1)} <span className="opacity-60">{totals[s]}</span>
            </button>
          ))}
        </div>
        <label className="relative block w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input className="input pl-10" placeholder="Search forms…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search forms" />
        </label>
      </div>

      {forms.error ? (
        <ErrorState message={forms.error} onRetry={forms.reload} />
      ) : forms.loading ? (
        <LoadingBlock />
      ) : !list.length ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title={forms.data?.forms.length ? "No forms match" : "No forms yet"}
          text={forms.data?.forms.length ? "Try a different filter or search." : "Create your first registration form from a template."}
          action={!forms.data?.forms.length && <button className="btn btn-primary" onClick={() => setPicker(true)}><Plus className="h-4 w-4" /> New form</button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((f) => {
            const c = forms.data?.counts[f.id] ?? { total: 0, pending: 0 };
            const fieldCount = f.fields.filter((x) => x.type !== "heading").length;
            return (
              <article key={f.id} className="card flex flex-col overflow-hidden">
                <div className="flex items-start justify-between gap-3 p-5 pb-0">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <StatusBadge status={f.status} />
                      <span className="badge bg-ink/[0.05] text-ink/60">{TYPE_LABEL[f.form_type]}</span>
                    </div>
                    <Link href={`/admin/forms/edit?id=${f.id}`} className="block truncate text-lg font-bold hover:text-forest-700">{f.title}</Link>
                    <p className="truncate font-mono text-xs text-ink/45">/{f.slug}</p>
                  </div>
                  <Link href={`/admin/submissions?form=${f.id}`} className="shrink-0 rounded-2xl bg-forest-50 px-3 py-2 text-center transition hover:bg-forest-100" title="View submissions">
                    <span className="block font-display text-2xl font-bold leading-none text-forest-800">{c.total}</span>
                    <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-forest-700/70">responses</span>
                  </Link>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 p-5 text-xs text-ink/60">
                  <div className="flex items-center gap-1.5"><LayoutTemplate className="h-3.5 w-3.5" /> {fieldCount} question{fieldCount === 1 ? "" : "s"}</div>
                  <div className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {f.capacity ? `${c.total}/${f.capacity} places` : "No capacity limit"}</div>
                  <div className="col-span-2 flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />
                    {f.opens_at || f.closes_at ? `${f.opens_at ? formatShortDate(f.opens_at) : "Now"} → ${f.closes_at ? formatShortDate(f.closes_at) : "no deadline"}` : "No date window"}
                  </div>
                  {f.event && <div className="col-span-2 truncate">Linked event: <span className="font-semibold text-ink/75">{f.event.title}</span></div>}
                  {c.pending > 0 && <div className="col-span-2"><span className="badge bg-amber-100 text-amber-800">{c.pending} awaiting review</span></div>}
                </dl>
                <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-ink/[0.06] px-3 py-2">
                  <Link href={`/admin/forms/edit?id=${f.id}`} className="btn btn-ghost btn-sm"><Pencil className="h-3.5 w-3.5" /> Edit</Link>
                  <Link href={`/admin/submissions?form=${f.id}`} className="btn btn-ghost btn-sm"><Inbox className="h-3.5 w-3.5" /> Submissions</Link>
                  {(f.status === "open" || f.status === "closed" || f.status === "draft") && (
                    <button className="btn btn-ghost btn-sm" onClick={() => toggleOpen(f)}>
                      {f.status === "open" ? <><Lock className="h-3.5 w-3.5" /> Close</> : <><Unlock className="h-3.5 w-3.5" /> Open</>}
                    </button>
                  )}
                  <div className="ml-auto flex">
                    {(f.status === "open" || f.status === "closed") && (
                      <a href={`/register/form?slug=${f.slug}`} target="_blank" rel="noreferrer" className="btn-icon h-8 w-8" title="View public form" aria-label="View public form"><ExternalLink className="h-4 w-4" /></a>
                    )}
                    <button className="btn-icon h-8 w-8" title="Duplicate" aria-label="Duplicate form" onClick={() => duplicate(f)}><Copy className="h-4 w-4" /></button>
                    <button className="btn-icon h-8 w-8 hover:bg-red-50 hover:text-red-600" title="Delete" aria-label="Delete form" onClick={() => remove(f)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={picker} onClose={() => setPicker(false)} title="Start a new form" size="lg">
        <p className="mb-4 text-sm text-ink/60">Pick a template — you can change every question afterwards.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {FORM_TEMPLATES.map((t) => (
            <Link
              key={t.key}
              href={`/admin/forms/edit?template=${t.key}`}
              className="group rounded-2xl border border-ink/10 p-4 transition hover:border-forest-400 hover:bg-forest-50"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-100 text-forest-700 group-hover:bg-volt group-hover:text-ink"><ClipboardList className="h-4 w-4" /></span>
                <span className="font-bold">{t.name}</span>
              </div>
              <p className="mt-2 text-sm text-ink/60">{t.description}</p>
              <p className="mt-2 text-xs font-medium text-ink/40">{t.fields().filter((x) => x.type !== "heading").length} questions</p>
            </Link>
          ))}
        </div>
      </Modal>
    </>
  );
}
