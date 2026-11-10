"use client";
import { useMemo, useState, type FormEvent } from "react";
import { KeyRound, MailPlus, Search, ShieldCheck, Trash2, UserCheck, UserPlus, UserX, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync } from "@/lib/hooks";
import { ROLE_BADGE, ROLE_DESCRIPTIONS, ROLE_LABELS, ROLES } from "@/lib/roles";
import { cn, errorMessage, formatShortDate, initials, timeAgo } from "@/lib/utils";
import type { AppRole, Profile, RoleInvite } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, Notice, Spinner, useFeedback } from "@/components/ui/feedback";
import { Field } from "@/components/ui/fields";

export default function UsersPage() {
  return (
    <RequireAccess area="users">
      <UsersInner />
    </RequireAccess>
  );
}

function UsersInner() {
  const { profile: me, refreshProfile } = useAuth();
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<AppRole | "all" | "staff">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [passwordFor, setPasswordFor] = useState<Profile | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const users = useAsync(async () => {
    const { data, error } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Profile[];
  }, []);

  const invites = useAsync(async () => {
    const { data, error } = await supabase.from("role_invites").select("*").is("accepted_at", null).order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as RoleInvite[];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users.data ?? []).filter((u) => {
      if (roleFilter === "staff" ? u.role === "member" : roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "inactive" && u.is_active) return false;
      return !q || `${u.full_name ?? ""} ${u.email}`.toLowerCase().includes(q);
    });
  }, [users.data, query, roleFilter, statusFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const u of users.data ?? []) c[u.role] = (c[u.role] ?? 0) + 1;
    return c;
  }, [users.data]);

  async function changeRole(u: Profile, role: AppRole) {
    if (role === u.role) return;
    const ok = await confirm({
      title: role === "admin" ? `Make ${u.full_name ?? u.email} an administrator?` : `Change role to ${ROLE_LABELS[role]}?`,
      message: role === "admin"
        ? "Administrators have full access to every user, setting and record — including the ability to remove other admins."
        : `${u.full_name ?? u.email} will ${role === "member" ? "lose all staff access" : `get ${ROLE_LABELS[role]} permissions: ${ROLE_DESCRIPTIONS[role]}`}`,
      confirmLabel: "Change role",
      danger: role === "admin" || u.role === "admin",
    });
    if (!ok) return;
    setBusyId(u.id);
    const { error } = await supabase.from("profiles").update({ role }).eq("id", u.id);
    setBusyId(null);
    if (error) return toast(errorMessage(error), "error");
    users.setData((list) => (list ?? []).map((x) => (x.id === u.id ? { ...x, role } : x)));
    toast(`${u.full_name ?? u.email} is now ${ROLE_LABELS[role]}.`);
  }

  async function toggleActive(u: Profile) {
    const next = !u.is_active;
    const ok = await confirm({
      title: next ? `Reactivate ${u.full_name ?? u.email}?` : `Deactivate ${u.full_name ?? u.email}?`,
      message: next
        ? "They will regain the permissions of their role."
        : "They will immediately lose all staff permissions. They can still sign in but will see a suspended notice.",
      confirmLabel: next ? "Reactivate" : "Deactivate",
      danger: !next,
    });
    if (!ok) return;
    setBusyId(u.id);
    const { error } = await supabase.from("profiles").update({ is_active: next }).eq("id", u.id);
    setBusyId(null);
    if (error) return toast(errorMessage(error), "error");
    users.setData((list) => (list ?? []).map((x) => (x.id === u.id ? { ...x, is_active: next } : x)));
    toast(next ? "Account reactivated." : "Account deactivated.");
  }

  async function revokeInvite(inv: RoleInvite) {
    const ok = await confirm({ title: `Revoke invite for ${inv.email}?`, message: "If they sign up later they will join as a regular member.", confirmLabel: "Revoke", danger: true });
    if (!ok) return;
    const { error } = await supabase.from("role_invites").delete().eq("email", inv.email);
    if (error) return toast(errorMessage(error), "error");
    invites.setData((list) => (list ?? []).filter((x) => x.email !== inv.email));
    toast("Invite revoked.");
  }

  return (
    <>
      <AdminPageHeader
        title="Users & roles"
        description="Everyone with an account, and what they're allowed to do."
        actions={
          <>
            <button className="btn btn-outline" onClick={() => setInviteOpen(true)}><MailPlus className="h-4 w-4" /> Invite by email</button>
            <button className="btn btn-primary" onClick={() => setCreateOpen(true)}><UserPlus className="h-4 w-4" /> Create account</button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {ROLES.map((r) => (
          <button
            key={r}
            onClick={() => setRoleFilter(roleFilter === r ? "all" : r)}
            className={cn("card px-4 py-3 text-left transition hover:border-ink/20", roleFilter === r && "border-forest-500 ring-2 ring-forest-500/15")}
          >
            <span className={cn("badge", ROLE_BADGE[r])}>{ROLE_LABELS[r]}</span>
            <p className="mt-2 font-display text-2xl font-bold">{users.data ? counts[r] ?? 0 : "—"}</p>
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink/[0.06] p-4 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search users</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
            <input className="input pl-10" placeholder="Search by name or email…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <select className="input sm:w-48" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)} aria-label="Filter by role">
            <option value="all">All roles</option>
            <option value="staff">All staff</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
          <select className="input sm:w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} aria-label="Filter by status">
            <option value="all">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
        </div>

        {users.loading && !users.data ? (
          <LoadingBlock />
        ) : users.error ? (
          <div className="p-5"><ErrorState message={users.error} onRetry={users.reload} /></div>
        ) : !filtered.length ? (
          <div className="p-5"><EmptyState icon={<Users className="h-6 w-6" />} title="No users match" text="Try a different search or filter." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-ycp min-w-[760px]">
              <thead>
                <tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th className="text-right">Access</th></tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const self = u.id === me?.id;
                  return (
                    <tr key={u.id} className={cn(!u.is_active && "opacity-60")}>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-forest-700 text-xs font-bold text-volt">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {u.avatar_url ? <img src={u.avatar_url} alt="" className="h-full w-full object-cover" /> : initials(u.full_name ?? u.email)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{u.full_name || "—"} {self && <span className="badge ml-1 bg-volt px-2 py-0 text-[0.65rem] text-ink">You</span>}</p>
                            <p className="truncate text-xs text-ink/50">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        {self ? (
                          <span className={cn("badge", ROLE_BADGE[u.role])}><ShieldCheck className="h-3 w-3" />{ROLE_LABELS[u.role]}</span>
                        ) : (
                          <select
                            className="input w-48 py-1.5 text-sm"
                            value={u.role}
                            disabled={busyId === u.id}
                            onChange={(e) => changeRole(u, e.target.value as AppRole)}
                            aria-label={`Role for ${u.email}`}
                          >
                            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                          </select>
                        )}
                      </td>
                      <td>
                        <span className={cn("badge", u.is_active ? "bg-forest-100 text-forest-800" : "bg-red-50 text-red-700")}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />{u.is_active ? "Active" : "Deactivated"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-ink/60" title={u.created_at}>{formatShortDate(u.created_at)}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button className="btn btn-sm btn-outline" onClick={() => setPasswordFor(u)} title="Set a new password">
                            <KeyRound className="h-3.5 w-3.5" /> Password
                          </button>
                          {self ? (
                            <span className="text-xs text-ink/40">Can&apos;t change yourself</span>
                          ) : (
                            <button className={cn("btn btn-sm", u.is_active ? "btn-outline" : "btn-primary")} disabled={busyId === u.id} onClick={() => toggleActive(u)}>
                              {busyId === u.id ? <Spinner className="h-3.5 w-3.5" /> : u.is_active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                              {u.is_active ? "Deactivate" : "Reactivate"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="border-b border-ink/[0.06] px-6 py-4">
            <h2 className="text-base font-bold">Pending invites</h2>
            <p className="text-xs text-ink/50">The role is applied automatically when they sign up with this email.</p>
          </div>
          {invites.loading && !invites.data ? (
            <LoadingBlock className="py-10" />
          ) : invites.error ? (
            <div className="p-5"><ErrorState message={invites.error} onRetry={invites.reload} /></div>
          ) : !invites.data?.length ? (
            <p className="px-6 py-10 text-center text-sm text-ink/50">No pending invites.</p>
          ) : (
            <ul className="divide-y divide-ink/[0.06]">
              {invites.data.map((inv) => (
                <li key={inv.email} className="flex items-center gap-3 px-6 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{inv.email}</p>
                    <p className="text-xs text-ink/50">Invited {timeAgo(inv.created_at)}</p>
                  </div>
                  <span className={cn("badge", ROLE_BADGE[inv.role])}>{ROLE_LABELS[inv.role]}</span>
                  <button className="btn-icon" aria-label={`Revoke invite for ${inv.email}`} onClick={() => revokeInvite(inv)}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card card-pad">
          <h2 className="text-base font-bold">What each role can do</h2>
          <ul className="mt-4 space-y-3">
            {ROLES.map((r) => (
              <li key={r} className="flex items-start gap-3">
                <span className={cn("badge mt-0.5 shrink-0", ROLE_BADGE[r])}>{ROLE_LABELS[r]}</span>
                <span className="text-sm text-ink/65">{ROLE_DESCRIPTIONS[r]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        existing={users.data ?? []}
        onDone={async (msg) => {
          toast(msg);
          setInviteOpen(false);
          await Promise.all([users.reload(), invites.reload()]);
          await refreshProfile();
        }}
      />

      <CreateUserModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onDone={async (msg) => {
          toast(msg);
          setCreateOpen(false);
          await users.reload();
        }}
      />

      <PasswordModal
        user={passwordFor}
        onClose={() => setPasswordFor(null)}
        onDone={(msg) => {
          toast(msg);
          setPasswordFor(null);
        }}
      />
    </>
  );
}

function CreateUserModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AppRole>("blog_manager");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    setError(null);
    const { error: rpcErr } = await supabase.rpc("admin_create_user", {
      p_email: clean,
      p_password: password,
      p_full_name: fullName.trim() || null,
      p_role: role,
    });
    setBusy(false);
    if (rpcErr) return setError(errorMessage(rpcErr));
    onDone(`Account created for ${clean} as ${ROLE_LABELS[role]}. Share the password with them securely.`);
    setFullName("");
    setEmail("");
    setPassword("");
  }

  return (
    <Modal open={open} onClose={onClose} title="Create an account">
      <form onSubmit={submit} className="space-y-5">
        <Field label="Full name" htmlFor="create-name">
          <input id="create-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Ayesha Khan" autoFocus />
        </Field>
        <Field label="Email address" required htmlFor="create-email">
          <input id="create-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@youthcouncil.pk" required autoComplete="off" />
        </Field>
        <Field label="Password" required htmlFor="create-password" help="At least 8 characters. They can change it later from their account page.">
          <input id="create-password" type="text" className="input font-mono" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
        </Field>
        <Field label="Role" required>
          <div className="grid gap-2">
            {ROLES.map((r) => (
              <label key={r} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition", role === r ? "border-forest-500 bg-forest-50" : "border-ink/10 hover:border-ink/25")}>
                <input type="radio" name="create-role" className="check mt-1" checked={role === r} onChange={() => setRole(r)} />
                <span>
                  <span className="block text-sm font-semibold">{ROLE_LABELS[r]}</span>
                  <span className="block text-xs text-ink/55">{ROLE_DESCRIPTIONS[r]}</span>
                </span>
              </label>
            ))}
          </div>
        </Field>
        <Notice>The account is active immediately — no confirmation email. They sign in at <strong>/login</strong> with this email and password.</Notice>
        {error && <ErrorState message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Create account</button>
        </div>
      </form>
    </Modal>
  );
}

function PasswordModal({ user, onClose, onDone }: { user: Profile | null; onClose: () => void; onDone: (msg: string) => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    setError(null);
    const { error: rpcErr } = await supabase.rpc("admin_set_password", { p_user_id: user.id, p_password: password });
    setBusy(false);
    if (rpcErr) return setError(errorMessage(rpcErr));
    setPassword("");
    onDone(`Password updated for ${user.email}.`);
  }

  return (
    <Modal open={!!user} onClose={() => { setPassword(""); setError(null); onClose(); }} title={`Set password${user ? ` for ${user.email}` : ""}`}>
      <form onSubmit={submit} className="space-y-5">
        <Field label="New password" required htmlFor="set-password" help="At least 8 characters.">
          <input id="set-password" type="text" className="input font-mono" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" autoFocus />
        </Field>
        {error && <ErrorState message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Save password</button>
        </div>
      </form>
    </Modal>
  );
}

function InviteModal({ open, onClose, existing, onDone }: { open: boolean; onClose: () => void; existing: Profile[]; onDone: (msg: string) => void }) {
  const { profile } = useAuth();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AppRole>("blog_manager");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return setError("Enter a valid email address.");
    setBusy(true);
    setError(null);
    try {
      const { error: invErr } = await supabase.from("role_invites").upsert({ email: clean, role, invited_by: profile?.id ?? null, accepted_at: null }, { onConflict: "email" });
      if (invErr) throw invErr;
      const match = existing.find((u) => u.email.toLowerCase() === clean);
      if (match) {
        const { error: upErr } = await supabase.from("profiles").update({ role }).eq("id", match.id);
        if (upErr) throw upErr;
        await supabase.from("role_invites").update({ accepted_at: new Date().toISOString() }).eq("email", clean);
        onDone(`${clean} already had an account — they are now ${ROLE_LABELS[role]}.`);
      } else {
        onDone(`Invite saved. ${clean} becomes ${ROLE_LABELS[role]} when they sign up.`);
      }
      setEmail("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Invite a staff member">
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email address" required htmlFor="invite-email">
          <input id="invite-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@youthcouncil.pk" required autoFocus />
        </Field>
        <Field label="Role" required>
          <div className="grid gap-2">
            {ROLES.filter((r) => r !== "member").map((r) => (
              <label key={r} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition", role === r ? "border-forest-500 bg-forest-50" : "border-ink/10 hover:border-ink/25")}>
                <input type="radio" name="invite-role" className="check mt-1" checked={role === r} onChange={() => setRole(r)} />
                <span>
                  <span className="block text-sm font-semibold">{ROLE_LABELS[r]}</span>
                  <span className="block text-xs text-ink/55">{ROLE_DESCRIPTIONS[r]}</span>
                </span>
              </label>
            ))}
          </div>
        </Field>
        <Notice>
          Public sign-up is turned off, so this only applies to people who already have an account. To add someone new, use <strong>Create account</strong> instead.
        </Notice>
        {error && <ErrorState message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Save invite</button>
        </div>
      </form>
    </Modal>
  );
}
