"use client";
import { useRef, useState, type ReactNode } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { cn, errorMessage, uploadMedia } from "@/lib/utils";
import { Spinner } from "./feedback";

export function Field({
  label,
  help,
  error,
  required,
  children,
  className,
  htmlFor,
}: {
  label?: ReactNode;
  help?: ReactNode;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-red-600">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1 text-xs font-medium text-red-600">{error}</p> : help ? <p className="help">{help}</p> : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {description && <span className="block text-xs text-ink/55">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition", checked ? "bg-forest-600" : "bg-ink/15")}
      >
        <span className={cn("inline-block h-5 w-5 transform rounded-full bg-white shadow transition", checked ? "translate-x-5.5" : "translate-x-0.5")} />
      </button>
    </label>
  );
}

/** Image picker: upload to Supabase storage or paste a URL. */
export function ImageField({
  value,
  onChange,
  folder = "uploads",
  label = "Image",
  help,
  aspect = "aspect-[16/9]",
}: {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  folder?: string;
  label?: string;
  help?: string;
  aspect?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await uploadMedia(file, folder));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Field label={label} help={help} error={error}>
      <div
        className={cn("group relative overflow-hidden rounded-2xl border border-dashed border-ink/20 bg-paper", aspect)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files[0]);
        }}
      >
        {value ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-ink/50 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
              <button type="button" className="btn btn-sm btn-volt" onClick={() => input.current?.click()}><Upload className="h-3.5 w-3.5" /> Replace</button>
              <button type="button" className="btn btn-sm btn-outline-light" onClick={() => onChange(null)}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-2 text-sm text-ink/55 transition hover:bg-forest-50 hover:text-forest-700">
            {busy ? <Spinner /> : <ImagePlus className="h-7 w-7" />}
            <span className="font-semibold">{busy ? "Uploading…" : "Upload or drop an image"}</span>
            <span className="text-xs">JPG, PNG, WebP · max 10 MB</span>
          </button>
        )}
        {busy && value && <div className="absolute inset-0 flex items-center justify-center bg-white/70"><Spinner /></div>}
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <input
        className="input mt-2 text-xs"
        placeholder="…or paste an image URL"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        aria-label={`${label} URL`}
      />
    </Field>
  );
}
