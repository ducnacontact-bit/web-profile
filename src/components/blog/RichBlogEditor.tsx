"use client";

import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Highlight from "@tiptap/extension-highlight";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code2, Columns2, Eraser, Eye, FileCode2, ImagePlus, Italic, Link2, List, ListOrdered, Minus, PenLine, Quote, Redo2, Strikethrough, Table2, Underline, Undo2 } from "lucide-react";
import { marked } from "marked";
import { BlogImage, blogTableExtensions } from "./blog-editor-extensions";
import { BLOG_HTML_PREFIX, getBlogHtml, isHtmlBlogContent, sanitizeBlogHtml, slugifyBlogImageName } from "@/lib/blog-html";

interface Props {
  value: string;
  onChange: (value: string) => void;
  onImagePendingChange: (pending: boolean) => void;
  preview: ReactNode;
}

type Alignment = "left" | "center" | "right";
const buttonClass = "rounded border border-neutral-700 px-2.5 py-1.5 text-xs font-semibold text-neutral-200 hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40";
type ViewMode = "write" | "preview" | "split" | "html";
const toolButtonClass = "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-md px-2 text-neutral-300 transition hover:bg-neutral-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

function ToolButton({ label, onClick, active = false, children }: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={active} className={`${toolButtonClass} ${active ? "bg-amber-500/20 text-amber-300" : ""}`} onClick={onClick}>{children}</button>;
}
const IMAGE_WIDTH_MIN = 120;
const IMAGE_WIDTH_MAX = 1200;

const extensions = [
  StarterKit.configure({ heading: { levels: [1, 2, 3, 4, 5, 6] } }),
  BlogImage,
  ...blogTableExtensions,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  TextStyleKit,
  Subscript,
  Superscript,
  Highlight.configure({ multicolor: true }),
];

function editorHtml(value: string): string {
  if (!value.trim()) return "";
  const html = isHtmlBlogContent(value)
    ? getBlogHtml(value)
    : (marked.parse(value, { async: false }) as string)
      .replace(/<(\/?)h([1-3])\b/g, (_match, closing: string, level: string) => `<${closing}h${Number(level) + 1}`)
      .replace(/\+\+([^+]+)\+\+/g, "<u>$1</u>")
      .replace(/==([^=]+)==/g, "<mark>$1</mark>");
  return sanitizeBlogHtml(html);
}

function validImageWidth(value: string): boolean {
  if (!value) return true;
  const width = Number(value);
  return /^\d+$/.test(value) && Number.isInteger(width) && width >= IMAGE_WIDTH_MIN && width <= IMAGE_WIDTH_MAX;
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function compressInlineImage(file: File): Promise<string> {
  if (!/^image\/(?:png|jpeg|webp|gif|avif)$/.test(file.type)) {
    throw new Error("Hãy chọn ảnh PNG, JPG, WebP, GIF hoặc AVIF.");
  }
  if (file.size > 15 * 1024 * 1024) throw new Error("Ảnh gốc quá lớn. Hãy chọn ảnh dưới 15 MB.");

  const bitmap = await createImageBitmap(file);
  try {
    for (const [width, quality] of [[1200, 0.76], [1000, 0.67], [800, 0.57]]) {
      const scale = Math.min(1, width / bitmap.width, width / bitmap.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Trình duyệt không thể xử lý ảnh này.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (!blob) throw new Error("Không thể nén ảnh này.");
      if (blob.size <= 280 * 1024) {
        return await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Không thể đọc ảnh đã nén."));
          reader.readAsDataURL(blob);
        });
      }
    }
    throw new Error("Ảnh vẫn quá lớn sau khi nén. Hãy chọn ảnh nhỏ hơn.");
  } finally {
    bitmap.close();
  }
}

function tablePosition(editor: Editor, tableElement?: HTMLTableElement | null): number | null {
  const { selection, doc } = editor.state;
  if (tableElement && editor.view.dom.contains(tableElement)) {
    const domPos = editor.view.posAtDOM(tableElement, 0);
    const resolved = doc.resolve(domPos);
    for (let depth = resolved.depth; depth > 0; depth--) {
      if (resolved.node(depth).type.name === "table") return resolved.before(depth);
    }
    if (doc.nodeAt(domPos)?.type.name === "table") return domPos;
  }
  if (selection instanceof NodeSelection && selection.node.type.name === "table") return selection.from;
  const { $from } = selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.name === "table") return $from.before(depth);
  }
  return null;
}

export default function RichBlogEditor({ value, onChange, onImagePendingChange, preview }: Props) {
  const onChangeRef = useRef(onChange);
  const lastEmitted = useRef<string | null>(null);
  const selectedTableRef = useRef<HTMLTableElement | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("write");
  const [pendingImage, setPendingImage] = useState<{ src: string; fileName: string } | null>(null);
  const [imageName, setImageName] = useState("");
  const [imageWidth, setImageWidth] = useState("");
  const [imageAlign, setImageAlign] = useState<Alignment>("center");
  const [selectedImageWidth, setSelectedImageWidth] = useState<string | null>(null);
  const [selectedImageAlign, setSelectedImageAlign] = useState<Alignment>("center");
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  const [, setSelectionVersion] = useState(0);

  const editor = useEditor({
    extensions,
    content: editorHtml(value),
    immediatelyRender: false,
    editorProps: { attributes: { class: "blog-rich-content min-h-full bg-neutral-100 p-5 text-sm text-neutral-900 outline-none dark:bg-[#1a1a1a] dark:text-white sm:text-base" } },
    onUpdate: ({ editor: current }) => {
      const next = BLOG_HTML_PREFIX + current.getHTML();
      lastEmitted.current = next;
      onChangeRef.current(next);
    },
    onSelectionUpdate: ({ editor: current }) => {
      const selection = current.state.selection;
      const image = selection instanceof NodeSelection && selection.node.type.name === "image" ? selection.node : null;
      setSelectedImageWidth(image ? String(image.attrs.width || "") : null);
      setSelectedImageAlign(image?.attrs.imageAlign === "left" || image?.attrs.imageAlign === "right" ? image.attrs.imageAlign : "center");
      setSelectionVersion((version) => version + 1);
    },
  }, []);

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => {
    onImagePendingChange(imageBusy || Boolean(pendingImage));
    return () => onImagePendingChange(false);
  }, [imageBusy, pendingImage, onImagePendingChange]);
  useEffect(() => {
    if (!editor || viewMode === "html" || lastEmitted.current === value) return;
    editor.commands.setContent(editorHtml(value), { emitUpdate: false });
  }, [editor, value, viewMode]);

  function changeViewMode(nextMode: ViewMode) {
    if (!editor) return;
    if (viewMode === "html" && nextMode !== "html") {
      const clean = sanitizeBlogHtml(getBlogHtml(value));
      const next = BLOG_HTML_PREFIX + clean;
      lastEmitted.current = next;
      onChangeRef.current(next);
      editor.commands.setContent(clean, { emitUpdate: false });
    } else if (nextMode === "html" && viewMode !== "html") {
      const next = BLOG_HTML_PREFIX + editor.getHTML();
      lastEmitted.current = next;
      onChangeRef.current(next);
    }
    setViewMode(nextMode);
  }

  function alignContent(alignment: Alignment | "justify") {
    if (!editor) return;
    const position = alignment !== "justify" ? tablePosition(editor, selectedTableRef.current) : null;
    if (position !== null) {
      const table = editor.state.doc.nodeAt(position);
      if (table?.type.name === "table") {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...table.attrs, tableAlign: alignment }));
        return;
      }
    }
    editor.chain().focus().setTextAlign(alignment).run();
  }

  function addLink() {
    if (!editor) return;
    const url = window.prompt("Dán liên kết (https:// hoặc /đường-dẫn):");
    if (!url || !/^(https?:\/\/|mailto:|\/(?!\/))/i.test(url.trim())) return;
    if (editor.state.selection.empty) {
      editor.chain().focus().insertContent(`<a href="${escapeAttribute(url.trim())}">${escapeAttribute(url.trim())}</a>`).run();
    } else {
      editor.chain().focus().setLink({ href: url.trim() }).run();
    }
  }

  function addImageUrl() {
    if (!editor) return;
    const url = window.prompt("Dán URL ảnh (https:// hoặc /đường-dẫn):");
    if (!url || !/^(https?:\/\/|\/(?!\/))/i.test(url.trim())) return;
    const name = window.prompt("Tên ảnh mô tả nội dung (dùng làm alt text):")?.trim();
    if (!name) return;
    editor.chain().focus().insertContent(`<p><img src="${escapeAttribute(url.trim())}" alt="${escapeAttribute(name)}" title="${escapeAttribute(name)}" data-image-name="${escapeAttribute(name)}"></p>`).run();
  }

  async function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageBusy(true);
    setImageError("");
    try {
      setPendingImage({ src: await compressInlineImage(file), fileName: file.name });
      setImageName("");
      setImageWidth("");
      setImageAlign("center");
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Không thể xử lý ảnh.");
    } finally {
      setImageBusy(false);
      event.target.value = "";
    }
  }

  function insertUploadedImage() {
    const name = imageName.trim().replace(/\s+/g, " ");
    if (!editor || !pendingImage || name.length < 3) {
      setImageError("Hãy nhập tên ảnh mô tả rõ nội dung, tối thiểu 3 ký tự.");
      return;
    }
    if (!validImageWidth(imageWidth)) {
      setImageError(`Chiều rộng ảnh phải từ ${IMAGE_WIDTH_MIN} đến ${IMAGE_WIDTH_MAX} px hoặc để trống.`);
      return;
    }
    const safeName = escapeAttribute(name);
    const width = imageWidth ? ` width="${imageWidth}"` : "";
    const align = imageAlign === "center" ? "" : ` data-image-align="${imageAlign}"`;
    editor.chain().focus().insertContent(`<p><img src="${pendingImage.src}" alt="${safeName}" title="${safeName}" data-image-name="${safeName}"${width}${align}></p><p></p>`).run();
    setPendingImage(null);
    setImageName("");
    setImageWidth("");
    setImageAlign("center");
    setImageError("");
  }

  function applySelectedImageSettings(reset = false) {
    if (!editor || selectedImageWidth === null) return;
    if (!reset && !validImageWidth(selectedImageWidth)) {
      setImageError(`Chiều rộng ảnh phải từ ${IMAGE_WIDTH_MIN} đến ${IMAGE_WIDTH_MAX} px hoặc để trống.`);
      return;
    }
    editor.chain().focus().updateAttributes("image", {
      width: reset || !selectedImageWidth ? null : Number(selectedImageWidth),
      imageAlign: reset ? "center" : selectedImageAlign,
    }).run();
    if (reset) { setSelectedImageWidth(""); setSelectedImageAlign("center"); }
    setImageError("");
  }

  function handleEditorClick(event: MouseEvent<HTMLDivElement>) {
    if (!editor) return;
    const target = event.target instanceof Element ? event.target : null;
    const image = target?.closest("img");
    if (image && editor.view.dom.contains(image)) {
      editor.commands.setNodeSelection(editor.view.posAtDOM(image, 0));
    }
    const clickedTable = target?.closest<HTMLTableElement>("table");
    const besideTable = !clickedTable && event.target === editor.view.dom
      ? Array.from(editor.view.dom.querySelectorAll<HTMLTableElement>("table")).find((table) => {
          const rect = table.getBoundingClientRect();
          return event.clientY >= rect.top && event.clientY <= rect.bottom;
        })
      : null;
    selectedTableRef.current = clickedTable || besideTable || null;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-700 bg-[#141416] shadow-xl shadow-black/10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-700 bg-gradient-to-r from-neutral-900 to-[#211b14] px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white"><PenLine size={17} className="text-amber-400" /> Trình soạn thảo bài viết <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">Tiptap</span></div>
        <div role="tablist" aria-label="Chế độ soạn bài" className="flex flex-wrap gap-1 rounded-lg border border-neutral-700 bg-neutral-950/70 p-1">
          {([
            ["write", "Viết bài", PenLine],
            ["preview", "Xem trước", Eye],
            ["split", "Song song", Columns2],
            ["html", "Mã HTML", FileCode2],
          ] as const).map(([mode, label, Icon]) => <button key={mode} type="button" role="tab" aria-selected={viewMode === mode} onClick={() => changeViewMode(mode)} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${viewMode === mode ? "bg-amber-500 text-black" : "text-neutral-300 hover:bg-neutral-800 hover:text-white"}`}><Icon size={14} />{label}</button>)}
        </div>
      </div>
      {(viewMode === "write" || viewMode === "split") && editor && <div className="flex flex-wrap items-center gap-2 border-b border-neutral-700 bg-[#1c1c1f] p-2.5">
        <div className="flex items-center gap-1 rounded-lg border border-neutral-700 bg-neutral-900 p-1">
          <select aria-label="Kiểu đoạn" title="Kiểu đoạn" className="h-9 rounded-md bg-transparent px-2 text-xs font-semibold text-neutral-200 outline-none" defaultValue="" onChange={(event) => {
            const level = Number(event.currentTarget.value);
            if (level) editor.chain().focus().setHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 }).run();
            else editor.chain().focus().setParagraph().run();
            event.currentTarget.value = "";
          }}>
            <option value="" disabled>Đoạn văn / tiêu đề</option><option value="0">Đoạn văn</option>
            {[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>Tiêu đề H{level}</option>)}
          </select>
          <select aria-label="Cỡ chữ" title="Cỡ chữ" className="h-9 rounded-md bg-transparent px-2 text-xs font-semibold text-neutral-200 outline-none" defaultValue="" onChange={(event) => {
            if (event.currentTarget.value === "default") editor.chain().focus().unsetFontSize().run();
            else editor.chain().focus().setFontSize(`${event.currentTarget.value}px`).run();
            event.currentTarget.value = "";
          }}>
            <option value="" disabled>Cỡ chữ</option><option value="default">Mặc định</option>
            {[12, 14, 16, 18, 20, 24, 28, 32, 40].map((size) => <option key={size} value={size}>{size}px</option>)}
          </select>
        </div>
        <div className="flex items-center rounded-lg border border-neutral-700 bg-neutral-900 p-1">
          <ToolButton label="Chữ đậm" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={16} /></ToolButton>
          <ToolButton label="Chữ nghiêng" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={16} /></ToolButton>
          <ToolButton label="Gạch chân" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline size={16} /></ToolButton>
          <ToolButton label="Gạch ngang" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={16} /></ToolButton>
          <ToolButton label="Chỉ số dưới" active={editor.isActive("subscript")} onClick={() => editor.chain().focus().toggleSubscript().run()}>X₂</ToolButton>
          <ToolButton label="Chỉ số trên" active={editor.isActive("superscript")} onClick={() => editor.chain().focus().toggleSuperscript().run()}>X²</ToolButton>
          <label className={`${toolButtonClass} cursor-pointer`} title="Màu chữ"><span className="text-xs font-black underline decoration-amber-500 decoration-2">A</span><input type="color" aria-label="Màu chữ" className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent" onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} /></label>
          <label className={`${toolButtonClass} cursor-pointer`} title="Tô màu"><span className="text-xs font-black text-amber-400">A</span><input type="color" aria-label="Tô màu" className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent" defaultValue="#fff2a8" onChange={(event) => editor.chain().focus().setHighlight({ color: event.target.value }).run()} /></label>
        </div>
        <div className="flex items-center rounded-lg border border-neutral-700 bg-neutral-900 p-1">
          <ToolButton label="Danh sách dấu chấm" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={17} /></ToolButton>
          <ToolButton label="Danh sách đánh số" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={17} /></ToolButton>
          <ToolButton label="Trích dẫn" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote size={17} /></ToolButton>
          <ToolButton label="Khối mã" active={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()}><Code2 size={17} /></ToolButton>
        </div>
        <div className="flex items-center rounded-lg border border-neutral-700 bg-neutral-900 p-1">
          <ToolButton label="Căn trái" onClick={() => alignContent("left")}><AlignLeft size={17} /></ToolButton>
          <ToolButton label="Căn giữa" onClick={() => alignContent("center")}><AlignCenter size={17} /></ToolButton>
          <ToolButton label="Căn phải" onClick={() => alignContent("right")}><AlignRight size={17} /></ToolButton>
          <ToolButton label="Căn đều" onClick={() => alignContent("justify")}><AlignJustify size={17} /></ToolButton>
        </div>
        <div className="flex items-center rounded-lg border border-neutral-700 bg-neutral-900 p-1">
          <ToolButton label="Chèn liên kết" onClick={addLink}><Link2 size={17} /></ToolButton>
          <label className={`${toolButtonClass} cursor-pointer`} title="Tải ảnh lên" aria-label="Tải ảnh lên"><ImagePlus size={17} /><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" disabled={imageBusy} onChange={(event) => void chooseImage(event)} /></label>
          <ToolButton label="Chèn ảnh từ URL" onClick={addImageUrl}><ImagePlus size={17} /><span className="text-[10px]">URL</span></ToolButton>
          <ToolButton label="Chèn bảng" onClick={() => editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run()}><Table2 size={17} /></ToolButton>
          <ToolButton label="Đường kẻ" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus size={17} /></ToolButton>
        </div>
        <div className="flex items-center rounded-lg border border-neutral-700 bg-neutral-900 p-1">
          <ToolButton label="Xóa định dạng" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}><Eraser size={17} /></ToolButton>
          <ToolButton label="Hoàn tác" onClick={() => editor.chain().focus().undo().run()}><Undo2 size={17} /></ToolButton>
          <ToolButton label="Làm lại" onClick={() => editor.chain().focus().redo().run()}><Redo2 size={17} /></ToolButton>
        </div>
      </div>}
      {(viewMode === "write" || viewMode === "split") && editor?.isActive("table") && <div className="flex flex-wrap gap-1.5 border-b border-neutral-700 bg-neutral-950 p-2">
        <span className="px-2 py-1.5 text-xs text-neutral-400">Bảng:</span>
        <button type="button" className={buttonClass} onClick={() => editor.chain().focus().addRowAfter().run()}>Thêm hàng</button>
        <button type="button" className={buttonClass} onClick={() => editor.chain().focus().addColumnAfter().run()}>Thêm cột</button>
        <button type="button" className={buttonClass} onClick={() => editor.chain().focus().deleteRow().run()}>Xóa hàng</button>
        <button type="button" className={buttonClass} onClick={() => editor.chain().focus().deleteColumn().run()}>Xóa cột</button>
        <button type="button" className={buttonClass} onClick={() => editor.chain().focus().mergeCells().run()}>Gộp ô</button>
        <button type="button" className={buttonClass} onClick={() => editor.chain().focus().splitCell().run()}>Tách ô</button>
        <button type="button" className={buttonClass} onClick={() => editor.chain().focus().deleteTable().run()}>Xóa bảng</button>
      </div>}
      {pendingImage && <div role="dialog" aria-label="Đặt tên và chọn cỡ ảnh trong bài viết" className="flex flex-wrap items-center gap-3 border-b border-neutral-700 bg-neutral-950 p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={pendingImage.src} alt="Ảnh sắp chèn" className="h-20 w-28 rounded object-cover" />
        <div className="min-w-[220px] flex-1 space-y-1">
          <label htmlFor="inline-blog-image-name" className="block text-xs font-semibold text-neutral-200">Tên ảnh mô tả nội dung (bắt buộc)</label>
          <input id="inline-blog-image-name" value={imageName} onChange={(event) => { setImageName(event.target.value); setImageError(""); }} maxLength={120} className="w-full rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500" placeholder="Ví dụ: giao diện website cá nhân" />
          <p className="text-xs text-neutral-500">{pendingImage.fileName} → {slugifyBlogImageName(imageName || pendingImage.fileName)}.webp · Tên này cũng là alt text.</p>
          <label htmlFor="inline-blog-image-width" className="block pt-2 text-xs font-semibold text-neutral-200">Chiều rộng ảnh (px, tùy chọn)</label>
          <input id="inline-blog-image-width" type="number" min={IMAGE_WIDTH_MIN} max={IMAGE_WIDTH_MAX} step="1" value={imageWidth} onChange={(event) => { setImageWidth(event.target.value); setImageError(""); }} className="w-40 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500" placeholder="Mặc định" />
          <label htmlFor="inline-blog-image-align" className="block pt-2 text-xs font-semibold text-neutral-200">Căn ảnh</label>
          <select id="inline-blog-image-align" value={imageAlign} onChange={(event) => setImageAlign(event.target.value as Alignment)} className="w-40 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500">
            <option value="left">Căn trái</option><option value="center">Căn giữa</option><option value="right">Căn phải</option>
          </select>
        </div>
        <button type="button" className={buttonClass} onClick={() => { setPendingImage(null); setImageError(""); }}>Hủy</button>
        <button type="button" className="rounded bg-amber-500 px-3 py-2 text-xs font-bold text-black hover:bg-amber-400" onClick={insertUploadedImage}>Chèn ảnh</button>
      </div>}
      {(viewMode === "write" || viewMode === "split") && selectedImageWidth !== null && <div className="flex flex-wrap items-end gap-3 border-b border-neutral-700 bg-neutral-950 p-3 text-neutral-200">
        <label htmlFor="selected-blog-image-width" className="space-y-1 text-xs font-semibold">Cỡ ảnh đang chọn (px)
          <input id="selected-blog-image-width" type="number" min={IMAGE_WIDTH_MIN} max={IMAGE_WIDTH_MAX} step="1" value={selectedImageWidth} onChange={(event) => { setSelectedImageWidth(event.target.value); setImageError(""); }} className="block w-40 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500" placeholder="Mặc định" />
        </label>
        <label htmlFor="selected-blog-image-align" className="space-y-1 text-xs font-semibold">Căn ảnh
          <select id="selected-blog-image-align" value={selectedImageAlign} onChange={(event) => setSelectedImageAlign(event.target.value as Alignment)} className="block w-36 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500">
            <option value="left">Trái</option><option value="center">Giữa</option><option value="right">Phải</option>
          </select>
        </label>
        <button type="button" className={buttonClass} onClick={() => applySelectedImageSettings()}>Áp dụng</button>
        <button type="button" className={buttonClass} onClick={() => applySelectedImageSettings(true)}>Mặc định</button>
      </div>}
      {imageError && <p role="alert" className="border-b border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-300">{imageError}</p>}
      {viewMode === "html" ? (
        <textarea aria-label="Mã HTML bài viết" value={isHtmlBlogContent(value) ? getBlogHtml(value) : editorHtml(value)} onChange={(event) => { const next = BLOG_HTML_PREFIX + event.target.value; lastEmitted.current = next; onChangeRef.current(next); }} spellCheck={false} className="h-[70vh] min-h-[420px] w-full resize-y bg-neutral-950 p-5 font-mono text-sm leading-6 text-neutral-100 outline-none" placeholder="Dán hoặc sửa mã HTML tại đây..." />
      ) : <div className={viewMode === "split" ? "grid lg:grid-cols-2" : ""}>
        {(viewMode === "write" || viewMode === "split") && <div className="h-[70vh] min-h-[420px] max-h-[720px] min-w-0 overflow-y-auto bg-neutral-100 dark:bg-[#1a1a1a]">
          {editor ? <div onClick={handleEditorClick} onKeyUp={() => { if (tablePosition(editor) === null) selectedTableRef.current = null; }}><EditorContent editor={editor} /></div> : <p className="p-5 text-sm text-neutral-500">Đang mở trình soạn thảo...</p>}
        </div>}
        {(viewMode === "preview" || viewMode === "split") && <div className={`h-[70vh] min-h-[420px] max-h-[720px] min-w-0 overflow-y-auto bg-neutral-100 p-5 text-neutral-900 dark:bg-[#1a1a1a] dark:text-white ${viewMode === "split" ? "border-t border-neutral-700 lg:border-l lg:border-t-0" : ""}`}>{preview}</div>}
      </div>}
    </div>
  );
}
