"use client";
import { useMemo, useState, type FormEvent } from "react";
import { EyeOff, MapPin, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, initials } from "@/lib/utils";
import type { TeamMember } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field, ImageField, Toggle } from "@/components/ui/fields";

type Group = TeamMember["team_group"];
type Draft = Omit<TeamMember, "id">;
const GROUPS: { key: Group; label: string; note: string }[] = [
  { key: "leadership", label: "Leadership", note: "Founder, president and top office holders" },
  { key: "executive", label: "Executive members", note: "The executive committee" },
  { key: "advisor", label: "Advisors", note: "Senior advisors and patrons" },
  { key: "representative", label: "Representatives", note: "University and district heads" },
];
const blank = (group: Group = "executive"): Draft => ({ name: "", position: "", team_group: group, region: "", photo: null, bio: "", sort_order: 0, is_published: true });

export default function TeamPage() {
  return (
    <RequireAccess area="team">
      <Team />
    </RequireAccess>
  );
}

function Team() {
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);

  const team = useAsync(async () => {
    const { data, error } = await supabase.from("team_members").select("*").order("sort_order").order("name");
    if (error) throw error;
    return (data ?? []) as TeamMember[];
  }, []);

  const grouped = useMemo(() => GROUPS.map((g) => ({ ...g, members: (team.data ?? []).filter((m) => m.team_group === g.key) })), [team.data]);

  function startNew(group: Group) {
    const inGroup = (team.data ?? []).filter((m) => m.team_group === group);
    setEditing({ id: null, draft: { ...blank(group), sort_order: inGroup.length ? Math.max(...inGroup.map((m) => m.sort_order)) + 1 : 0 } });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    if (!d.name.trim() || !d.position.trim()) return toast("Name and position are required.", "error");
    setSaving(true);
    const payload = { ...d, name: d.name.trim(), position: d.position.trim(), region: d.region?.trim() || null, bio: d.bio?.trim() || null, sort_order: Number.isFinite(d.sort_order) ? d.sort_order : 0 };
    const res = editing.id ? await supabase.from("team_members").update(payload).eq("id", editing.id) : await supabase.from("team_members").insert(payload);
    setSaving(false);
    if (res.error) return toast(errorMessage(res.error), "error");
    toast(editing.id ? "Profile updated." : "Team member added.");
    setEditing(null);
    team.reload();
  }

  async function remove(m: TeamMember) {
    if (!(await confirm({ title: `Remove ${m.name}?`, message: "Their profile will be deleted from the website. To hide it temporarily, unpublish instead.", confirmLabel: "Delete", danger: true }))) return;
    const { error } = await supabase.from("team_members").delete().eq("id", m.id);
    if (error) return toast(errorMessage(error), "error");
    team.setData((d) => (d ?? []).filter((x) => x.id !== m.id));
    toast("Team member removed.");
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, [k]: v } } : e));

  return (
    <>
      <AdminPageHeader
        title="Team & leadership"
        description="People shown on the Leadership page, grouped by role. Lower sort numbers appear first."
        actions={<button className="btn btn-primary" onClick={() => startNew("executive")}><Plus className="h-4 w-4" /> Add person</button>}
      />
      {team.error ? (
        <ErrorState message={team.error} onRetry={team.reload} />
      ) : team.loading ? (
        <LoadingBlock />
      ) : !team.data?.length ? (
        <EmptyState icon={<UsersRound className="h-6 w-6" />} title="No team members yet" action={<button className="btn btn-primary" onClick={() => startNew("leadership")}><Plus className="h-4 w-4" /> Add person</button>} />
      ) : (
        <div className="space-y-8">
          {grouped.map((g) => (
            <section key={g.key}>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{g.label} <span className="text-sm font-medium text-ink/40">{g.members.length}</span></h2>
                  <p className="text-xs text-ink/50">{g.note}</p>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => startNew(g.key)}><Plus className="h-3.5 w-3.5" /> Add</button>
              </div>
              {g.members.length ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {g.members.map((m) => (
                    <article key={m.id} className={cn("card flex gap-4 p-4", !m.is_published && "opacity-60")}>
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-forest-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {m.photo ? <img src={m.photo} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center font-display text-lg font-bold text-forest-700">{initials(m.name)}</span>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{m.name}</p>
                        <p className="truncate text-sm text-ink/60">{m.position}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink/45">
                          {m.region && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{m.region}</span>}
                          <span>#{m.sort_order}</span>
                          {!m.is_published && <span className="badge bg-ink/[0.06] text-ink/55"><EyeOff className="h-3 w-3" />Hidden</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <button className="btn-icon h-8 w-8" aria-label={`Edit ${m.name}`} onClick={() => setEditing({ id: m.id, draft: { name: m.name, position: m.position, team_group: m.team_group, region: m.region ?? "", photo: m.photo, bio: m.bio ?? "", sort_order: m.sort_order, is_published: m.is_published } })}><Pencil className="h-4 w-4" /></button>
                        <button className="btn-icon h-8 w-8 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${m.name}`} onClick={() => remove(m)}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-ink/15 p-5 text-center text-sm text-ink/45">Nobody in this group yet.</p>
              )}
            </section>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Edit profile" : "Add team member"} size="lg">
        {editing && (
          <form onSubmit={save} className="grid gap-5 sm:grid-cols-[200px_1fr]">
            <ImageField label="Photo" folder="marketing" value={editing.draft.photo} onChange={(v) => set("photo", v)} aspect="aspect-square" />
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name" htmlFor="tm-name" required><input id="tm-name" className="input" required value={editing.draft.name} onChange={(e) => set("name", e.target.value)} /></Field>
                <Field label="Position" htmlFor="tm-pos" required><input id="tm-pos" className="input" required value={editing.draft.position} onChange={(e) => set("position", e.target.value)} placeholder="e.g. General Secretary" /></Field>
                <Field label="Group" htmlFor="tm-group">
                  <select id="tm-group" className="input" value={editing.draft.team_group} onChange={(e) => set("team_group", e.target.value as Group)}>
                    {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
                  </select>
                </Field>
                <Field label="Region / city" htmlFor="tm-region" help="Optional"><input id="tm-region" className="input" value={editing.draft.region ?? ""} onChange={(e) => set("region", e.target.value)} /></Field>
              </div>
              <Field label="Short bio" htmlFor="tm-bio" help="One or two sentences."><textarea id="tm-bio" className="input" rows={3} value={editing.draft.bio ?? ""} onChange={(e) => set("bio", e.target.value)} /></Field>
              <div className="grid gap-3 sm:grid-cols-[120px_1fr] sm:items-end">
                <Field label="Sort order" htmlFor="tm-sort"><input id="tm-sort" type="number" className="input" value={editing.draft.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} /></Field>
                <div className="rounded-2xl bg-paper p-3"><Toggle checked={editing.draft.is_published} onChange={(v) => set("is_published", v)} label="Show on website" /></div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button>
                <button className="btn btn-primary" disabled={saving}>{saving && <Spinner className="h-4 w-4" />} Save</button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
