"use client";
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";

export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className="input pr-12" />
      <button
        type="button"
        onClick={() => setShow(!show)}
        className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-ink/45 hover:text-ink"
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function AuthHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <p className="eyebrow text-forest-600">{eyebrow}</p>
      <h1 className="mt-2 font-display text-[2.1rem] font-bold leading-[1.05] tracking-tight sm:text-[2.5rem]">{title}</h1>
      {children && <p className="mt-3 text-ink/60">{children}</p>}
    </div>
  );
}

/** Only allow same-site relative paths as post-login destinations. */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/^\/(login|signup|forgot-password|reset-password)/.test(next)) return null;
  return next;
}

/**
 * Once a user is signed in and their profile has loaded, send them on:
 * `next` if provided, otherwise staff → /admin, members → /account.
 */
export function useRedirectWhenSignedIn(next: string | null, enabled = true) {
  const { loading, user, profile, isStaff } = useAuth();
  const router = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (!enabled || loading || !user || done.current) return;
    const go = (staff: boolean) => {
      if (done.current) return;
      done.current = true;
      router.replace(next ?? (staff ? "/admin" : "/account"));
    };
    if (profile && profile.id === user.id) {
      go(isStaff);
      return;
    }
    const t = setTimeout(() => go(false), 3000); // profile slow/missing: fall back
    return () => clearTimeout(t);
  }, [enabled, loading, user, profile, isStaff, next, router]);
  return { checking: loading, signedIn: !!user };
}
