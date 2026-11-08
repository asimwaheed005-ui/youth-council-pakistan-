"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Download, Inbox, Mail, Pencil, Phone, Search, Trash2, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync } from "@/lib/hooks";
import { cn, downloadCsv, errorMessage, formatDateTime, formatShortDate, timeAgo } from "@/lib/utils";
import type { FormField, FormSubmission, SubmissionStatus, YcpForm } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, Spinner, useFeedback } from "@/components/ui/feedback";
import { StatusBadge, statusLabel } from "@/components/ui/status";

const STATUSES: SubmissionStatus[] = ["submitted", "under_review", "approved", "rejected", "waitlisted"];
type FormLite = Pick<YcpForm, "id" | "title" | "slug" | "fields" | "status">;

export default function SubmissionsPage() {
  return (
    <RequireAccess area="submissions">
      <Suspense fallback={<LoadingBlock />}>
        <Submissions />
      </Suspense>
    </RequireAccess>
  );
}

function formatAnswer(field: FormField | undefined, value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (field?.type === "date" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatShortDate(value);
  return String(value);
}

function Submissions() {
  const params = useSearchParams();
  const router = useRouter();
  const formId = params.get("form") ?? "";
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const [status, setStatus] = useState<SubmissionStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const forms = useAsync(async () => {
    const { data, error } = await supabase.from("forms").select("id,title,slug,fields,status").order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as FormLite[];
  }, []);

  const subs = useAsync(async () => {
    let q = supabase.from("form_submissions").select("*").order("created_at", { ascending: false }).range(0, 4999);
    if (formId) q = q.eq("form_id", formId);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as FormSubmission[];
  }, [formId]);

  useEffect(() => setChecked(new Set()), [formId, status]);

  const formMap = useMemo(() => new Map((forms.data ?? []).map((f) => [f.id, f])), [forms.data]);
  const currentForm = formId ? formMap.get(formId) : undefined;

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: 0 };
    for (const s of subs.data ?? []) {
      c.all++;
      c[s.status] = (c[s.status] ?? 0) + 1;
    }
    return c;
  }, [subs.data]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (subs.data ?? []).filter(
      (s) => (status === "all" || s.status === status) && (!q || `${s.reference} ${s.name ?? ""} ${s.email ?? ""} ${s.phone ?? ""}`.toLowerCase().includes(q)),
    );
  }, [subs.data, status, query]);

  const patchLocal = (ids: string[], patch: Partial<FormSubmission>) =>
    subs.setData((d) => (d ?? []).map((s) => (ids.includes(s.id) ? { ...s, ...patch } : s)));

  async function setStatusFor(ids: string[], next: SubmissionStatus) {
    const patch = { status: next, reviewed_by: user?.id ?? null, reviewed_at: new Date().toISOString() };
    const { error } = await supabase.from("form_submissions").update(patch).in("id", ids);
    if (error) {
      toast(errorMessage(error), "error");
      return false;
    }
    patchLocal(ids, patch);
    toast(ids.length > 1 ? `${ids.length} submissions marked ${statusLabel(next).toLowerCase()}.` : `Marked ${statusLabel(next).toLowerCase()}.`);
    return true;
  }

  async function bulk(next: SubmissionStatus) {
    setBulkBusy(true);
    if (await setStatusFor([...checked], next)) setChecked(new Set());
    setBulkBusy(false);
  }

  async function remove(ids: string[]) {
    const ok = await confirm({
      title: ids.length > 1 ? `Delete ${ids.length} submissions?` : "Delete this submission?",
      message: "This cannot be undone. The applicant's answers will be permanently removed.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.from("form_submissions").delete().in("id", ids);
    if (error) return toast(errorMessage(error), "error");
    subs.setData((d) => (d ?? []).filter((s) => !ids.includes(s.id)));
    setChecked(new Set());
    setOpenId(null);
    toast(ids.length > 1 ? "Submissions deleted." : "Submission deleted.");
  }

  function exportCsv() {
    const rows = list;
    if (!rows.length) return toast("Nothing to export with the current filters.", "info");
    const base = ["Reference", "Status", "Submitted", "Name", "Email", "Phone"];
    if (currentForm) {
      const qs = currentForm.fields.filter((f) => f.type !== "heading");
      downloadCsv(
        `${currentForm.slug}-submissions-${new Date().toISOString().slice(0, 10)}.csv`,
        [...base, ...qs.map((f) => f.label), "Internal notes"],
        rows.map((s) => [s.reference, statusLabel(s.status), formatDateTime(s.created_at), s.name, s.email, s.phone, ...qs.map((f) => formatAnswer(f, s.data[f.id])), s.notes]),
      );
    } else {
      downloadCsv(
        `ycp-submissions-${new Date().toISOString().slice(0, 10)}.csv`,
        [...base, "Form", "Internal notes"],
        rows.map((s) => [s.reference, statusLabel(s.status), formatDateTime(s.created_at), s.name, s.email, s.phone, formMap.get(s.form_id)?.title ?? "", s.notes]),
      );
    }
    toast(`Exported ${rows.length} row${rows.length === 1 ? "" : "s"}.`);
  }

  const allChecked = list.length > 0 && list.every((s) => checked.has(s.id));
  const opened = openId ? (subs.data ?? []).find((s) => s.id === openId) : undefined;

  return (
    <>
      <AdminPageHeader
        title="Submissions"
        description={currentForm ? <>Responses to <strong className="text-ink/80">{currentForm.title}</strong></> : "Every application and registration across all forms."}
        actions={
          <>
            {currentForm && <Link href={`/admin/forms/edit?id=${currentForm.id}`} className="btn btn-outline"><Pencil className="h-4 w-4" /> Edit form</Link>}
            <button className="btn btn-primary" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</button>
          </>
        }
      />

      <div className="card mb-4 p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <select
            className="input lg:w-80"
            aria-label="Form"
            value={formId}
            onChange={(e) => router.replace(e.target.value ? `/admin/submissions?form=${e.target.value}` : "/admin/submissions")}
          >
            <option value="">All forms</option>
            {(forms.data ?? []).map((f) => <option key={f.id} value={f.id}>{f.title}{f.status !== "open" ? ` (${f.status})` : ""}</option>)}
          </select>
          <label className="relative block flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input className="input pl-10" placeholder="Search name, email, phone or reference…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search submissions" />
          </label>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={cn("chip shrink-0", status === s && "chip-active")}>
              {s === "all" ? "All" : statusLabel(s)} <span className="opacity-60">{counts[s] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {checked.size > 0 && (
        <div className="sticky top-16 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-xl">
          <span className="font-semibold">{checked.size} selected</span>
          <span className="mx-1 h-4 w-px bg-white/20" />
          {STATUSES.map((s) => (
            <button key={s} disabled={bulkBusy} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-white/20" onClick={() => bulk(s)}>{statusLabel(s)}</button>
          ))}
          <button disabled={bulkBusy} className="ml-auto rounded-full px-3 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20" onClick={() => remove([...checked])}>Delete</button>
          <button className="rounded-full px-3 py-1 text-xs text-white/60 hover:text-white" onClick={() => setChecked(new Set())}>Clear</button>
          {bulkBusy && <Spinner className="h-4 w-4" />}
        </div>
      )}

      {subs.error || forms.error ? (
        <ErrorState message={(subs.error || forms.error)!} onRetry={() => { subs.reload(); forms.reload(); }} />
      ) : subs.loading ? (
        <LoadingBlock />
      ) : !list.length ? (
        <EmptyState icon={<Inbox className="h-6 w-6" />} title={counts.all ? "No submissions match" : "No submissions yet"} text={counts.all ? "Try another status or search." : "When people submit an open form, their responses appear here."} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-ycp min-w-[760px]">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      className="check"
                      aria-label="Select all"
                      checked={allChecked}
                      onChange={() => setChecked(allChecked ? new Set() : new Set(list.map((s) => s.id)))}
                    />
                  </th>
                  <th>Applicant</th>
                  {!formId && <th>Form</th>}
                  <th>Reference</th>
                  <th>Submitted</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className={cn("cursor-pointer", checked.has(s.id) && "bg-forest-50/60")} onClick={() => setOpenId(s.id)}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="check"
                        aria-label={`Select ${s.reference}`}
                        checked={checked.has(s.id)}
                        onChange={() => setChecked((c) => { const n = new Set(c); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })}
                      />
                    </td>
                    <td>
                      <span className="block font-semibold">{s.name || <span className="text-ink/40">No name</span>}</span>
                      <span className="block text-xs text-ink/50">{s.email || "—"}</span>
                    </td>
                    {!formId && <td className="max-w-[14rem] truncate text-ink/70">{formMap.get(s.form_id)?.title ?? "—"}</td>}
                    <td className="font-mono text-xs">{s.reference}</td>
                    <td className="whitespace-nowrap text-ink/60" title={formatDateTime(s.created_at)}>{timeAgo(s.created_at)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <select
                        className="input w-auto py-1.5 pr-9 text-xs font-semibold"
                        value={s.status}
                        aria-label={`Status for ${s.reference}`}
                        onChange={(e) => setStatusFor([s.id], e.target.value as SubmissionStatus)}
                      >
                        {STATUSES.map((st) => <option key={st} value={st}>{statusLabel(st)}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-ink/[0.06] px-4 py-3 text-xs text-ink/50">{list.length} of {counts.all} submission{counts.all === 1 ? "" : "s"}</div>
        </div>
      )}

      {opened && (
        <SubmissionDetail
          key={opened.id}
          submission={opened}
          form={formMap.get(opened.form_id)}
          onClose={() => setOpenId(null)}
          onStatus={(s) => setStatusFor([opened.id], s)}
          onDelete={() => remove([opened.id])}
          onNotesSaved={(patch) => patchLocal([opened.id], patch)}
        />
      )}
    </>
  );
}

function SubmissionDetail({
  submission: s,
  form,
  onClose,
  onStatus,
  onDelete,
  onNotesSaved,
}: {
  submission: FormSubmission;
  form: FormLite | undefined;
  onClose: () => void;
  onStatus: (s: SubmissionStatus) => void;
  onDelete: () => void;
  onNotesSaved: (patch: Partial<FormSubmission>) => void;
}) {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [notes, setNotes] = useState(s.notes ?? "");
  const [saving, setSaving] = useState(false);
  const fields = form?.fields ?? [];
  const known = new Set(fields.map((f) => f.id));
  const extra = Object.entries(s.data).filter(([k]) => !known.has(k));

  async function saveNotes() {
    setSaving(true);
    const patch = { notes: notes.trim() || null, reviewed_by: user?.id ?? null, reviewed_at: new Date().toISOString() };
    const { error } = await supabase.from("form_submissions").update(patch).eq("id", s.id);
    setSaving(false);
    if (error) return toast(errorMessage(error), "error");
    onNotesSaved(patch);
    toast("Notes saved.");
  }

  return (
    <Modal open onClose={onClose} title={s.name || s.reference} size="lg">
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-paper p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-700 text-volt"><UserRound className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{s.name || "No name given"}</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-ink/55">
            {s.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{s.email}</span>}
            {s.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{s.phone}</span>}
          </p>
        </div>
        <select className="input w-auto py-2 pr-9 text-sm font-semibold" value={s.status} onChange={(e) => onStatus(e.target.value as SubmissionStatus)} aria-label="Status">
          {STATUSES.map((st) => <option key={st} value={st}>{statusLabel(st)}</option>)}
        </select>
      </div>
      <dl className="mb-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><dt className="text-xs text-ink/45">Reference</dt><dd className="font-mono font-semibold">{s.reference}</dd></div>
        <div><dt className="text-xs text-ink/45">Form</dt><dd className="truncate font-semibold">{form?.title ?? "—"}</dd></div>
        <div><dt className="text-xs text-ink/45">Submitted</dt><dd className="font-semibold">{formatDateTime(s.created_at)}</dd></div>
        <div><dt className="text-xs text-ink/45">Status</dt><dd><StatusBadge status={s.status} /></dd></div>
      </dl>

      <div className="space-y-1">
        {fields.map((f) =>
          f.type === "heading" ? (
            <h3 key={f.id} className="border-b border-ink/10 pb-1 pt-4 text-sm font-bold uppercase tracking-wider text-forest-700">{f.label}</h3>
          ) : (
            <div key={f.id} className="grid gap-1 border-b border-ink/[0.05] py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
              <dt className="text-sm text-ink/55">{f.label}</dt>
              <dd className="whitespace-pre-wrap break-words text-sm font-medium">{formatAnswer(f, s.data[f.id]) || <span className="text-ink/30">—</span>}</dd>
            </div>
          ),
        )}
        {extra.length > 0 && (
          <>
            <h3 className="border-b border-ink/10 pb-1 pt-4 text-sm font-bold uppercase tracking-wider text-ink/45">Answers to removed questions</h3>
            {extra.map(([k, v]) => (
              <div key={k} className="grid gap-1 border-b border-ink/[0.05] py-2.5 sm:grid-cols-[2fr_3fr] sm:gap-4">
                <dt className="font-mono text-xs text-ink/45">{k}</dt>
                <dd className="whitespace-pre-wrap break-words text-sm">{formatAnswer(undefined, v)}</dd>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="mt-6">
        <label className="label" htmlFor="sub-notes">Internal notes <span className="font-normal text-ink/45">— only staff can see these</span></label>
        <textarea id="sub-notes" className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Interview scheduled, documents verified, etc." />
        {s.reviewed_at && <p className="help">Last reviewed {timeAgo(s.reviewed_at)}</p>}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={saveNotes} disabled={saving || notes === (s.notes ?? "")}>{saving && <Spinner className="h-4 w-4" />} Save notes</button>
        {s.email && (
          <a className="btn btn-outline" href={`mailto:${s.email}?subject=${encodeURIComponent(`Your application ${s.reference}${form ? ` — ${form.title}` : ""}`)}`}>
            <Mail className="h-4 w-4" /> Email applicant
          </a>
        )}
        <button className="btn btn-ghost ml-auto text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onDelete}><Trash2 className="h-4 w-4" /> Delete</button>
      </div>
    </Modal>
  );
}
