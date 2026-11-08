import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  // content
  draft: "bg-ink/[0.06] text-ink/70",
  in_review: "bg-amber-100 text-amber-800",
  published: "bg-forest-100 text-forest-800",
  archived: "bg-ink/[0.06] text-ink/45",
  // forms
  open: "bg-forest-100 text-forest-800",
  closed: "bg-red-50 text-red-700",
  // submissions
  submitted: "bg-sky-100 text-sky-800",
  under_review: "bg-amber-100 text-amber-800",
  approved: "bg-forest-100 text-forest-800",
  rejected: "bg-red-50 text-red-700",
  waitlisted: "bg-violet-100 text-violet-800",
  // messages / subscribers
  new: "bg-volt text-ink",
  read: "bg-ink/[0.06] text-ink/70",
  replied: "bg-forest-100 text-forest-800",
  subscribed: "bg-forest-100 text-forest-800",
  unsubscribed: "bg-ink/[0.06] text-ink/45",
  // generic
  active: "bg-forest-100 text-forest-800",
  inactive: "bg-ink/[0.06] text-ink/45",
};

export const statusLabel = (s: string) => s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("badge", STYLES[status] ?? "bg-ink/5 text-ink/70", className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {statusLabel(status)}
    </span>
  );
}
