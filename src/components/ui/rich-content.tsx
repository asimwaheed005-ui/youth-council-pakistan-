"use client";
import { useEffect, useState } from "react";
import { cn, sanitizeHtml } from "@/lib/utils";

/** Renders stored HTML (blog posts, event reports) after DOMPurify sanitization. */
export function RichContent({ html, className }: { html: string; className?: string }) {
  const [clean, setClean] = useState("");
  useEffect(() => setClean(sanitizeHtml(html)), [html]);
  return <div className={cn("prose-ycp", className)} dangerouslySetInnerHTML={{ __html: clean }} />;
}
