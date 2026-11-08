"use client";
import { useState, type FormEvent } from "react";
import { ArrowRight, Megaphone, Pencil, Plus, Radio, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, formatDateTime, fromLocalInput, toLocalInput } from "@/lib/utils";
import type { Announcement } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field, Toggle } from "@/components/ui/fields";

type Draft = Omit<Announcement, "id" | "created_at">;
const blank = (): Draft => ({ message: "", link_url: "", link_label: "", tone: "highlight", is_active: true, starts_at: null, ends_at: null });

const TONES: { key: Announcement["tone"]; label: string; cls: string }[] = [
  { key: "highlight", label: "Highlight", cls: "bg-volt text-ink" },
  { key: "info", label: "Info", cls: "bg-ink text-white" },
  { key: "urgent", label: "Urgent", cls: "bg-red-600 text-white" },
];

function liveState(a: Announcement) {
  const now = Date.now();
  if (!a.is_active) return { label: "Off", cls: "bg-ink/[0.06] text-ink/50" };
  if (a.starts_at && new Date(a.starts_at).getTime() > now) return { label: "Scheduled", cls: "bg-sky-100 text-sky-800" };
  if (a.ends_at && new Date(a.ends_at).getTime() <= now) return { label: "Expired", cls: "bg-ink/[0.06] text-ink/50" };
  return { label: "Live", cls: "bg-forest-100 text-forest-800" };
}

function BarPreview({ a }: { a: Pick<Announcement, "message" | "link_url" | "link_label" | "tone"> }) {
  const tone = TONES.find((t) => t.key === a.tone)?.cls ?? TONES[0].cls;
  return (
    <div className={cn("relative rounded-xl text-sm", tone)}>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-10 py-2 text-center font-medium">
        <span>{a.message || "Your announcement text"}</span>
        {a.link_url && <span className="inline-flex items-center gap-1 font-bold underline underline-offset-4">{a.link_label || "Learn more"} <ArrowRight className="h-3.5 w-3.5" /></span>}
      </div>
      <X className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" />
    </div>
  );
}

export default function AnnouncementsPage() {
  return (
    <RequireAccess area="announcements">
      <Announcements />
    </RequireAccess>
  );
}

function Announcements() {
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);

  const items = useAsync(async () => {
    const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Announcement[];
  }, []);

  const showingId = (items.data ?? []).find((a) => liveState(a).label === "Live")?.id;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    if (!d.message.trim()) return toast("Write a message first.", "error");
    if (d.starts_at && d.ends_at && new Date(d.starts_at) >= new Date(d.ends_at)) return toast("The end time must be after the start time.", "error");
    setSaving(true);
    const payload = { ...d, message: d.message.trim(), link_url: d.link_url?.trim() || null, link_label: d.link_label?.trim() || null };
    const res = editing.id
      ? await supabase.from("announcements").update(payload).eq("id", editing.id).select().single()
      : await supabase.from("announcements").insert({ ...payload, created_by: user?.id ?? null }).select().single();
    setSaving(false);
    if (res.error) return toast(errorMessage(res.error), "error");
    toast(editing.id ? "Announcement updated." : "Announcement created.");
    setEditing(null);
    items.reload();
  }

  async function toggle(a: Announcement) {
    const { error } = await supabase.from("announcements").update({ is_active: !a.is_active }).eq("id", a.id);
    if (error) return toast(errorMessage(error), "error");
    items.setData((d) => (d ?? []).map((x) => (x.id === a.id ? { ...x, is_active: !a.is_active } : x)));
    toast(a.is_active ? "Announcement switched off." : "Announcement switched on.");
  }

  async function remove(a: Announcement) {
    if (!(await confirm({ title: "Delete this announcement?", message: a.message, confirmLabel: "Delete", danger: true }))) return;
    const { error } = await supabase.from("announcements").delete().eq("id", a.id);
    if (error) return toast(errorMessage(error), "error");
    items.setData((d) => (d ?? []).filter((x) => x.id !== a.id));
    toast("Announcement deleted.");
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, [k]: v } } : e));

  return (
    <>
      <AdminPageHeader
        title="Announcements"
        description="The slim bar across the top of every public page. The newest live announcement is shown."
        actions={<button className="btn btn-primary" onClick={() => setEditing({ id: null, draft: blank() })}><Plus className="h-4 w-4" /> New announcement</button>}
      />

      {items.error ? (
        <ErrorState message={items.error} onRetry={items.reload} />
      ) : items.loading ? (
        <LoadingBlock />
      ) : !items.data?.length ? (
        <EmptyState icon={<Megaphone className="h-6 w-6" />} title="No announcements" text="Promote open applications, upcoming events or important news." action={<button className="btn btn-primary" onClick={() => setEditing({ id: null, draft: blank() })}><Plus className="h-4 w-4" /> New announcement</button>} />
      ) : (
        <div className="space-y-3">
          {items.data.map((a) => {
            const st = liveState(a);
            return (
              <article key={a.id} className={cn("card p-4 sm:p-5", a.id === showingId && "ring-2 ring-volt-600")}>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className={cn("badge", st.cls)}>{st.label === "Live" && <Radio className="h-3 w-3" />}{st.label}</span>
                  {a.id === showingId && <span className="badge bg-ink text-volt">Showing on site now</span>}
                  <span className="text-xs text-ink/45">
                    {a.starts_at ? `From ${formatDateTime(a.starts_at)}` : "Starts immediately"} · {a.ends_at ? `until ${formatDateTime(a.ends_at)}` : "no end date"}
                  </span>
                  <div className="ml-auto flex items-center gap-1">
                    <button className="btn btn-ghost btn-sm" onClick={() => toggle(a)}>{a.is_active ? "Switch off" : "Switch on"}</button>
                    <button className="btn-icon h-8 w-8" aria-label="Edit" onClick={() => setEditing({ id: a.id, draft: { message: a.message, link_url: a.link_url ?? "", link_label: a.link_label ?? "", tone: a.tone, is_active: a.is_active, starts_at: a.starts_at, ends_at: a.ends_at } })}><Pencil className="h-4 w-4" /></button>
                    <button className="btn-icon h-8 w-8 hover:bg-red-50 hover:text-red-600" aria-label="Delete" onClick={() => remove(a)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                <BarPreview a={a} />
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit announcement" : "New announcement"} size="lg">
        {editing && (
          <form onSubmit={save} className="space-y-4">
            <div>
              <p className="eyebrow mb-2 text-ink/45">Preview</p>
              <BarPreview a={editing.draft} />
            </div>
            <Field label="Message" htmlFor="a-msg" required help={`${editing.draft.message.length}/280`}>
              <textarea id="a-msg" className="input min-h-0" rows={2} maxLength={280} required value={editing.draft.message} onChange={(e) => set("message", e.target.value)} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Link" htmlFor="a-url" help="Optional — e.g. /join or https://…"><input id="a-url" className="input" value={editing.draft.link_url ?? ""} onChange={(e) => set("link_url", e.target.value)} /></Field>
              <Field label="Link text" htmlFor="a-lbl"><input id="a-lbl" className="input" placeholder="Learn more" value={editing.draft.link_label ?? ""} onChange={(e) => set("link_label", e.target.value)} /></Field>
            </div>
            <Field label="Style">
              <div className="flex flex-wrap gap-2">
                {TONES.map((t) => (
                  <button key={t.key} type="button" onClick={() => set("tone", t.key)} className={cn("rounded-full px-4 py-2 text-sm font-semibold ring-offset-2 transition", t.cls, editing.draft.tone === t.key ? "ring-2 ring-forest-500" : "opacity-70 hover:opacity-100")}>{t.label}</button>
                ))}
              </div>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start showing" htmlFor="a-start" help="Empty = immediately"><input id="a-start" type="datetime-local" className="input" value={toLocalInput(editing.draft.starts_at)} onChange={(e) => set("starts_at", fromLocalInput(e.target.value))} /></Field>
              <Field label="Stop showing" htmlFor="a-end" help="Empty = until switched off"><input id="a-end" type="datetime-local" className="input" value={toLocalInput(editing.draft.ends_at)} onChange={(e) => set("ends_at", fromLocalInput(e.target.value))} /></Field>
            </div>
            <div className="rounded-2xl bg-paper p-4"><Toggle checked={editing.draft.is_active} onChange={(v) => set("is_active", v)} label="Active" description="Switch off to hide without deleting." /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />} Save</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
