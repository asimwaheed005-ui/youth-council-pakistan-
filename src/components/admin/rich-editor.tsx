"use client";
import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Strikethrough,
  Underline as UnderlineIcon, Undo2, Unlink, Pilcrow,
} from "lucide-react";
import { cn, errorMessage, uploadMedia } from "@/lib/utils";
import { useFeedback, Spinner } from "@/components/ui/feedback";

/**
 * WYSIWYG editor that stores HTML. Images are uploaded to Supabase storage.
 * `value` is only read on mount and when `resetKey` changes (e.g. after loading a record).
 */
export function RichEditor({
  value,
  onChange,
  placeholder = "Start writing…",
  folder = "blog",
  resetKey,
  minHeight = 420,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  folder?: string;
  resetKey?: string | number;
  minHeight?: number;
}) {
  const { toast } = useFeedback();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true, // keep toolbar active states in sync
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer" } },
      }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: { class: "prose-ycp tiptap px-5 py-5 sm:px-8 sm:py-7", style: `min-height:${minHeight}px` },
      handleDrop: (_view, event) => {
        const file = (event as DragEvent).dataTransfer?.files?.[0];
        if (file && file.type.startsWith("image/")) {
          event.preventDefault();
          void insertImage(file);
          return true;
        }
        return false;
      },
      handlePaste: (_view, event) => {
        const file = event.clipboardData?.files?.[0];
        if (file && file.type.startsWith("image/")) {
          event.preventDefault();
          void insertImage(file);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => onChangeRef.current(editor.isEmpty ? "" : editor.getHTML()),
  });

  // Reload content when the caller swaps records.
  useEffect(() => {
    if (editor && resetKey !== undefined) editor.commands.setContent(value || "", { emitUpdate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, resetKey]);

  async function insertImage(file: File) {
    if (!editor) return;
    setUploading(true);
    try {
      const url = await uploadMedia(file, folder);
      editor.chain().focus().setImage({ src: url, alt: file.name.replace(/\.[^.]+$/, "") }).run();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function setLink() {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL (https://… or /page)", prev ?? "https://");
    if (url === null) return;
    if (url.trim() === "") editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim(), target: /^https?:/.test(url) ? "_blank" : null }).run();
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-ink/10 bg-white focus-within:border-forest-400">
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 border-b border-ink/[0.07] bg-white/95 px-2 py-1.5 backdrop-blur">
        <Tool editor={editor} label="Paragraph" icon={Pilcrow} active={(e) => e.isActive("paragraph")} run={(e) => e.chain().focus().setParagraph().run()} />
        <Tool editor={editor} label="Heading" icon={Heading2} active={(e) => e.isActive("heading", { level: 2 })} run={(e) => e.chain().focus().toggleHeading({ level: 2 }).run()} />
        <Tool editor={editor} label="Subheading" icon={Heading3} active={(e) => e.isActive("heading", { level: 3 })} run={(e) => e.chain().focus().toggleHeading({ level: 3 }).run()} />
        <Divider />
        <Tool editor={editor} label="Bold" icon={Bold} active={(e) => e.isActive("bold")} run={(e) => e.chain().focus().toggleBold().run()} />
        <Tool editor={editor} label="Italic" icon={Italic} active={(e) => e.isActive("italic")} run={(e) => e.chain().focus().toggleItalic().run()} />
        <Tool editor={editor} label="Underline" icon={UnderlineIcon} active={(e) => e.isActive("underline")} run={(e) => e.chain().focus().toggleUnderline().run()} />
        <Tool editor={editor} label="Strikethrough" icon={Strikethrough} active={(e) => e.isActive("strike")} run={(e) => e.chain().focus().toggleStrike().run()} />
        <Divider />
        <Tool editor={editor} label="Bulleted list" icon={List} active={(e) => e.isActive("bulletList")} run={(e) => e.chain().focus().toggleBulletList().run()} />
        <Tool editor={editor} label="Numbered list" icon={ListOrdered} active={(e) => e.isActive("orderedList")} run={(e) => e.chain().focus().toggleOrderedList().run()} />
        <Tool editor={editor} label="Quote" icon={Quote} active={(e) => e.isActive("blockquote")} run={(e) => e.chain().focus().toggleBlockquote().run()} />
        <Tool editor={editor} label="Divider" icon={Minus} run={(e) => e.chain().focus().setHorizontalRule().run()} />
        <Divider />
        <Tool editor={editor} label="Add link" icon={Link2} active={(e) => e.isActive("link")} run={() => setLink()} />
        <Tool editor={editor} label="Remove link" icon={Unlink} run={(e) => e.chain().focus().unsetLink().run()} />
        <button type="button" title="Insert image" aria-label="Insert image" className="btn-icon h-8 w-8 rounded-lg" onClick={() => fileInput.current?.click()} disabled={uploading}>
          {uploading ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
        </button>
        <div className="ml-auto flex">
          <Tool editor={editor} label="Undo" icon={Undo2} run={(e) => e.chain().focus().undo().run()} />
          <Tool editor={editor} label="Redo" icon={Redo2} run={(e) => e.chain().focus().redo().run()} />
        </div>
      </div>
      <EditorContent editor={editor} />
      <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && insertImage(e.target.files[0])} />
    </div>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-ink/10" />;
}

function Tool({ editor, label, icon: Icon, active, run }: { editor: Editor | null; label: string; icon: typeof Bold; active?: (e: Editor) => boolean; run: (e: Editor) => void }) {
  const on = editor && active ? active(editor) : false;
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      disabled={!editor}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor && run(editor)}
      className={cn("btn-icon h-8 w-8 rounded-lg", on && "bg-forest-100 text-forest-800")}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
