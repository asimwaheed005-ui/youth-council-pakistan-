"use client";
import { useMemo, useState, type FormEvent } from "react";
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { errorMessage, slugify } from "@/lib/utils";
import type { BlogCategory } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field } from "@/components/ui/fields";

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export default function CategoriesPage() {
  return (
    <RequireAccess area="categories">
      <CategoriesInner />
    </RequireAccess>
  );
}

function CategoriesInner() {
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState<BlogCategory | "new" | null>(null);

  const data = useAsync(async () => {
    const [cats, posts] = await Promise.all([
      supabase.from("blog_categories").select("*").order("name"),
      supabase.from("blog_posts").select("category_id,status"),
    ]);
    if (cats.error) throw cats.error;
    if (posts.error) throw posts.error;
    const counts: Record<string, { total: number; published: number }> = {};
    for (const p of (posts.data ?? []) as { category_id: string | null; status: string }[]) {
      const key = p.category_id ?? "none";
      counts[key] ??= { total: 0, published: 0 };
      counts[key].total++;
      if (p.status === "published") counts[key].published++;
    }
    return { categories: (cats.data ?? []) as BlogCategory[], counts };
  }, []);

  const uncategorised = data.data?.counts.none?.total ?? 0;

  async function remove(c: BlogCategory) {
    const n = data.data?.counts[c.id]?.total ?? 0;
    const ok = await confirm({
      title: `Delete “${c.name}”?`,
      message: n ? `${n} post${n === 1 ? "" : "s"} in this category will become uncategorised. The posts themselves are not deleted.` : "This category has no posts.",
      confirmLabel: "Delete category",
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.from("blog_categories").delete().eq("id", c.id);
    if (error) return toast(errorMessage(error), "error");
    toast("Category deleted.");
    data.reload();
  }

  return (
    <>
      <AdminPageHeader
        title="Categories"
        description="Organise blog posts into topics readers can browse."
        actions={<button className="btn btn-primary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> New category</button>}
      />
      {data.loading && !data.data ? (
        <LoadingBlock />
      ) : data.error ? (
        <ErrorState message={data.error} onRetry={data.reload} />
      ) : !data.data?.categories.length ? (
        <EmptyState icon={<FolderTree className="h-6 w-6" />} title="No categories yet" text="Create topics such as Climate, Leadership or News." action={<button className="btn btn-primary" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> New category</button>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.data.categories.map((c) => {
              const n = data.data!.counts[c.id];
              return (
                <div key={c.id} className="card card-pad flex min-w-0 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold">{c.name}</h2>
                      <p className="truncate font-mono text-xs text-ink/45">/blog?category={c.slug}</p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-forest-50 text-forest-700"><FolderTree className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-3 line-clamp-2 flex-1 text-sm text-ink/60">{c.description || <span className="italic text-ink/35">No description</span>}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-ink/[0.06] pt-4">
                    <span className="text-sm"><strong>{n?.total ?? 0}</strong> <span className="text-ink/50">posts · {n?.published ?? 0} live</span></span>
                    <div className="flex gap-1">
                      <button className="btn-icon" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></button>
                      <button className="btn-icon hover:!text-red-600" aria-label={`Delete ${c.name}`} onClick={() => remove(c)}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {uncategorised > 0 && <p className="mt-4 text-sm text-ink/50">{uncategorised} post{uncategorised === 1 ? " is" : "s are"} uncategorised.</p>}
        </>
      )}
      <CategoryModal
        target={editing}
        existing={data.data?.categories ?? []}
        onClose={() => setEditing(null)}
        onSaved={(msg) => {
          toast(msg);
          setEditing(null);
          data.reload();
        }}
      />
    </>
  );
}

function CategoryModal({ target, existing, onClose, onSaved }: { target: BlogCategory | "new" | null; existing: BlogCategory[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const isNew = target === "new";
  const cat = target && target !== "new" ? target : null;
  const key = cat?.id ?? (isNew ? "new" : "none");
  return target ? <CategoryForm key={key} cat={cat} existing={existing} onClose={onClose} onSaved={onSaved} /> : null;
}

function CategoryForm({ cat, existing, onClose, onSaved }: { cat: BlogCategory | null; existing: BlogCategory[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const [name, setName] = useState(cat?.name ?? "");
  const [slug, setSlug] = useState(cat?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!cat);
  const [description, setDescription] = useState(cat?.description ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slugTaken = useMemo(() => existing.some((c) => c.slug === slug && c.id !== cat?.id), [existing, slug, cat?.id]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const s = slug || slugify(name);
    if (!name.trim()) return setError("Name is required.");
    if (!SLUG_RE.test(s)) return setError("Slug must use lowercase letters, numbers and hyphens.");
    if (slugTaken) return setError("Another category already uses this slug.");
    setBusy(true);
    setError(null);
    const payload = { name: name.trim(), slug: s, description: description.trim() || null };
    const { error: err } = cat ? await supabase.from("blog_categories").update(payload).eq("id", cat.id) : await supabase.from("blog_categories").insert(payload);
    setBusy(false);
    if (err) return setError(errorMessage(err));
    onSaved(cat ? "Category updated." : "Category created.");
  }

  return (
    <Modal open onClose={onClose} title={cat ? "Edit category" : "New category"}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" required>
          <input
            className="input"
            autoFocus
            value={name}
            maxLength={80}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            placeholder="Climate action"
          />
        </Field>
        <Field label="Slug" required error={slugTaken ? "Already in use." : null} help="Used in the blog filter URL.">
          <input
            className="input font-mono text-sm"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
            }}
          />
        </Field>
        <Field label="Description">
          <textarea className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What kind of stories live here?" />
        </Field>
        {error && <ErrorState message={error} />}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />}{cat ? "Save changes" : "Create category"}</button>
        </div>
      </form>
    </Modal>
  );
}
