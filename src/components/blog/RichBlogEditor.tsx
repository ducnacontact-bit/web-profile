"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type ReactNode } from "react";
import { marked } from "marked";
import { BLOG_HTML_PREFIX, getBlogHtml, isHtmlBlogContent, sanitizeBlogHtml } from "@/lib/blog-html";

interface Props {
  value: string;
  onChange: (value: string) => void;
  preview: ReactNode;
}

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

const buttonClass = "rounded border border-neutral-700 px-2.5 py-1.5 text-xs font-semibold text-neutral-200 hover:bg-neutral-700";

export default function RichBlogEditor({ value, onChange, preview }: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef<Range | null>(null);
  const lastEmitted = useRef<string | null>(null);
  const [sourceMode, setSourceMode] = useState(false);

  useEffect(() => {
    if (sourceMode || !editorRef.current || lastEmitted.current === value) return;
    editorRef.current.innerHTML = editorHtml(value);
  }, [value, sourceMode]);

  function emit() {
    rememberSelection();
    const next = BLOG_HTML_PREFIX + (editorRef.current?.innerHTML || "");
    lastEmitted.current = next;
    onChange(next);
  }

  function rememberSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      rangeRef.current = selection.getRangeAt(0).cloneRange();
    }
  }

  function command(name: string, argument?: string) {
    editorRef.current?.focus();
    const selection = window.getSelection();
    if (selection && rangeRef.current && editorRef.current?.contains(rangeRef.current.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(rangeRef.current);
    }
    document.execCommand(name, false, argument);
    emit();
  }

  function insert(html: string) {
    command("insertHTML", html);
  }

  function toggleSource() {
    if (sourceMode) {
      const clean = sanitizeBlogHtml(getBlogHtml(value));
      const next = BLOG_HTML_PREFIX + clean;
      lastEmitted.current = next;
      onChange(next);
      setSourceMode(false);
      requestAnimationFrame(() => {
        if (editorRef.current) editorRef.current.innerHTML = clean;
      });
    } else {
      if (!isHtmlBlogContent(value)) {
        const next = BLOG_HTML_PREFIX + editorHtml(value);
        lastEmitted.current = next;
        onChange(next);
      } else {
        emit();
      }
      setSourceMode(true);
    }
  }

  function addLink() {
    const url = window.prompt("Dán liên kết (https:// hoặc /đường-dẫn):");
    if (!url) return;
    if (!/^(https?:\/\/|mailto:|\/(?!\/))/i.test(url.trim())) return;
    command("createLink", url.trim());
  }

  function addImage() {
    const url = window.prompt("Dán URL ảnh (https:// hoặc /đường-dẫn):");
    if (!url) return;
    if (!/^(https?:\/\/|\/(?!\/))/i.test(url.trim())) return;
    command("insertImage", url.trim());
  }

  function paste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const plain = event.clipboardData.getData("text/plain");
    const safe = html
      ? sanitizeBlogHtml(html)
      : plain.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
    insert(safe);
  }

  return (
    <div className="overflow-hidden rounded-lg border border-neutral-700">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-700 bg-neutral-900 p-2" onMouseDown={(event) => { rememberSelection(); if ((event.target as HTMLElement).closest("button")) event.preventDefault(); }}>
        <button type="button" className={`${buttonClass} ${!sourceMode ? "bg-neutral-700" : ""}`} onClick={() => sourceMode && toggleSource()}>Soạn thảo</button>
        <button type="button" className={`${buttonClass} ${sourceMode ? "bg-neutral-700" : ""}`} onClick={() => !sourceMode && toggleSource()}>Mã HTML</button>
        {!sourceMode && <>
          <span className="mx-1 h-5 border-l border-neutral-700" />
          <select title="Kiểu đoạn" aria-label="Kiểu đoạn" className={buttonClass} defaultValue="p" onChange={(event) => { command("formatBlock", event.target.value); event.target.value = "p"; }}>
            <option value="p">Đoạn văn</option>
            <option value="h1">H1</option><option value="h2">H2</option><option value="h3">H3</option>
            <option value="h4">H4</option><option value="h5">H5</option><option value="h6">H6</option>
            <option value="blockquote">Trích dẫn</option><option value="pre">Khối mã</option>
          </select>
          <button type="button" className={buttonClass} title="Chữ đậm" onClick={() => command("bold")}><b>B</b></button>
          <button type="button" className={buttonClass} title="Chữ nghiêng" onClick={() => command("italic")}><i>I</i></button>
          <button type="button" className={buttonClass} title="Gạch chân" onClick={() => command("underline")}><u>U</u></button>
          <button type="button" className={buttonClass} title="Gạch ngang" onClick={() => command("strikeThrough")}><s>S</s></button>
          <button type="button" className={buttonClass} title="Chỉ số dưới" onClick={() => command("subscript")}>X₂</button>
          <button type="button" className={buttonClass} title="Chỉ số trên" onClick={() => command("superscript")}>X²</button>
          <select title="Cỡ chữ" aria-label="Cỡ chữ" className={buttonClass} defaultValue="3" onChange={(event) => command("fontSize", event.target.value)}>
            <option value="1">Rất nhỏ</option><option value="2">Nhỏ</option><option value="3">Thường</option>
            <option value="4">Lớn</option><option value="5">Rất lớn</option><option value="6">Cực lớn</option>
          </select>
          <label className={buttonClass} title="Màu chữ">Màu chữ <input type="color" className="ml-1 h-4 w-5 cursor-pointer align-middle" onChange={(event) => command("foreColor", event.target.value)} /></label>
          <label className={buttonClass} title="Màu nền chữ">Tô màu <input type="color" className="ml-1 h-4 w-5 cursor-pointer align-middle" defaultValue="#fff2a8" onChange={(event) => command("hiliteColor", event.target.value)} /></label>
          <button type="button" className={buttonClass} title="Danh sách dấu chấm" onClick={() => command("insertUnorderedList")}>• Danh sách</button>
          <button type="button" className={buttonClass} title="Danh sách đánh số" onClick={() => command("insertOrderedList")}>1. Danh sách</button>
          <button type="button" className={buttonClass} title="Căn trái" onClick={() => command("justifyLeft")}>Trái</button>
          <button type="button" className={buttonClass} title="Căn giữa" onClick={() => command("justifyCenter")}>Giữa</button>
          <button type="button" className={buttonClass} title="Căn phải" onClick={() => command("justifyRight")}>Phải</button>
          <button type="button" className={buttonClass} title="Căn đều" onClick={() => command("justifyFull")}>Đều</button>
          <button type="button" className={buttonClass} title="Thụt lề" onClick={() => command("indent")}>Thụt lề</button>
          <button type="button" className={buttonClass} title="Giảm thụt lề" onClick={() => command("outdent")}>Giảm lề</button>
          <button type="button" className={buttonClass} onClick={addLink}>Liên kết</button>
          <button type="button" className={buttonClass} onClick={addImage}>Ảnh</button>
          <button type="button" className={buttonClass} onClick={() => insert("<table><tbody><tr><th>Cột 1</th><th>Cột 2</th></tr><tr><td>Nhập nội dung</td><td>Nhập nội dung</td></tr></tbody></table><p><br></p>")}>Bảng</button>
          <button type="button" className={buttonClass} onClick={() => command("insertHorizontalRule")}>Đường kẻ</button>
          <button type="button" className={buttonClass} title="Xóa định dạng" onClick={() => command("removeFormat")}>Xóa kiểu</button>
          <button type="button" className={buttonClass} title="Hoàn tác" onClick={() => command("undo")}>↶</button>
          <button type="button" className={buttonClass} title="Làm lại" onClick={() => command("redo")}>↷</button>
        </>}
      </div>
      <div className="grid lg:grid-cols-2">
        <div className="min-w-0">
          {sourceMode ? (
            <textarea aria-label="Mã HTML bài viết" value={isHtmlBlogContent(value) ? getBlogHtml(value) : editorHtml(value)} onChange={(event) => { const next = BLOG_HTML_PREFIX + event.target.value; lastEmitted.current = next; onChange(next); }} spellCheck={false} className="min-h-[420px] w-full resize-y bg-neutral-950 p-4 font-mono text-xs leading-6 text-neutral-100 outline-none" placeholder="Dán hoặc sửa mã HTML tại đây..." />
          ) : (
            <div ref={editorRef} contentEditable suppressContentEditableWarning onInput={emit} onPaste={paste} onMouseUp={rememberSelection} onKeyUp={rememberSelection} onBlur={rememberSelection} aria-label="Soạn nội dung bài viết" role="textbox" aria-multiline="true" className="blog-rich-content min-h-[420px] bg-neutral-100 p-5 text-sm text-neutral-900 outline-none dark:bg-[#1a1a1a] dark:text-white sm:text-base" data-placeholder="Viết bài hoặc dán nội dung HTML vào đây..." />
          )}
        </div>
        <div className="min-h-[420px] min-w-0 overflow-y-auto border-t border-neutral-700 bg-neutral-100 p-5 text-neutral-900 dark:bg-[#1a1a1a] dark:text-white lg:border-l lg:border-t-0">{preview}</div>
      </div>
    </div>
  );
}
