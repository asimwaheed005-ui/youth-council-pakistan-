"use client";
import { useEffect, useMemo, useState } from "react";
import { Archive, ArchiveRestore, CheckCheck, Inbox, Mail, MessageSquare, Phone, Reply, Search, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, formatDateTime, initials, timeAgo, truncate } from "@/lib/utils";
import type { ContactMessage } from "@/lib/types";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Modal, useFeedback } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status";

type Filter = "inbox" | "new" | "replied" | "archived";
type Status = ContactMessage["status"];

export default function MessagesPage() {
  return (
    <RequireAccess area="messages">
      <Messages />
    </RequireAccess>
  );
}

function useIsDesktop() {
  const [desktop, setDesktop] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

function Messages() {
  const { toast, confirm } = useFeedback();
  const desktop = useIsDesktop();
  const [filter, setFilter] = useState<Filter>("inbox");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const msgs = useAsync(async () => {
    const { data, error } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).range(0, 1999);
    if (error) throw error;
    return (data ?? []) as ContactMessage[];
  }, []);

  const counts = useMemo(() => {
    const all = msgs.data ?? [];
    return {
      inbox: all.filter((m) => m.status !== "archived").length,
      new: all.filter((m) => m.status === "new").length,
      replied: all.filter((m) => m.status === "replied").length,
      archived: all.filter((m) => m.status === "archived").length,
    };
  }, [msgs.data]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (msgs.data ?? []).filter((m) => {
      const inFilter = filter === "inbox" ? m.status !== "archived" : m.status === filter;
      return inFilter && (!q || `${m.name} ${m.email} ${m.subject ?? ""} ${m.message}`.toLowerCase().includes(q));
    });
  }, [msgs.data, filter, query]);

  const opened = (msgs.data ?? []).find((m) => m.id === openId);

  async function setStatus(m: ContactMessage, status: Status, quiet = false) {
    const { error } = await supabase.from("contact_messages").update({ status }).eq("id", m.id);
    if (error) {
      toast(errorMessage(error), "error");
      return;
    }
    msgs.setData((d) => (d ?? []).map((x) => (x.id === m.id ? { ...x, status } : x)));
    if (!quiet) toast(status === "archived" ? "Message archived." : status === "replied" ? "Marked as replied." : status === "read" ? "Moved back to inbox." : "Updated.");
  }

  function open(m: ContactMessage) {
    setOpenId(m.id);
    if (m.status === "new") void setStatus(m, "read", true);
  }

  async function reply(m: ContactMessage) {
    const subject = `Re: ${m.subject?.trim() || "Your message to Youth Council Pakistan"}`;
    const quoted = `\n\n---\nOn ${formatDateTime(m.created_at)}, ${m.name} wrote:\n${m.message.split("\n").map((l) => `> ${l}`).join("\n")}`;
    window.location.href = `mailto:${m.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Dear ${m.name.split(" ")[0]},\n\n${quoted}`)}`;
    if (m.status !== "replied" && (await confirm({ title: "Mark as replied?", message: "Once you've sent your reply from your email app, mark this message as replied to keep the inbox tidy.", confirmLabel: "Mark replied" }))) {
      void setStatus(m, "replied");
    }
  }

  async function remove(m: ContactMessage) {
    if (!(await confirm({ title: "Delete this message?", message: `From ${m.name} <${m.email}>. This cannot be undone.`, confirmLabel: "Delete", danger: true }))) return;
    const { error } = await supabase.from("contact_messages").delete().eq("id", m.id);
    if (error) return toast(errorMessage(error), "error");
    msgs.setData((d) => (d ?? []).filter((x) => x.id !== m.id));
    setOpenId(null);
    toast("Message deleted.");
  }

  const reader = opened && (
    <div>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-700 text-sm font-bold text-volt">{initials(opened.name)}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{opened.name}</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-ink/55">
            <a href={`mailto:${opened.email}`} className="flex items-center gap-1 hover:underline"><Mail className="h-3 w-3" />{opened.email}</a>
            {opened.phone && <a href={`tel:${opened.phone}`} className="flex items-center gap-1 hover:underline"><Phone className="h-3 w-3" />{opened.phone}</a>}
          </p>
        </div>
        <StatusBadge status={opened.status} />
      </div>
      <h2 className="mt-5 text-xl font-bold">{opened.subject || "(no subject)"}</h2>
      <p className="mt-1 text-xs text-ink/45">{formatDateTime(opened.created_at)} · {timeAgo(opened.created_at)}</p>
      <div className="mt-5 whitespace-pre-wrap break-words rounded-2xl bg-paper p-5 text-[0.95rem] leading-relaxed">{opened.message}</div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button className="btn btn-primary" onClick={() => reply(opened)}><Reply className="h-4 w-4" /> Reply by email</button>
        {opened.status !== "replied" && <button className="btn btn-outline" onClick={() => setStatus(opened, "replied")}><CheckCheck className="h-4 w-4" /> Mark replied</button>}
        {opened.status === "archived"
          ? <button className="btn btn-outline" onClick={() => setStatus(opened, "read")}><ArchiveRestore className="h-4 w-4" /> Unarchive</button>
          : <button className="btn btn-outline" onClick={() => { void setStatus(opened, "archived"); if (!desktop) setOpenId(null); }}><Archive className="h-4 w-4" /> Archive</button>}
        <button className="btn btn-ghost ml-auto text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => remove(opened)}><Trash2 className="h-4 w-4" /> Delete</button>
      </div>
    </div>
  );

  return (
    <>
      <AdminPageHeader title="Messages" description="Enquiries sent through the website's contact form." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {([["inbox", "Inbox"], ["new", "Unread"], ["replied", "Replied"], ["archived", "Archived"]] as const).map(([k, label]) => (
            <button key={k} className={cn("chip shrink-0", filter === k && "chip-active")} onClick={() => setFilter(k)}>
              {label} <span className="opacity-60">{counts[k]}</span>
            </button>
          ))}
        </div>
        <label className="relative block flex-1 sm:ml-auto sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input className="input pl-10" placeholder="Search messages…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search messages" />
        </label>
      </div>

      {msgs.error ? (
        <ErrorState message={msgs.error} onRetry={msgs.reload} />
      ) : msgs.loading ? (
        <LoadingBlock />
      ) : !list.length ? (
        <EmptyState icon={<Inbox className="h-6 w-6" />} title={filter === "new" ? "All caught up" : "No messages here"} text={query ? "Try a different search." : "Messages from the contact page land here."} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
          <ul className="card divide-y divide-ink/[0.06] overflow-hidden lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto">
            {list.map((m) => (
              <li key={m.id}>
                <button onClick={() => open(m)} className={cn("flex w-full gap-3 px-4 py-3.5 text-left transition hover:bg-forest-50/60", openId === m.id && "bg-forest-50")}>
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", m.status === "new" ? "bg-forest-500" : "bg-transparent")} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-sm", m.status === "new" ? "font-bold" : "font-medium")}>{m.name}</span>
                      <span className="shrink-0 text-[0.7rem] text-ink/45">{timeAgo(m.created_at)}</span>
                    </span>
                    <span className={cn("block truncate text-sm", m.status === "new" ? "font-semibold text-ink" : "text-ink/75")}>{m.subject || "(no subject)"}</span>
                    <span className="block truncate text-xs text-ink/50">{truncate(m.message, 90)}</span>
                  </span>
                  {m.status === "replied" && <CheckCheck className="mt-1 h-4 w-4 shrink-0 text-forest-500" />}
                </button>
              </li>
            ))}
          </ul>
          {desktop && (
            <div className="card card-pad hidden lg:block">
              {reader ?? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-ink/45">
                  <MessageSquare className="h-8 w-8" />
                  <p className="mt-2 text-sm">Select a message to read it.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!desktop && (
        <Modal open={!!opened} onClose={() => setOpenId(null)} title="Message" size="lg">
          {reader}
        </Modal>
      )}
    </>
  );
}
