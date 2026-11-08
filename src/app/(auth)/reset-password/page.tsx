"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, KeyRound } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useDocumentTitle } from "@/lib/hooks";
import { errorMessage } from "@/lib/utils";
import { Field } from "@/components/ui/fields";
import { ErrorState, LoadingBlock, Spinner } from "@/components/ui/feedback";
import { AuthHeading, PasswordInput } from "@/components/auth/auth-ui";

export default function ResetPasswordPage() {
  useDocumentTitle("Choose a new password");
  const { loading, user, isStaff } = useAuth();
  const router = useRouter();
  const [recovery, setRecovery] = useState(false);
  const [graceOver, setGraceOver] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    // Give the URL code exchange a moment before declaring the link invalid.
    const t = setTimeout(() => setGraceOver(true), 2500);
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(errorMessage(error));
    else setDone(true);
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-volt"><CheckCircle2 className="h-8 w-8 text-forest-800" /></div>
        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">Password updated</h1>
        <p className="mt-3 text-ink/65">You&apos;re all set. Use your new password next time you sign in.</p>
        <button className="btn btn-primary mt-8" onClick={() => router.replace(isStaff ? "/admin" : "/account")}>Continue <ArrowRight className="h-4 w-4" /></button>
      </div>
    );
  }

  if (!user && (loading || (!graceOver && !recovery))) return <LoadingBlock label="Verifying your reset link…" />;

  if (!user) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600"><KeyRound className="h-8 w-8" /></div>
        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">This link has expired</h1>
        <p className="mt-3 text-ink/65">Reset links work once, for a limited time, and must be opened in the browser where you requested them.</p>
        <Link href="/forgot-password" className="btn btn-primary mt-8">Request a new link <ArrowRight className="h-4 w-4" /></Link>
      </div>
    );
  }

  return (
    <>
      <AuthHeading eyebrow="Account recovery" title="Choose a new password">
        Signed in as <strong>{user.email}</strong>.
      </AuthHeading>
      <form onSubmit={submit} className="space-y-5">
        <Field label="New password" htmlFor="pw" help="At least 8 characters.">
          <PasswordInput id="pw" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </Field>
        <Field label="Confirm new password" htmlFor="pw2">
          <PasswordInput id="pw2" required minLength={8} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        {error && <ErrorState message={error} />}
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : null} {busy ? "Saving…" : "Update password"}
        </button>
      </form>
    </>
  );
}
