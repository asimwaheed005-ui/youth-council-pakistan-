"use client";
import { useRef, useState } from "react";
import { Check, Copy, ExternalLink, FileText, Folder, Image as ImageIcon, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { supabase, MEDIA_BUCKET } from "@/lib/supabase";
import { useAsync } from "@/lib/hooks";
import { cn, errorMessage, formatShortDate, uploadMedia } from "@/lib/utils";
import { AdminPageHeader, RequireAccess } from "@/components/admin/shell";
import { EmptyState, ErrorState, LoadingBlock, Spinner, useFeedback } from "@/components/ui/feedback";

const FOLDERS = [
  { key: "blog", label: "Blog" },
  { key: "events", label: "Events" },
  { key: "forms", label: "Forms" },
  { key: "marketing", label: "Marketing" },
  { key: "uploads", label: "General uploads" },
  { key: "avatars", label: "Avatars" },
];

interface MediaFile {
  name: string;
  path: string;
  url: string;
  size: number;
  type: string;
  created: string | null;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function MediaPage() {
  return (
    <RequireAccess area="media">
      <MediaInner />
    </RequireAccess>
  );
}

async function listFolder(folder: string): Promise<MediaFile[]> {
  const bucket = supabase.storage.from(MEDIA_BUCKET);
  const { data, error } = await bucket.list(folder, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  if (error) throw error;
  const files: MediaFile[] = [];
  const subfolders: string[] = [];
  for (const item of data ?? []) {
    if (item.name === ".emptyFolderPlaceholder") continue;
    if (!item.id) {
      subfolders.push(item.name); // folder (e.g. avatars/<user id>/)
      continue;
    }
    const path = `${folder}/${item.name}`;
    const meta = (item.metadata ?? {}) as { size?: number; mimetype?: string };
    files.push({ name: item.name, path, url: bucket.getPublicUrl(path).data.publicUrl, size: meta.size ?? 0, type: meta.mimetype ?? "", created: item.created_at ?? null });
  }
  // One level of nesting (avatars/<uid>/file.png)
  const nested = await Promise.all(subfolders.map((s) => listFolder(`${folder}/${s}`)));
  return [...files, ...nested.flat()].sort((a, b) => (b.created ?? "").localeCompare(a.created ?? ""));
}

function MediaInner() {
  const { toast, confirm } = useFeedback();
  const [folder, setFolder] = useState("blog");
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const files = useAsync(() => listFolder(folder), [folder]);
  const visible = (files.data ?? []).filter((f) => !query || f.name.toLowerCase().includes(query.toLowerCase()));
  const canUpload = folder !== "avatars";

  async function upload(list: FileList | File[] | null) {
    const arr = Array.from(list ?? []);
    if (!arr.length || !canUpload) return;
    setUploading({ done: 0, total: arr.length });
    let ok = 0;
    for (const file of arr) {
      try {
        await uploadMedia(file, folder);
        ok++;
      } catch (e) {
        toast(`${file.name}: ${errorMessage(e)}`, "error");
      }
      setUploading((u) => (u ? { ...u, done: u.done + 1 } : u));
    }
    setUploading(null);
    if (input.current) input.current.value = "";
    if (ok) toast(`${ok} file${ok === 1 ? "" : "s"} uploaded.`);
    files.reload();
  }

  async function copy(f: MediaFile) {
    try {
      await navigator.clipboard.writeText(f.url);
      setCopied(f.path);
      setTimeout(() => setCopied((c) => (c === f.path ? null : c)), 1800);
      toast("Link copied to clipboard.", "info");
    } catch {
      toast("Couldn't copy — select the link manually.", "error");
    }
  }

  async function remove(f: MediaFile) {
    const ok = await confirm({ title: `Delete ${f.name}?`, message: "Anything that still uses this file (posts, events, forms) will show a broken image.", confirmLabel: "Delete file", danger: true });
    if (!ok) return;
    const { error } = await supabase.storage.from(MEDIA_BUCKET).remove([f.path]);
    if (error) return toast(errorMessage(error), "error");
    files.setData((list) => (list ?? []).filter((x) => x.path !== f.path));
    toast("File deleted.");
  }

  return (
    <>
      <AdminPageHeader
        title="Media library"
        description="Images and documents uploaded by the team. Everything here is publicly accessible by URL."
        actions={
          <>
            <button className="btn btn-outline" onClick={() => files.reload()} aria-label="Refresh"><RefreshCw className={cn("h-4 w-4", files.loading && "animate-spin")} /></button>
            {canUpload && (
              <button className="btn btn-primary" onClick={() => input.current?.click()} disabled={!!uploading}>
                {uploading ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                {uploading ? `Uploading ${uploading.done}/${uploading.total}` : "Upload files"}
              </button>
            )}
          </>
        }
      />
      <input ref={input} type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={(e) => upload(e.target.files)} />

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Folders" className="flex gap-2 overflow-x-auto no-scrollbar lg:flex-col lg:gap-1">
          {FOLDERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFolder(f.key)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-2xl px-4 py-2.5 text-left text-sm font-semibold transition",
                folder === f.key ? "bg-white text-ink shadow-sm ring-1 ring-ink/[0.07]" : "text-ink/55 hover:bg-white/60 hover:text-ink",
              )}
            >
              <Folder className={cn("h-4 w-4", folder === f.key ? "text-forest-600" : "text-ink/35")} />
              {f.label}
            </button>
          ))}
        </nav>

        <div
          className={cn("card min-h-[420px] overflow-hidden transition", dragging && "ring-4 ring-forest-500/25")}
          onDragOver={(e) => {
            if (!canUpload) return;
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            upload(e.dataTransfer.files);
          }}
        >
          <div className="flex flex-col gap-3 border-b border-ink/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="relative flex-1 sm:max-w-sm">
              <span className="sr-only">Search files</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/35" />
              <input className="input pl-10" placeholder="Search file names…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <span className="text-sm text-ink/50">{files.data ? `${visible.length} file${visible.length === 1 ? "" : "s"}` : ""}</span>
          </div>

          {files.loading && !files.data ? (
            <LoadingBlock />
          ) : files.error ? (
            <div className="p-5"><ErrorState message={files.error} onRetry={files.reload} /></div>
          ) : !visible.length ? (
            <div className="p-5">
              <EmptyState
                icon={<ImageIcon className="h-6 w-6" />}
                title={files.data?.length ? "No files match" : "This folder is empty"}
                text={canUpload ? "Drag images here or use the upload button. JPG, PNG, WebP, GIF, SVG or PDF up to 10 MB." : "Avatars appear here when members upload profile photos."}
                action={canUpload ? <button className="btn btn-primary" onClick={() => input.current?.click()}><Upload className="h-4 w-4" /> Upload files</button> : undefined}
              />
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 xl:grid-cols-4">
              {visible.map((f) => {
                const isImage = f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg)$/i.test(f.name);
                return (
                  <li key={f.path} className="group overflow-hidden rounded-2xl border border-ink/[0.07] bg-white">
                    <a href={f.url} target="_blank" rel="noreferrer" className="relative block aspect-[4/3] bg-paper">
                      {isImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={f.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-ink/30"><FileText className="h-10 w-10" /></span>
                      )}
                      <span className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 opacity-0 shadow transition group-hover:opacity-100"><ExternalLink className="h-3.5 w-3.5" /></span>
                    </a>
                    <div className="p-3">
                      <p className="truncate text-xs font-semibold" title={f.name}>{f.name.replace(/^\d{10,}-/, "")}</p>
                      <p className="mt-0.5 text-[0.68rem] text-ink/45">{formatSize(f.size)}{f.created ? ` · ${formatShortDate(f.created)}` : ""}</p>
                      <div className="mt-2 flex gap-1">
                        <button className="btn btn-sm btn-outline flex-1 px-2" onClick={() => copy(f)}>
                          {copied === f.path ? <Check className="h-3.5 w-3.5 text-forest-600" /> : <Copy className="h-3.5 w-3.5" />} {copied === f.path ? "Copied" : "Copy link"}
                        </button>
                        <button className="btn-icon h-8 w-8 hover:!bg-red-50 hover:!text-red-600" aria-label={`Delete ${f.name}`} onClick={() => remove(f)}><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
