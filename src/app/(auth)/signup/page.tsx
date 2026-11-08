"use client";
import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useDocumentTitle } from "@/lib/hooks";
import { errorMessage } from "@/lib/utils";
import { Field } from "@/components/ui/fields";
import { ErrorState, LoadingBlock, Spinner } from "@/components/ui/feedback";
import { AuthHeading, PasswordInput, safeNext, useRedirectWhenSignedIn } from "@/components/auth/auth-ui";

export default function SignupPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Signup />
    </Suspense>
  );
}

function Signup() {
  useDocumentTitle("Create an account");
  const next = safeNext(useSearchParams().get("next"));
  const { checking, signedIn } = useRedirectWhenSignedIn(next);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}${next ?? "/account"}` },
    });
    setBusy(false);
    if (error) {
      setError(/already registered/i.test(error.message) ? "An account with this email already exists. Try signing in instead." : errorMessage(error));
      return;
    }
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setError("An account with this email already exists. Try signing in or reset your password.");
      return;
    }
    if (!data.session) setConfirmSent(true);
    // With a session, the redirect hook sends the user on.
  }

  if (confirmSent) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-volt"><MailCheck className="h-8 w-8 text-forest-800" /></div>
        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">Check your email</h1>
        <p className="mt-3 text-ink/65">
          We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account, then sign in.
        </p>
        <p className="mt-6 text-sm text-ink/50">Didn&apos;t get it? Check your spam folder, or wait a minute and try again.</p>
        <Link href="/login" className="btn btn-primary mt-8">Go to sign in <ArrowRight className="h-4 w-4" /></Link>
      </div>
    );
  }

  if (checking || signedIn) return <LoadingBlock label={signedIn ? "Setting up your account…" : "Loading…"} />;

  return (
    <>
      <AuthHeading eyebrow="Join the community" title="Create your account">
        Apply to programs and events faster, and track every application in one place.
      </AuthHeading>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Full name" htmlFor="name">
          <input id="name" className="input" required maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" className="input" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password" help="At least 8 characters.">
          <PasswordInput id="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 text-sm text-ink/70">
          <input type="checkbox" className="check mt-0.5" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>I agree to the <Link href="/terms" className="link-underline">terms</Link> and <Link href="/privacy" className="link-underline">privacy notice</Link>.</span>
        </label>
        {error && <ErrorState message={error} />}
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : null} {busy ? "Creating account…" : "Create account"} {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
      <p className="mt-8 text-center text-sm text-ink/60">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-forest-700 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
