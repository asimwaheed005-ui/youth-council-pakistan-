"use client";
import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, HelpCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage } from "@/lib/utils";
import type { Faq } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field, Toggle } from "@/components/ui/fields";

type Draft = { question: string; answer: string; is_published: boolean };

export default function FaqsPage() {
  return (
    <RequireAccess area="faqs">
      <Faqs />
    </RequireAccess>
  );
}

function Faqs() {
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);

  const faqs = useAsync(async () => {
    const { data, error } = await supabase.from("faqs").select("*").order("sort_order").order("created_at");
    if (error) throw error;
    return (data ?? []) as Faq[];
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = { question: editing.draft.question.trim(), answer: editing.draft.answer.trim(), is_published: editing.draft.is_published };
    if (!d.question || !d.answer) return toast("Both a question and an answer are required.", "error");
    setSaving(true);
    const nextOrder = Math.max(-1, ...(faqs.data ?? []).map((f) => f.sort_order)) + 1;
    const res = editing.id
      ? await supabase.from("faqs").update(d).eq("id", editing.id)
      : await supabase.from("faqs").insert({ ...d, sort_order: nextOrder });
    setSaving(false);
    if (res.error) return toast(errorMessage(res.error), "error");
    toast(editing.id ? "FAQ updated." : "FAQ added.");
    setEditing(null);
    faqs.reload();
  }

  async function move(i: number, to: number) {
    const list = [...(faqs.data ?? [])];
    if (to < 0 || to >= list.length) return;
    [list[i], list[to]] = [list[to], list[i]];
    const renumbered = list.map((f, idx) => ({ ...f, sort_order: idx }));
    const changed = renumbered.filter((f) => (faqs.data ?? []).find((o) => o.id === f.id)?.sort_order !== f.sort_order);
    faqs.setData(renumbered);
    setReordering(true);
    const results = await Promise.all(changed.map((f) => supabase.from("faqs").update({ sort_order: f.sort_order }).eq("id", f.id)));
    setReordering(false);
    const failed = results.find((r) => r.error);
    if (failed) {
      toast(errorMessage(failed.error), "error");
      faqs.reload();
    }
  }

  async function togglePublished(f: Faq) {
    const { error } = await supabase.from("faqs").update({ is_published: !f.is_published }).eq("id", f.id);
    if (error) return toast(errorMessage(error), "error");
    faqs.setData((d) => (d ?? []).map((x) => (x.id === f.id ? { ...x, is_published: !f.is_published } : x)));
    toast(f.is_published ? "FAQ hidden from the website." : "FAQ published.");
  }

  async function remove(f: Faq) {
    if (!(await confirm({ title: "Delete this FAQ?", message: f.question, confirmLabel: "Delete", danger: true }))) return;
    const { error } = await supabase.from("faqs").delete().eq("id", f.id);
    if (error) return toast(errorMessage(error), "error");
    faqs.setData((d) => (d ?? []).filter((x) => x.id !== f.id));
    toast("FAQ deleted.");
  }

  const newFaq = () => setEditing({ id: null, draft: { question: "", answer: "", is_published: true } });

  return (
    <>
      <AdminPageHeader
        title="FAQs"
        description="Questions and answers shown on the public FAQ page, in this order."
        actions={<>{reordering && <Spinner className="h-4 w-4 text-forest-600" />}<button className="btn btn-primary" onClick={newFaq}><Plus className="h-4 w-4" /> Add FAQ</button></>}
      />
      {faqs.error ? (
        <ErrorState message={faqs.error} onRetry={faqs.reload} />
      ) : faqs.loading ? (
        <LoadingBlock />
      ) : !faqs.data?.length ? (
        <EmptyState icon={<HelpCircle className="h-6 w-6" />} title="No FAQs yet" text="Answer the questions people ask most often." action={<button className="btn btn-primary" onClick={newFaq}><Plus className="h-4 w-4" /> Add FAQ</button>} />
      ) : (
        <ol className="space-y-3">
          {faqs.data.map((f, i) => (
            <li key={f.id} className={cn("card flex gap-3 p-4 sm:p-5", !f.is_published && "opacity-60")}>
              <div className="flex shrink-0 flex-col items-center gap-1">
                <button className="btn-icon h-7 w-7" aria-label="Move up" disabled={i === 0 || reordering} onClick={() => move(i, i - 1)}><ArrowUp className="h-4 w-4" /></button>
                <span className="text-xs font-bold text-ink/35">{i + 1}</span>
                <button className="btn-icon h-7 w-7" aria-label="Move down" disabled={i === faqs.data!.length - 1 || reordering} onClick={() => move(i, i + 1)}><ArrowDown className="h-4 w-4" /></button>
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{f.question}</h3>
                <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-ink/65">{f.answer}</p>
                {!f.is_published && <span className="badge mt-2 bg-ink/[0.06] text-ink/55">Hidden</span>}
              </div>
              <div className="flex shrink-0 flex-col gap-1 sm:flex-row sm:items-start">
                <button className="btn-icon h-8 w-8" aria-label={f.is_published ? "Hide" : "Publish"} title={f.is_published ? "Hide" : "Publish"} onClick={() => togglePublished(f)}>{f.is_published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                <button className="btn-icon h-8 w-8" aria-label="Edit" onClick={() => setEditing({ id: f.id, draft: { question: f.question, answer: f.answer, is_published: f.is_published } })}><Pencil className="h-4 w-4" /></button>
                <button className="btn-icon h-8 w-8 hover:bg-red-50 hover:text-red-600" aria-label="Delete" onClick={() => remove(f)}><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit FAQ" : "New FAQ"}>
        {editing && (
          <form onSubmit={save} className="space-y-4">
            <Field label="Question" htmlFor="fq-q" required><input id="fq-q" className="input" required value={editing.draft.question} onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, question: e.target.value } })} autoFocus /></Field>
            <Field label="Answer" htmlFor="fq-a" required><textarea id="fq-a" className="input" rows={6} required value={editing.draft.answer} onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, answer: e.target.value } })} /></Field>
            <div className="rounded-2xl bg-paper p-4"><Toggle checked={editing.draft.is_published} onChange={(v) => setEditing({ ...editing, draft: { ...editing.draft, is_published: v } })} label="Published" description="Hidden FAQs stay here but don't appear on the website." /></div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />} Save</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
