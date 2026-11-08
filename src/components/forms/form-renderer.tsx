"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Copy, Lock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { cn, errorMessage, formatDateTime } from "@/lib/utils";
import type { FormField, YcpForm } from "@/lib/types";
import { ErrorState, Spinner } from "@/components/ui/feedback";

type Values = Record<string, string | string[] | boolean>;

export function formAvailability(form: Pick<YcpForm, "status" | "opens_at" | "closes_at">) {
  const now = Date.now();
  if (form.status !== "open") return { open: false, reason: "This form is closed and no longer accepting responses." };
  if (form.opens_at && new Date(form.opens_at).getTime() > now) return { open: false, reason: `Opens on ${formatDateTime(form.opens_at)}.` };
  if (form.closes_at && new Date(form.closes_at).getTime() < now) return { open: false, reason: "The deadline for this form has passed." };
  return { open: true, reason: "" };
}

function FieldInput({ field, value, onChange, disabled }: { field: FormField; value: Values[string] | undefined; onChange: (v: Values[string]) => void; disabled?: boolean }) {
  const id = `f-${field.id}`;
  const common = { id, name: field.id, required: field.required, disabled, placeholder: field.placeholder };
  switch (field.type) {
    case "textarea":
      return <textarea {...common} className="input" rows={4} maxLength={5000} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "select":
      return (
        <select {...common} className="input" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="" disabled>Select an option</option>
          {field.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    case "radio":
      return (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${id}-label`}>
          {field.options?.map((o) => (
            <label key={o} className={cn("chip cursor-pointer", value === o && "chip-active")}>
              <input type="radio" className="sr-only" name={field.id} value={o} checked={value === o} required={field.required} disabled={disabled} onChange={() => onChange(o)} />
              {o}
            </label>
          ))}
        </div>
      );
    case "checkboxes": {
      const list = Array.isArray(value) ? value : [];
      return (
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${id}-label`}>
          {field.options?.map((o) => {
            const on = list.includes(o);
            return (
              <label key={o} className={cn("chip cursor-pointer", on && "chip-active")}>
                <input type="checkbox" className="sr-only" checked={on} disabled={disabled} onChange={() => onChange(on ? list.filter((x) => x !== o) : [...list, o])} />
                {o}
              </label>
            );
          })}
        </div>
      );
    }
    case "consent":
      return (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-paper p-4 text-sm">
          <input type="checkbox" className="check mt-0.5" id={id} required={field.required} disabled={disabled} checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <span>{field.label}{field.required && <span className="text-red-600"> *</span>}</span>
        </label>
      );
    default:
      return (
        <input
          {...common}
          className="input"
          type={field.type === "tel" ? "tel" : field.type}
          maxLength={field.type === "text" ? 500 : undefined}
          autoComplete={field.type === "email" ? "email" : field.type === "tel" ? "tel" : /name/i.test(field.label) ? "name" : undefined}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

/**
 * Renders a registration form definition. In `preview` mode nothing is submitted.
 * Submissions go through the `submit_form` RPC, which re-validates everything server-side.
 */
export function FormRenderer({ form, preview = false, className }: { form: YcpForm; preview?: boolean; className?: string }) {
  const { user, profile } = useAuth();
  const [values, setValues] = useState<Values>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [spotsLeft, setSpotsLeft] = useState<number | null>(null);
  const availability = preview ? { open: true, reason: "" } : formAvailability(form);
  const needsLogin = !preview && form.requires_login && !user;

  useEffect(() => {
    if (preview || !form.capacity) return;
    supabase.rpc("form_spots_left", { p_form_id: form.id }).then(({ data }) => setSpotsLeft(typeof data === "number" ? data : null));
  }, [form.id, form.capacity, preview]);

  // Prefill name/email for signed-in members.
  useEffect(() => {
    if (!profile || preview) return;
    setValues((v) => {
      const next = { ...v };
      for (const f of form.fields) {
        if (f.type === "email" && !next[f.id]) next[f.id] = profile.email;
        else if (f.type === "text" && /full name|^name$/i.test(f.label) && !next[f.id] && profile.full_name) next[f.id] = profile.full_name;
        else if (f.type === "tel" && !next[f.id] && profile.phone) next[f.id] = profile.phone;
      }
      return next;
    });
  }, [profile, form.fields, preview]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (preview) return;
    const missingGroup = form.fields.find((f) => f.required && f.type === "checkboxes" && !(Array.isArray(values[f.id]) && (values[f.id] as string[]).length));
    if (missingGroup) {
      setError(`Please choose at least one option for “${missingGroup.label}”.`);
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc("submit_form", { p_form_id: form.id, p_data: values });
    setBusy(false);
    if (rpcError) setError(errorMessage(rpcError));
    else {
      setReference(data as string);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (reference) {
    return (
      <div className={cn("card card-pad text-center sm:p-10", className)} role="status">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-volt"><CheckCircle2 className="h-8 w-8 text-forest-800" /></div>
        <h2 className="mt-5 display-md">Application received</h2>
        <p className="mx-auto mt-3 max-w-md text-ink/70">{form.success_message || "Thank you! We have received your response."}</p>
        <div className="mx-auto mt-6 inline-flex items-center gap-3 rounded-2xl bg-paper px-5 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink/50">Reference</span>
          <code className="font-mono text-lg font-bold">{reference}</code>
          <button className="btn-icon h-8 w-8" aria-label="Copy reference" onClick={() => navigator.clipboard?.writeText(reference)}><Copy className="h-4 w-4" /></button>
        </div>
        <p className="mt-4 text-sm text-ink/55">
          {user ? <>Track its status any time from <Link className="link-underline" href="/account">your account</Link>.</> : <>Keep this reference for your records. <Link className="link-underline" href="/signup">Create an account</Link> to track future applications.</>}
        </p>
      </div>
    );
  }

  const sections = form.fields;
  return (
    <form onSubmit={submit} className={cn("card card-pad sm:p-8", className)} noValidate={false}>
      {!availability.open && (
        <div className="mb-6 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-800">{availability.reason}</div>
      )}
      {spotsLeft !== null && availability.open && (
        <div className={cn("mb-6 rounded-2xl p-4 text-sm font-medium", spotsLeft > 0 ? "bg-forest-50 text-forest-800" : "bg-red-50 text-red-800")}>
          {spotsLeft > 0 ? `${spotsLeft} ${spotsLeft === 1 ? "place" : "places"} remaining` : "This form has reached capacity."}
        </div>
      )}
      {needsLogin && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-sky-50 p-4 text-sm text-sky-900">
          <Lock className="h-4 w-4" /> You need an account to submit this form.
          <Link href={`/login?next=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname + window.location.search : "/")}`} className="btn btn-sm btn-primary ml-auto">Sign in</Link>
        </div>
      )}
      <fieldset disabled={!availability.open || needsLogin || busy} className="space-y-6">
        {sections.map((field) =>
          field.type === "heading" ? (
            <div key={field.id} className="border-b border-ink/10 pb-2 pt-4 first:pt-0">
              <h3 className="text-xl font-bold">{field.label}</h3>
              {field.help && <p className="mt-1 text-sm text-ink/60">{field.help}</p>}
            </div>
          ) : field.type === "consent" ? (
            <div key={field.id}>
              <FieldInput field={field} value={values[field.id]} onChange={(v) => setValues((s) => ({ ...s, [field.id]: v }))} />
              {field.help && <p className="help">{field.help}</p>}
            </div>
          ) : (
            <div key={field.id}>
              <label className="label" id={`f-${field.id}-label`} htmlFor={`f-${field.id}`}>
                {field.label}
                {field.required && <span className="ml-0.5 text-red-600">*</span>}
              </label>
              <FieldInput field={field} value={values[field.id]} onChange={(v) => setValues((s) => ({ ...s, [field.id]: v }))} />
              {field.help && <p className="help">{field.help}</p>}
            </div>
          ),
        )}
      </fieldset>
      {error && <div className="mt-6"><ErrorState message={error} /></div>}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-ink/50">Fields marked <span className="text-red-600">*</span> are required. See our <Link href="/privacy" className="link-underline">privacy notice</Link>.</p>
        <button type="submit" className="btn btn-primary btn-lg" disabled={preview || busy || !availability.open || needsLogin || spotsLeft === 0}>
          {busy ? <Spinner className="h-4 w-4" /> : null}
          {preview ? "Submit (preview)" : busy ? "Submitting…" : "Submit application"}
          {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </div>
    </form>
  );
}
