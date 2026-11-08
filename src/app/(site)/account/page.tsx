"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Camera, ClipboardList, KeyRound, LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useAsync, useDocumentTitle } from "@/lib/hooks";
import { ROLE_BADGE, ROLE_LABELS } from "@/lib/roles";
import { cn, errorMessage, formatDate, initials, uploadMedia } from "@/lib/utils";
import type { FormSubmission, YcpForm } from "@/lib/types";
import { Field } from "@/components/ui/fields";
import { EmptyState, ErrorState, LoadingBlock, Spinner, useFeedback } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status";
import { PasswordInput } from "@/components/auth/auth-ui";

type Application = FormSubmission & { form: Pick<YcpForm, "title" | "slug" | "form_type"> | null };

const STATUS_HELP: Record<string, string> = {
  submitted: "Received — waiting for review",
  under_review: "Our team is reviewing it",
  approved: "Approved — check your email",
  rejected: "Not successful this time",
  waitlisted: "On the waitlist",
};

export default function AccountPage() {
  useDocumentTitle("My account");
  const { loading, user, profile, role, isStaff, signOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/account");
  }, [loading, user, router]);

  if (loading || !user) return <LoadingBlock label="Loading your account…" className="py-32" />;

  return (
    <>
      <section className="relative overflow-hidden bg-forest-900 text-white">
        <div className="bg-grid pointer-events-none absolute inset-0 text-white [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_60%)]" />
        <div className="container-x relative flex flex-col gap-6 pb-14 pt-12 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-5">
            <AvatarUpload />
            <div>
              <p className="eyebrow text-volt">My account</p>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">Hi, {profile?.full_name?.split(" ")[0] ?? "there"}.</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-white/60">
                <span>{user.email}</span>
                {role && <span className={cn("badge", ROLE_BADGE[role])}><ShieldCheck className="h-3 w-3" />{ROLE_LABELS[role]}</span>}
              </div>
            </div>
          </div>
          <button className="btn btn-outline-light self-start sm:self-auto" onClick={async () => { await signOut(); router.replace("/"); }}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </section>

      <section className="bg-paper py-12 sm:py-16">
        <div className="container-x grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-8">
            {isStaff && (
              <Link href="/admin" className="group flex items-center gap-4 rounded-3xl bg-volt p-6 transition hover:bg-volt-600">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-volt"><LayoutDashboard className="h-6 w-6" /></span>
                <span className="flex-1">
                  <span className="block font-display text-lg font-bold">Go to the staff dashboard</span>
                  <span className="block text-sm text-ink/70">Manage content and tools for your {role ? ROLE_LABELS[role] : ""} role.</span>
                </span>
                <ArrowUpRight className="h-5 w-5 transition group-hover:rotate-45" />
              </Link>
            )}
            <MyApplications userId={user.id} />
          </div>
          <div className="space-y-8">
            <ProfileForm />
            <PasswordForm />
          </div>
        </div>
      </section>
    </>
  );
}

function AvatarUpload() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useFeedback();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: File | undefined) {
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) return toast("Please choose an image file.", "error");
    setBusy(true);
    try {
      const url = await uploadMedia(file, `avatars/${user.id}`);
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
      if (error) throw error;
      await refreshProfile();
      toast("Profile photo updated.");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <button type="button" onClick={() => input.current?.click()} className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-forest-700 ring-4 ring-white/10 sm:h-24 sm:w-24" aria-label="Change profile photo">
      {profile?.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-volt">{initials(profile?.full_name ?? user?.email)}</span>
      )}
      <span className={cn("absolute inset-0 flex items-center justify-center bg-ink/55 transition", busy ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>
        {busy ? <Spinner className="text-white" /> : <Camera className="h-6 w-6 text-white" />}
      </span>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </button>
  );
}

function MyApplications({ userId }: { userId: string }) {
  const apps = useAsync(async () => {
    const { data, error } = await supabase
      .from("form_submissions")
      .select("*, form:forms(title,slug,form_type)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as Application[];
  }, [userId]);

  return (
    <div className="card card-pad sm:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-forest-600">Track progress</p>
          <h2 className="mt-1 text-2xl font-bold">My applications</h2>
        </div>
        <Link href="/register" className="btn btn-outline btn-sm">Find opportunities <ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </div>
      {apps.loading ? (
        <LoadingBlock />
      ) : apps.error ? (
        <ErrorState message={apps.error} onRetry={apps.reload} />
      ) : !apps.data?.length ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No applications yet"
          text="Applications you submit while signed in will show up here with their status."
          action={<Link href="/join" className="btn btn-primary">Apply for membership</Link>}
        />
      ) : (
        <ul className="divide-y divide-ink/[0.07]">
          {apps.data.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                {a.form ? (
                  <Link href={`/register/form?slug=${a.form.slug}`} className="font-bold hover:text-forest-700">{a.form.title}</Link>
                ) : (
                  <span className="font-bold">Form no longer available</span>
                )}
                <p className="mt-0.5 text-xs text-ink/50">
                  Submitted {formatDate(a.created_at)} · Ref <code className="font-mono font-semibold text-ink/70">{a.reference}</code>
                </p>
              </div>
              <div className="flex flex-col items-start gap-1 sm:items-end">
                <StatusBadge status={a.status} />
                <span className="text-xs text-ink/45">{STATUS_HELP[a.status]}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProfileForm() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useFeedback();
  const [form, setForm] = useState({ full_name: "", phone: "", city: "", bio: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) setForm({ full_name: profile.full_name ?? "", phone: profile.phone ?? "", city: profile.city ?? "", bio: profile.bio ?? "" });
  }, [profile]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: form.full_name.trim() || null, phone: form.phone.trim() || null, city: form.city.trim() || null, bio: form.bio.trim() || null })
      .eq("id", user.id);
    setBusy(false);
    if (error) setError(errorMessage(error));
    else {
      await refreshProfile();
      toast("Profile saved.");
    }
  }

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form onSubmit={save} className="card card-pad space-y-4 sm:p-8">
      <div className="flex items-center gap-2">
        <UserRound className="h-5 w-5 text-forest-600" />
        <h2 className="text-xl font-bold">Profile</h2>
      </div>
      <Field label="Full name" htmlFor="p-name" required>
        <input id="p-name" className="input" required maxLength={120} value={form.full_name} onChange={set("full_name")} />
      </Field>
      <Field label="Email" htmlFor="p-email" help="Contact us to change the email on your account.">
        <input id="p-email" className="input" value={profile?.email ?? user?.email ?? ""} disabled />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" htmlFor="p-phone">
          <input id="p-phone" type="tel" className="input" maxLength={40} value={form.phone} onChange={set("phone")} />
        </Field>
        <Field label="City" htmlFor="p-city">
          <input id="p-city" className="input" maxLength={80} value={form.city} onChange={set("city")} />
        </Field>
      </div>
      <Field label="About you" htmlFor="p-bio" help="Optional — a line or two about your interests.">
        <textarea id="p-bio" className="input" rows={3} maxLength={600} value={form.bio} onChange={set("bio")} />
      </Field>
      {error && <ErrorState message={error} />}
      <button className="btn btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Save profile</button>
    </form>
  );
}

function PasswordForm() {
  const { toast } = useFeedback();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(errorMessage(error));
    else {
      setPassword("");
      setConfirm("");
      toast("Password changed.");
    }
  }

  return (
    <form onSubmit={save} className="card card-pad space-y-4 sm:p-8">
      <div className="flex items-center gap-2">
        <KeyRound className="h-5 w-5 text-forest-600" />
        <h2 className="text-xl font-bold">Change password</h2>
      </div>
      <Field label="New password" htmlFor="np" help="At least 8 characters.">
        <PasswordInput id="np" minLength={8} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field label="Confirm new password" htmlFor="np2">
        <PasswordInput id="np2" minLength={8} required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      {error && <ErrorState message={error} />}
      <button className="btn btn-outline" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Update password</button>
    </form>
  );
}
