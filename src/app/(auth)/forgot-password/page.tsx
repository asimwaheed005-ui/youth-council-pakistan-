"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useDocumentTitle } from "@/lib/hooks";
import { errorMessage } from "@/lib/utils";
import { Field } from "@/components/ui/fields";
import { ErrorState, Spinner } from "@/components/ui/feedback";
import { AuthHeading } from "@/components/auth/auth-ui";

export default function ForgotPasswordPage() {
  useDocumentTitle("Reset your password");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) setError(errorMessage(error));
    else setSent(true);
  }

  if (sent) {
    return (
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-volt"><MailCheck className="h-8 w-8 text-forest-800" /></div>
        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">Check your inbox</h1>
        <p className="mt-3 text-ink/65">If an account exists for <strong>{email}</strong>, you&apos;ll receive a link to choose a new password.</p>
        <p className="mt-4 text-sm text-ink/50">Open the link in this same browser.</p>
        <Link href="/login" className="btn btn-outline mt-8"><ArrowLeft className="h-4 w-4" /> Back to sign in</Link>
      </div>
    );
  }

  return (
    <>
      <AuthHeading eyebrow="Account recovery" title="Forgot your password?">
        Enter the email you signed up with and we&apos;ll send you a reset link.
      </AuthHeading>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" className="input" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Field>
        {error && <ErrorState message={error} />}
        <button className="btn btn-primary btn-lg w-full" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : null} {busy ? "Sending…" : "Send reset link"} {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
      <p className="mt-8 text-center text-sm text-ink/60">
        Remembered it? <Link href="/login" className="font-semibold text-forest-700 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
