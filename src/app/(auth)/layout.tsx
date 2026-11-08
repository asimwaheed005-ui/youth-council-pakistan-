import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-forest-950 text-white lg:flex lg:flex-col">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/leadership.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/70 to-forest-950/30" />
        <div className="bg-grid pointer-events-none absolute inset-0 text-white opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
        <div className="relative flex flex-1 flex-col justify-between p-10 xl:p-14">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.png" alt="" className="h-12 w-12 rounded-full ring-2 ring-white/20" />
            <span className="font-display text-lg font-bold leading-[0.95]">
              Youth Council
              <span className="block text-[0.7rem] font-semibold uppercase tracking-[0.28em] text-volt">Pakistan</span>
            </span>
          </Link>
          <div>
            <p className="eyebrow text-volt">A generation connected by purpose</p>
            <p className="mt-4 max-w-lg font-display text-[clamp(2.4rem,4vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.035em]">
              Young voices.<br />Bold ideas.<br /><span className="text-volt">A better Pakistan.</span>
            </p>
            <div className="mt-10 flex flex-wrap gap-3 text-sm text-white/70">
              {["Leadership", "Climate action", "Youth diplomacy", "Research"].map((t) => (
                <span key={t} className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 backdrop-blur">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Form panel */}
      <div className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-10">
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.png" alt="" className="h-10 w-10 rounded-full" />
            <span className="font-display font-bold">YCP</span>
          </Link>
          <Link href="/" className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-ink/55 hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Back to website
          </Link>
        </div>
        <main className="flex flex-1 items-center justify-center px-5 pb-16 pt-4 sm:px-10">
          <div className="w-full max-w-md animate-fade-up">{children}</div>
        </main>
      </div>
    </div>
  );
}
