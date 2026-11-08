"use client";
import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useDocumentTitle } from "@/lib/hooks";
import { errorMessage } from "@/lib/utils";
import { Field } from "@/components/ui/fields";
import { ErrorState, LoadingBlock, Spinner } from "@/components/ui/feedback";
import { AuthHeading, PasswordInput, safeNext, useRedirectWhenSignedIn } from "@/components/auth/auth-ui";

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Login />
    </Suspense>
  );
}

function Login() {
  useDocumentTitle("Sign in");
  const next = safeNext(useSearchParams().get("next"));
  const { checking, signedIn } = useRedirectWhenSignedIn(next);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      setError(
        /invalid login credentials/i.test(error.message)
          ? "That email and password don't match. Check them and try again."
          : /email not confirmed/i.test(error.message)
            ? "Please confirm your email address first — check your inbox for the confirmation link."
            : errorMessage(error),
      );
    }
    // On success the redirect hook takes over once the profile loads.
  }

  if (checking || (signedIn && !error)) return <LoadingBlock label={signedIn ? "Signing you in…" : "Loading…"} />;

  return (
    <>
      <AuthHeading eyebrow="Welcome back" title="Sign in to YCP">
        Members track their applications here. Staff use the same sign-in for the dashboard.
      </AuthHeading>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" className="input" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        <Field
          label={
            <span className="flex items-center justify-between">
              Password
              <Link href="/forgot-password" className="text-xs font-semibold text-forest-700 hover:underline">Forgot password?</Link>
            </span>
          }
          htmlFor="password"
        >
          <PasswordInput id="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <ErrorState message={error} />}
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : null} {busy ? "Signing in…" : "Sign in"} {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
      <p className="mt-8 text-center text-sm text-ink/60">
        New to YCP?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-semibold text-forest-700 hover:underline">Create an account</Link>
      </p>
    </>
  );
}
