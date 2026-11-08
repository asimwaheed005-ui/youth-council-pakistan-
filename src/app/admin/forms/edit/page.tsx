"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import {
  AlignLeft, ArrowDown, ArrowUp, AtSign, Calendar, CheckSquare, ChevronDown, CircleDot, Copy, ExternalLink, Eye, GripVertical,
  Hash, Heading, ListChecks, Phone, Plus, Save, Settings2, ShieldCheck, Trash2, Type, X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { cn, errorMessage, fromLocalInput, slugify, toLocalInput } from "@/lib/utils";
import type { FieldType, FormField, YcpForm } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { ErrorState, LoadingBlock, Notice, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field, ImageField, Toggle } from "@/components/ui/fields";
import { StatusBadge } from "@/components/ui/status";
import { FormRenderer } from "@/components/forms/form-renderer";
import { CHOICE_TYPES, FIELD_TYPES, FORM_TEMPLATES, fieldTypeLabel, makeField } from "../templates";

type Draft = Pick<
  YcpForm,
  "title" | "slug" | "description" | "cover_image" | "form_type" | "event_id" | "fields" | "status" | "opens_at" | "closes_at" | "capacity" | "success_message" | "allow_multiple" | "requires_login"
>;

const TYPE_ICONS: Record<FieldType, typeof Type> = {
  text: Type, textarea: AlignLeft, email: AtSign, tel: Phone, number: Hash, date: Calendar,
  select: ChevronDown, radio: CircleDot, checkboxes: ListChecks, consent: CheckSquare, heading: Heading,
};

const emptyDraft = (): Draft => ({
  title: "", slug: "", description: "", cover_image: null, form_type: "general", event_id: null, fields: [],
  status: "draft", opens_at: null, closes_at: null, capacity: null, success_message: "", allow_multiple: false, requires_login: false,
});

export default function FormEditorPage() {
  return (
    <RequireAccess area="forms">
      <Suspense fallback={<LoadingBlock />}>
        <FormEditor />
      </Suspense>
    </RequireAccess>
  );
}

function FormEditor() {
  const params = useSearchParams();
  const id = params.get("id");
  const templateKey = params.get("template");
  const router = useRouter();
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saved, setSaved] = useState<string>(JSON.stringify(emptyDraft()));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [panel, setPanel] = useState<"settings" | "preview">("settings");
  const [events, setEvents] = useState<{ id: string; title: string }[]>([]);
  const [responseCount, setResponseCount] = useState(0);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const dirty = JSON.stringify(draft) !== saved;

  // Load record or template
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setLoadError(null);
      const ev = await supabase.from("events").select("id,title").order("created_at", { ascending: false });
      if (active && ev.data) setEvents(ev.data as { id: string; title: string }[]);
      if (id) {
        const { data, error } = await supabase.from("forms").select("*").eq("id", id).maybeSingle();
        if (!active) return;
        if (error || !data) {
          setLoadError(error ? errorMessage(error) : "This form could not be found.");
          setLoading(false);
          return;
        }
        const f = data as YcpForm;
        const d: Draft = {
          title: f.title, slug: f.slug, description: f.description ?? "", cover_image: f.cover_image, form_type: f.form_type,
          event_id: f.event_id, fields: f.fields ?? [], status: f.status, opens_at: f.opens_at, closes_at: f.closes_at,
          capacity: f.capacity, success_message: f.success_message ?? "", allow_multiple: f.allow_multiple, requires_login: f.requires_login,
        };
        setDraft(d);
        setSaved(JSON.stringify(d));
        setSlugTouched(true);
        const c = await supabase.from("form_submissions").select("id", { count: "exact", head: true }).eq("form_id", id);
        if (active) setResponseCount(c.count ?? 0);
      } else {
        const t = FORM_TEMPLATES.find((x) => x.key === templateKey) ?? FORM_TEMPLATES[0];
        const d: Draft = { ...emptyDraft(), title: t.title, slug: slugify(t.title), form_type: t.form_type, success_message: t.success_message, fields: t.fields() };
        setDraft(d);
        setSaved(JSON.stringify(emptyDraft()));
        setSlugTouched(false);
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, templateKey]);

  // Unsaved-changes guard for reloads / tab close
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setTitle = (title: string) => setDraft((d) => ({ ...d, title, slug: slugTouched ? d.slug : slugify(title) }));

  // ---- field operations
  const updateField = (fid: string, patch: Partial<FormField>) =>
    setDraft((d) => ({ ...d, fields: d.fields.map((f) => (f.id === fid ? { ...f, ...patch } : f)) }));
  const addField = (type: FieldType) => {
    const nf = makeField(type);
    setDraft((d) => {
      const idx = selected ? d.fields.findIndex((f) => f.id === selected) : -1;
      const fields = [...d.fields];
      fields.splice(idx >= 0 ? idx + 1 : fields.length, 0, nf);
      return { ...d, fields };
    });
    setSelected(nf.id);
    setTimeout(() => document.getElementById(`field-${nf.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };
  const moveField = (from: number, to: number) =>
    setDraft((d) => {
      if (to < 0 || to >= d.fields.length || from === to) return d;
      const fields = [...d.fields];
      const [item] = fields.splice(from, 1);
      fields.splice(to, 0, item);
      return { ...d, fields };
    });
  const duplicateField = (index: number) => {
    const src = draft.fields[index];
    const copy = { ...makeField(src.type, { ...src, label: `${src.label} (copy)` }), options: src.options ? [...src.options] : undefined };
    if (!copy.options) delete copy.options;
    setDraft((d) => {
      const fields = [...d.fields];
      fields.splice(index + 1, 0, copy);
      return { ...d, fields };
    });
    setSelected(copy.id);
  };
  const removeField = async (index: number) => {
    const f = draft.fields[index];
    if (id && responseCount > 0 && f.type !== "heading") {
      const ok = await confirm({
        title: `Remove “${f.label}”?`,
        message: "Existing responses keep their answers, but this question will no longer appear in the review screen or CSV export columns.",
        confirmLabel: "Remove question",
        danger: true,
      });
      if (!ok) return;
    }
    setDraft((d) => ({ ...d, fields: d.fields.filter((_, i) => i !== index) }));
  };
  const changeType = (fid: string, type: FieldType) =>
    setDraft((d) => ({
      ...d,
      fields: d.fields.map((f) => {
        if (f.id !== fid) return f;
        const next: FormField = { ...f, type };
        if (CHOICE_TYPES.includes(type)) next.options = f.options?.length ? f.options : ["Option 1", "Option 2"];
        else delete next.options;
        if (type === "heading") next.required = false;
        return next;
      }),
    }));

  // ---- validation
  const issues = useMemo(() => {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (!draft.title.trim()) errors.push("Give the form a title.");
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug)) errors.push("The URL slug may only contain lowercase letters, numbers and single hyphens.");
    const questions = draft.fields.filter((f) => f.type !== "heading");
    if (!questions.length) errors.push("Add at least one question.");
    for (const f of draft.fields) {
      if (!f.label.trim()) errors.push(`A ${fieldTypeLabel(f.type).toLowerCase()} field has no label.`);
      if (CHOICE_TYPES.includes(f.type)) {
        const opts = (f.options ?? []).map((o) => o.trim());
        if (!opts.length || opts.some((o) => !o)) errors.push(`“${f.label || "Untitled"}” has empty options.`);
        if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) errors.push(`“${f.label || "Untitled"}” has duplicate options.`);
      }
    }
    if (!draft.fields.some((f) => f.type === "email")) warnings.push("No email question — you won't be able to contact applicants or prevent duplicate entries (unless sign-in is required).");
    if (draft.opens_at && draft.closes_at && new Date(draft.opens_at) >= new Date(draft.closes_at)) errors.push("The closing date must be after the opening date.");
    if (draft.capacity !== null && (!Number.isInteger(draft.capacity) || draft.capacity < 1)) errors.push("Capacity must be a whole number above zero (or empty).");
    return { errors, warnings };
  }, [draft]);

  // ---- save
  const save = useCallback(async () => {
    if (saving) return;
    if (issues.errors.length) {
      toast(issues.errors[0], "error");
      return;
    }
    setSaving(true);
    const payload = {
      ...draft,
      title: draft.title.trim(),
      description: draft.description?.trim() || null,
      success_message: draft.success_message?.trim() || null,
      fields: draft.fields.map((f) => ({
        ...f,
        label: f.label.trim(),
        ...(f.options ? { options: f.options.map((o) => o.trim()) } : {}),
        ...(f.help?.trim() ? { help: f.help.trim() } : { help: undefined }),
        ...(f.placeholder?.trim() ? { placeholder: f.placeholder.trim() } : { placeholder: undefined }),
      })),
    };
    const res = id
      ? await supabase.from("forms").update(payload).eq("id", id).select("id").single()
      : await supabase.from("forms").insert({ ...payload, created_by: user?.id ?? null }).select("id").single();
    setSaving(false);
    if (res.error) {
      toast(errorMessage(res.error), "error");
      return;
    }
    setSaved(JSON.stringify(draft));
    toast(id ? "Form saved." : "Form created.");
    if (!id) router.replace(`/admin/forms/edit?id=${res.data.id}`);
  }, [saving, issues, draft, id, user, toast, router]);

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  async function leave() {
    if (dirty && !(await confirm({ title: "Discard unsaved changes?", message: "You have changes that haven't been saved.", confirmLabel: "Discard", danger: true }))) return;
    router.push("/admin/forms");
  }

  // ---- drag & drop
  const onDragStart = (i: number) => (e: DragEvent) => {
    setDragIndex(i);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(i));
  };
  const onDragOver = (i: number) => (e: DragEvent) => {
    if (dragIndex === null) return;
    e.preventDefault();
    setOverIndex(i);
  };
  const onDrop = (i: number) => (e: DragEvent) => {
    e.preventDefault();
    if (dragIndex !== null) moveField(dragIndex, i);
    setDragIndex(null);
    setOverIndex(null);
  };

  const previewForm: YcpForm = useMemo(
    () => ({ ...draft, id: id ?? "preview", created_by: null, created_at: "", updated_at: "" }),
    [draft, id],
  );

  if (loading) return <LoadingBlock label="Loading form…" />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
    <>
      <AdminPageHeader
        title={id ? draft.title || "Untitled form" : "New form"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={draft.status} />
            {id && <span>{responseCount} response{responseCount === 1 ? "" : "s"}</span>}
            {dirty ? <span className="font-semibold text-amber-700">Unsaved changes</span> : id ? <span>All changes saved</span> : null}
          </span>
        }
        actions={
          <>
            <button className="btn btn-ghost" onClick={leave}>← Forms</button>
            {id && (draft.status === "open" || draft.status === "closed") && (
              <a href={`/register/form?slug=${draft.slug}`} target="_blank" rel="noreferrer" className="btn btn-outline"><ExternalLink className="h-4 w-4" /> Public page</a>
            )}
            {id && <Link href={`/admin/submissions?form=${id}`} className="btn btn-outline">Submissions</Link>}
            <button className="btn btn-primary" onClick={save} disabled={saving} title="Save (Ctrl+S)">
              {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} {id ? "Save" : "Create form"}
            </button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* ---------------- Builder ---------------- */}
        <div className="min-w-0 space-y-4">
          <div className="card card-pad">
            <label className="label" htmlFor="form-title">Form title</label>
            <input id="form-title" className="input text-lg font-semibold" value={draft.title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Youth Leadership Summit 2026 — registration" />
            <label className="label mt-4" htmlFor="form-desc">Introduction</label>
            <textarea id="form-desc" className="input" rows={3} value={draft.description ?? ""} onChange={(e) => set("description", e.target.value)} placeholder="Shown above the form: who should apply, what to expect, deadlines…" />
          </div>

          {issues.warnings.map((w) => <Notice key={w} tone="warning">{w}</Notice>)}
          {id && responseCount > 0 && (
            <Notice>This form already has {responseCount} response{responseCount === 1 ? "" : "s"}. Editing labels is safe; answers stay linked to each question by its internal id.</Notice>
          )}

          <div className="card">
            <div className="flex items-center justify-between border-b border-ink/[0.07] px-5 py-4">
              <h2 className="font-bold">Questions <span className="ml-1 text-sm font-medium text-ink/45">{draft.fields.filter((f) => f.type !== "heading").length}</span></h2>
              <span className="hidden text-xs text-ink/45 sm:block">Drag <GripVertical className="inline h-3.5 w-3.5" /> to reorder</span>
            </div>
            <ol className="space-y-2 p-3 sm:p-4">
              {draft.fields.map((f, i) => {
                const Icon = TYPE_ICONS[f.type];
                const open = selected === f.id;
                return (
                  <li
                    key={f.id}
                    id={`field-${f.id}`}
                    onDragOver={onDragOver(i)}
                    onDrop={onDrop(i)}
                    onDragEnd={() => { setDragIndex(null); setOverIndex(null); }}
                    className={cn(
                      "rounded-2xl border bg-white transition",
                      open ? "border-forest-400 shadow-lg shadow-forest-900/5" : "border-ink/10 hover:border-ink/20",
                      f.type === "heading" && !open && "bg-paper",
                      dragIndex === i && "opacity-40",
                      overIndex === i && dragIndex !== null && dragIndex !== i && "ring-2 ring-volt-600",
                    )}
                  >
                    <div className="flex items-center gap-2 px-2 py-2 sm:px-3">
                      <span
                        draggable
                        onDragStart={onDragStart(i)}
                        className="hidden cursor-grab items-center text-ink/30 hover:text-ink/60 active:cursor-grabbing sm:flex"
                        aria-hidden
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                      <button type="button" onClick={() => setSelected(open ? null : f.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={open}>
                        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", f.type === "heading" ? "bg-ink text-volt" : "bg-forest-50 text-forest-700")}><Icon className="h-4 w-4" /></span>
                        <span className="min-w-0">
                          <span className={cn("block truncate text-sm font-semibold", f.type === "heading" && "font-display text-base")}>
                            {f.label || <span className="text-ink/40">Untitled</span>}
                            {f.required && f.type !== "heading" && <span className="ml-0.5 text-red-600">*</span>}
                          </span>
                          <span className="block text-xs text-ink/45">{fieldTypeLabel(f.type)}{f.options ? ` · ${f.options.length} options` : ""}</span>
                        </span>
                      </button>
                      <div className="flex shrink-0 items-center">
                        <button type="button" className="btn-icon h-8 w-8" aria-label="Move up" disabled={i === 0} onClick={() => moveField(i, i - 1)}><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" className="btn-icon h-8 w-8" aria-label="Move down" disabled={i === draft.fields.length - 1} onClick={() => moveField(i, i + 1)}><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" className="btn-icon hidden h-8 w-8 sm:inline-flex" aria-label="Duplicate" onClick={() => duplicateField(i)}><Copy className="h-4 w-4" /></button>
                        <button type="button" className="btn-icon h-8 w-8 hover:bg-red-50 hover:text-red-600" aria-label="Delete question" onClick={() => removeField(i)}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </div>
                    {open && <FieldEditor field={f} onChange={(patch) => updateField(f.id, patch)} onType={(t) => changeType(f.id, t)} onDuplicate={() => duplicateField(i)} />}
                  </li>
                );
              })}
              {!draft.fields.length && <li className="rounded-2xl border border-dashed border-ink/15 p-8 text-center text-sm text-ink/50">No questions yet — add one below.</li>}
            </ol>
            <div className="border-t border-ink/[0.07] p-4">
              <p className="eyebrow mb-3 text-ink/45">Add a question{selected ? " below the selected one" : ""}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {FIELD_TYPES.map((t) => {
                  const Icon = TYPE_ICONS[t.type];
                  return (
                    <button key={t.type} type="button" onClick={() => addField(t.type)} className="group flex items-center gap-2 rounded-xl border border-ink/10 px-3 py-2 text-left transition hover:border-forest-400 hover:bg-forest-50" title={t.hint}>
                      <Icon className="h-4 w-4 shrink-0 text-forest-600" />
                      <span className="truncate text-xs font-semibold">{t.label}</span>
                      <Plus className="ml-auto h-3.5 w-3.5 shrink-0 text-ink/25 group-hover:text-forest-600" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {issues.errors.length > 0 && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <p className="font-semibold">Fix before saving:</p>
              <ul className="mt-1 list-disc pl-5">{issues.errors.map((e) => <li key={e}>{e}</li>)}</ul>
            </div>
          )}
        </div>

        {/* ---------------- Settings / Preview ---------------- */}
        <div className="min-w-0">
          <div className="xl:sticky xl:top-20">
            <div className="mb-3 flex gap-1 rounded-full bg-white p-1 ring-1 ring-ink/10">
              <button className={cn("flex-1 rounded-full px-4 py-2 text-sm font-semibold transition", panel === "settings" ? "bg-ink text-white" : "text-ink/60 hover:text-ink")} onClick={() => setPanel("settings")}>
                <Settings2 className="mr-1.5 inline h-4 w-4" />Settings
              </button>
              <button className={cn("flex-1 rounded-full px-4 py-2 text-sm font-semibold transition", panel === "preview" ? "bg-ink text-white" : "text-ink/60 hover:text-ink")} onClick={() => setPanel("preview")}>
                <Eye className="mr-1.5 inline h-4 w-4" />Live preview
              </button>
            </div>
            {panel === "settings" ? (
              <div className="card card-pad space-y-5 xl:max-h-[calc(100vh-9rem)] xl:overflow-y-auto">
                <Field label="Status" help="Only “Open” forms accept responses. “Closed” stays visible with a closed notice.">
                  <div className="grid grid-cols-4 gap-1 rounded-2xl bg-paper p-1">
                    {(["draft", "open", "closed", "archived"] as const).map((s) => (
                      <button key={s} type="button" onClick={() => set("status", s)} className={cn("rounded-xl py-2 text-xs font-semibold capitalize transition", draft.status === s ? "bg-white shadow-sm ring-1 ring-ink/10" : "text-ink/55 hover:text-ink")}>{s}</button>
                    ))}
                  </div>
                </Field>
                <Field label="Public URL" htmlFor="form-slug" help={<>Shown at <span className="font-mono">/register/form?slug={draft.slug || "…"}</span></>}>
                  <input
                    id="form-slug"
                    className="input font-mono text-sm"
                    value={draft.slug}
                    onChange={(e) => { setSlugTouched(true); set("slug", slugify(e.target.value)); }}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Form type" htmlFor="form-type">
                    <select id="form-type" className="input" value={draft.form_type} onChange={(e) => set("form_type", e.target.value as Draft["form_type"])}>
                      <option value="general">General</option>
                      <option value="membership">Membership</option>
                      <option value="event">Event</option>
                      <option value="volunteer">Volunteer</option>
                      <option value="conference">Conference</option>
                    </select>
                  </Field>
                  <Field label="Capacity" htmlFor="form-cap" help="Empty = unlimited">
                    <input
                      id="form-cap"
                      type="number"
                      min={1}
                      className="input"
                      value={draft.capacity ?? ""}
                      onChange={(e) => set("capacity", e.target.value === "" ? null : Math.floor(Number(e.target.value)))}
                    />
                  </Field>
                </div>
                <Field label="Linked event" htmlFor="form-event" help="The form appears on that event's page while open.">
                  <select id="form-event" className="input" value={draft.event_id ?? ""} onChange={(e) => set("event_id", e.target.value || null)}>
                    <option value="">No linked event</option>
                    {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                  </select>
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Opens" htmlFor="form-opens" help="Optional">
                    <input id="form-opens" type="datetime-local" className="input" value={toLocalInput(draft.opens_at)} onChange={(e) => set("opens_at", fromLocalInput(e.target.value))} />
                  </Field>
                  <Field label="Closes" htmlFor="form-closes" help="Optional deadline">
                    <input id="form-closes" type="datetime-local" className="input" value={toLocalInput(draft.closes_at)} onChange={(e) => set("closes_at", fromLocalInput(e.target.value))} />
                  </Field>
                </div>
                <Field label="Confirmation message" htmlFor="form-success" help="Shown after someone submits, alongside their reference number.">
                  <textarea id="form-success" className="input" rows={3} value={draft.success_message ?? ""} onChange={(e) => set("success_message", e.target.value)} />
                </Field>
                <div className="space-y-4 rounded-2xl bg-paper p-4">
                  <Toggle checked={draft.requires_login} onChange={(v) => set("requires_login", v)} label="Require sign-in" description="Applicants must have a YCP account. Their submission is linked to it." />
                  <Toggle checked={draft.allow_multiple} onChange={(v) => set("allow_multiple", v)} label="Allow multiple responses per email" description="Off = one response per email address." />
                </div>
                <ImageField label="Cover image" folder="forms" value={draft.cover_image} onChange={(v) => set("cover_image", v)} />
                <p className="flex items-center gap-2 text-xs text-ink/45"><ShieldCheck className="h-3.5 w-3.5" /> Required fields, deadlines and capacity are enforced by the database, not just the browser.</p>
              </div>
            ) : (
              <div className="rounded-3xl bg-paper p-3 ring-1 ring-ink/10 xl:max-h-[calc(100vh-9rem)] xl:overflow-y-auto">
                <div className="mb-3 flex items-center justify-between px-2 pt-1">
                  <span className="eyebrow text-ink/45">Preview · nothing is submitted</span>
                  <StatusBadge status={draft.status} />
                </div>
                <div className="px-2 pb-3">
                  <h3 className="text-xl font-bold">{draft.title || "Untitled form"}</h3>
                  {draft.description && <p className="mt-1 whitespace-pre-line text-sm text-ink/65">{draft.description}</p>}
                </div>
                <FormRenderer key={draft.fields.map((f) => f.id).join("|")} form={previewForm} preview className="!p-5" />
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function FieldEditor({ field, onChange, onType, onDuplicate }: { field: FormField; onChange: (patch: Partial<FormField>) => void; onType: (t: FieldType) => void; onDuplicate: () => void }) {
  const [newOption, setNewOption] = useState("");
  const isChoice = CHOICE_TYPES.includes(field.type);
  const options = field.options ?? [];
  const setOptions = (opts: string[]) => onChange({ options: opts });
  const dupes = new Set(options.filter((o, i) => options.findIndex((x) => x.trim().toLowerCase() === o.trim().toLowerCase()) !== i).map((o) => o.trim().toLowerCase()));

  function addOption() {
    const v = newOption.trim();
    if (!v) return;
    setOptions([...options, v]);
    setNewOption("");
  }

  return (
    <div className="space-y-4 border-t border-ink/[0.07] p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_190px]">
        <Field label={field.type === "heading" ? "Section title" : field.type === "consent" ? "Consent statement" : "Question"} htmlFor={`lbl-${field.id}`}>
          {field.type === "consent" ? (
            <textarea id={`lbl-${field.id}`} className="input min-h-0" rows={2} value={field.label} onChange={(e) => onChange({ label: e.target.value })} />
          ) : (
            <input id={`lbl-${field.id}`} className="input" value={field.label} onChange={(e) => onChange({ label: e.target.value })} autoFocus />
          )}
        </Field>
        <Field label="Type" htmlFor={`type-${field.id}`}>
          <select id={`type-${field.id}`} className="input" value={field.type} onChange={(e) => onType(e.target.value as FieldType)}>
            {FIELD_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
          </select>
        </Field>
      </div>

      {isChoice && (
        <div>
          <p className="label">Options</p>
          <ul className="space-y-1.5">
            {options.map((o, i) => (
              <li key={i} className="flex items-center gap-1.5">
                <span className="w-5 text-center text-xs text-ink/35">{i + 1}</span>
                <input
                  className={cn("input py-2 text-sm", dupes.has(o.trim().toLowerCase()) && "border-red-400")}
                  value={o}
                  onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
                  aria-label={`Option ${i + 1}`}
                />
                <button type="button" className="btn-icon h-8 w-8 shrink-0" aria-label="Move option up" disabled={i === 0} onClick={() => { const n = [...options]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setOptions(n); }}><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" className="btn-icon h-8 w-8 shrink-0" aria-label="Move option down" disabled={i === options.length - 1} onClick={() => { const n = [...options]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setOptions(n); }}><ArrowDown className="h-3.5 w-3.5" /></button>
                <button type="button" className="btn-icon h-8 w-8 shrink-0 hover:bg-red-50 hover:text-red-600" aria-label="Remove option" disabled={options.length <= 1} onClick={() => setOptions(options.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
          {dupes.size > 0 && <p className="mt-1 text-xs font-medium text-red-600">Option labels must be unique.</p>}
          <div className="mt-2 flex gap-2">
            <input
              className="input py-2 text-sm"
              placeholder="Add an option and press Enter"
              value={newOption}
              onChange={(e) => setNewOption(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOption(); } }}
              aria-label="New option"
            />
            <button type="button" className="btn btn-outline btn-sm shrink-0" onClick={addOption}><Plus className="h-3.5 w-3.5" /> Add</button>
          </div>
        </div>
      )}

      {field.type !== "heading" && field.type !== "consent" && !isChoice && (
        <Field label="Placeholder" htmlFor={`ph-${field.id}`} help="Optional hint text inside the input.">
          <input id={`ph-${field.id}`} className="input" value={field.placeholder ?? ""} onChange={(e) => onChange({ placeholder: e.target.value })} />
        </Field>
      )}
      <Field label={field.type === "heading" ? "Section description" : "Help text"} htmlFor={`help-${field.id}`} help="Optional — shown under the question.">
        <input id={`help-${field.id}`} className="input" value={field.help ?? ""} onChange={(e) => onChange({ help: e.target.value })} />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {field.type !== "heading" ? (
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="check" checked={!!field.required} onChange={(e) => onChange({ required: e.target.checked })} /> Required
          </label>
        ) : <span />}
        <div className="flex items-center gap-3">
          <span className="font-mono text-[0.68rem] text-ink/35" title="Internal id — never changes">id: {field.id}</span>
          <button type="button" className="btn btn-ghost btn-sm sm:hidden" onClick={onDuplicate}><Copy className="h-3.5 w-3.5" /> Duplicate</button>
        </div>
      </div>
    </div>
  );
}
