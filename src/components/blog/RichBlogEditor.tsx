"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type MouseEvent, type ReactNode } from "react";
import { marked } from "marked";
import { BLOG_HTML_PREFIX, getBlogHtml, isHtmlBlogContent, sanitizeBlogHtml, slugifyBlogImageName } from "@/lib/blog-html";

interface Props {
  value: string;
  onChange: (value: string) => void;
  onImagePendingChange: (pending: boolean) => void;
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
const IMAGE_WIDTH_MIN = 120;
const IMAGE_WIDTH_MAX = 1200;
type ImageAlign = "left" | "center" | "right";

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

export default function RichBlogEditor({ value, onChange, onImagePendingChange, preview }: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const selectedImageRef = useRef<HTMLImageElement | null>(null);
  const selectedTableRef = useRef<HTMLTableElement | null>(null);
  const rangeRef = useRef<Range | null>(null);
  const lastEmitted = useRef<string | null>(null);
  const [sourceMode, setSourceMode] = useState(false);
  const [pendingImage, setPendingImage] = useState<{ src: string; fileName: string } | null>(null);
  const [imageName, setImageName] = useState("");
  const [imageWidth, setImageWidth] = useState("");
  const [imageAlign, setImageAlign] = useState<ImageAlign>("center");
  const [selectedImageWidth, setSelectedImageWidth] = useState<string | null>(null);
  const [selectedImageAlign, setSelectedImageAlign] = useState<ImageAlign>("center");
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");

  useEffect(() => {
    onImagePendingChange(imageBusy || Boolean(pendingImage));
    return () => onImagePendingChange(false);
  }, [imageBusy, pendingImage, onImagePendingChange]);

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

  function alignContent(alignment: "left" | "center" | "right") {
    const table = selectedTableRef.current;
    if (table && editorRef.current?.contains(table)) {
      if (alignment === "left") table.removeAttribute("data-table-align");
      else table.setAttribute("data-table-align", alignment);
      emit();
      return;
    }
    command(`justify${alignment[0].toUpperCase()}${alignment.slice(1)}`);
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
    const name = window.prompt("Tên ảnh mô tả nội dung (dùng làm alt text):");
    if (!name?.trim()) return;
    insert(`<img src="${escapeAttribute(url.trim())}" alt="${escapeAttribute(name.trim())}" title="${escapeAttribute(name.trim())}" data-image-name="${escapeAttribute(name.trim())}">`);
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
    if (!pendingImage || name.length < 3) {
      setImageError("Hãy nhập tên ảnh mô tả rõ nội dung, tối thiểu 3 ký tự.");
      return;
    }
    if (!validImageWidth(imageWidth)) {
      setImageError(`Chiều rộng ảnh phải từ ${IMAGE_WIDTH_MIN} đến ${IMAGE_WIDTH_MAX} px hoặc để trống.`);
      return;
    }
    const safeName = escapeAttribute(name);
    const widthAttribute = imageWidth ? ` width="${imageWidth}"` : "";
    const alignAttribute = imageAlign === "center" ? "" : ` data-image-align="${imageAlign}"`;
    insert(`<p><img src="${pendingImage.src}" alt="${safeName}" title="${safeName}" data-image-name="${safeName}"${widthAttribute}${alignAttribute}></p><p><br></p>`);
    setPendingImage(null);
    setImageName("");
    setImageWidth("");
    setImageAlign("center");
    setImageError("");
  }

  function selectImage(event: MouseEvent<HTMLDivElement>) {
    const image = event.target instanceof HTMLImageElement ? event.target : null;
    const clickedTable = event.target instanceof Element ? event.target.closest<HTMLTableElement>("table") : null;
    const tableBesideClick = !clickedTable && event.target === editorRef.current
      ? Array.from(editorRef.current.querySelectorAll<HTMLTableElement>("table")).find((table) => {
          const rect = table.getBoundingClientRect();
          return event.clientY >= rect.top && event.clientY <= rect.bottom;
        })
      : null;
    selectedTableRef.current = clickedTable || tableBesideClick || null;
    selectedImageRef.current = image;
    setSelectedImageWidth(image ? image.getAttribute("width") || "" : null);
    setSelectedImageAlign(image?.getAttribute("data-image-align") === "left" ? "left" : image?.getAttribute("data-image-align") === "right" ? "right" : "center");
    setImageError("");
  }

  function applySelectedImageSettings() {
    const image = selectedImageRef.current;
    if (!image || selectedImageWidth === null) return;
    if (!validImageWidth(selectedImageWidth)) {
      setImageError(`Chiều rộng ảnh phải từ ${IMAGE_WIDTH_MIN} đến ${IMAGE_WIDTH_MAX} px hoặc để trống.`);
      return;
    }
    if (selectedImageWidth) image.setAttribute("width", selectedImageWidth);
    else image.removeAttribute("width");
    if (selectedImageAlign === "center") image.removeAttribute("data-image-align");
    else image.setAttribute("data-image-align", selectedImageAlign);
    image.style.removeProperty("width");
    emit();
    setImageError("");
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
          <select title="Kiểu đoạn" aria-label="Kiểu đoạn" className={buttonClass} defaultValue="" onChange={(event) => { if (event.currentTarget.value) command("formatBlock", event.currentTarget.value); event.currentTarget.value = ""; }}>
            <option value="" disabled>Kiểu đoạn</option>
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
          <select title="Cỡ chữ" aria-label="Cỡ chữ" className={buttonClass} defaultValue="" onChange={(event) => { if (event.currentTarget.value) command("fontSize", event.currentTarget.value); event.currentTarget.value = ""; }}>
            <option value="" disabled>Cỡ chữ</option>
            <option value="1">Rất nhỏ</option><option value="2">Nhỏ</option><option value="3">Thường</option>
            <option value="4">Lớn</option><option value="5">Rất lớn</option><option value="6">Cực lớn</option>
          </select>
          <label className={buttonClass} title="Màu chữ">Màu chữ <input type="color" className="ml-1 h-4 w-5 cursor-pointer align-middle" onChange={(event) => command("foreColor", event.target.value)} /></label>
          <label className={buttonClass} title="Màu nền chữ">Tô màu <input type="color" className="ml-1 h-4 w-5 cursor-pointer align-middle" defaultValue="#fff2a8" onChange={(event) => command("hiliteColor", event.target.value)} /></label>
          <button type="button" className={buttonClass} title="Danh sách dấu chấm" onClick={() => command("insertUnorderedList")}>• Danh sách</button>
          <button type="button" className={buttonClass} title="Danh sách đánh số" onClick={() => command("insertOrderedList")}>1. Danh sách</button>
          <button type="button" className={buttonClass} title="Căn trái chữ hoặc bảng đang chọn" onClick={() => alignContent("left")}>Trái</button>
          <button type="button" className={buttonClass} title="Căn giữa chữ hoặc bảng đang chọn" onClick={() => alignContent("center")}>Giữa</button>
          <button type="button" className={buttonClass} title="Căn phải chữ hoặc bảng đang chọn" onClick={() => alignContent("right")}>Phải</button>
          <button type="button" className={buttonClass} title="Căn đều" onClick={() => command("justifyFull")}>Đều</button>
          <button type="button" className={buttonClass} title="Thụt lề" onClick={() => command("indent")}>Thụt lề</button>
          <button type="button" className={buttonClass} title="Giảm thụt lề" onClick={() => command("outdent")}>Giảm lề</button>
          <button type="button" className={buttonClass} onClick={addLink}>Liên kết</button>
          <label className={`${buttonClass} cursor-pointer`} title="Chọn ảnh từ máy để chèn vào bài">{imageBusy ? "Đang nén ảnh..." : "Tải ảnh lên"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" disabled={imageBusy} onChange={(event) => void chooseImage(event)} /></label>
          <button type="button" className={buttonClass} onClick={addImage}>Ảnh URL</button>
          <button type="button" className={buttonClass} onClick={() => insert("<table><tbody><tr><th>Cột 1</th><th>Cột 2</th></tr><tr><td>Nhập nội dung</td><td>Nhập nội dung</td></tr></tbody></table><p><br></p>")}>Bảng</button>
          <button type="button" className={buttonClass} onClick={() => command("insertHorizontalRule")}>Đường kẻ</button>
          <button type="button" className={buttonClass} title="Xóa định dạng" onClick={() => command("removeFormat")}>Xóa kiểu</button>
          <button type="button" className={buttonClass} title="Hoàn tác" onClick={() => command("undo")}>↶</button>
          <button type="button" className={buttonClass} title="Làm lại" onClick={() => command("redo")}>↷</button>
        </>}
      </div>
      {pendingImage && <div role="dialog" aria-label="Đặt tên và chọn cỡ ảnh trong bài viết" className="flex flex-wrap items-center gap-3 border-b border-neutral-700 bg-neutral-950 p-3">
        <img src={pendingImage.src} alt="Ảnh sắp chèn" className="h-20 w-28 rounded object-cover" />
        <div className="min-w-[220px] flex-1 space-y-1">
          <label htmlFor="inline-blog-image-name" className="block text-xs font-semibold text-neutral-200">Tên ảnh mô tả nội dung (bắt buộc)</label>
          <input id="inline-blog-image-name" value={imageName} onChange={(event) => { setImageName(event.target.value); setImageError(""); }} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} maxLength={120} className="w-full rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500" placeholder="Ví dụ: giao diện website cá nhân" />
          <p className="text-xs text-neutral-500">{pendingImage.fileName} → {slugifyBlogImageName(imageName || pendingImage.fileName)}.webp · Tên này cũng là alt text.</p>
          <label htmlFor="inline-blog-image-width" className="block pt-2 text-xs font-semibold text-neutral-200">Chiều rộng ảnh (px, tùy chọn)</label>
          <input id="inline-blog-image-width" type="number" min={IMAGE_WIDTH_MIN} max={IMAGE_WIDTH_MAX} step="1" value={imageWidth} onChange={(event) => { setImageWidth(event.target.value); setImageError(""); }} className="w-40 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500" placeholder="Mặc định" />
          <p className="text-xs text-neutral-500">Để trống để ảnh giữ kích thước mặc định. Ảnh vẫn tự co trên màn hình nhỏ.</p>
          <label htmlFor="inline-blog-image-align" className="block pt-2 text-xs font-semibold text-neutral-200">Căn ảnh</label>
          <select id="inline-blog-image-align" value={imageAlign} onChange={(event) => setImageAlign(event.target.value as ImageAlign)} className="w-40 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500">
            <option value="left">Căn trái</option><option value="center">Căn giữa</option><option value="right">Căn phải</option>
          </select>
        </div>
        <button type="button" className={buttonClass} onClick={() => { setPendingImage(null); setImageError(""); }}>Hủy</button>
        <button type="button" className="rounded bg-amber-500 px-3 py-2 text-xs font-bold text-black hover:bg-amber-400" onClick={insertUploadedImage}>Chèn ảnh</button>
      </div>}
      {!sourceMode && selectedImageWidth !== null && <div className="flex flex-wrap items-end gap-3 border-b border-neutral-700 bg-neutral-950 p-3 text-neutral-200">
        <label htmlFor="selected-blog-image-width" className="space-y-1 text-xs font-semibold">Cỡ ảnh đang chọn (px)
          <input id="selected-blog-image-width" type="number" min={IMAGE_WIDTH_MIN} max={IMAGE_WIDTH_MAX} step="1" value={selectedImageWidth} onChange={(event) => { setSelectedImageWidth(event.target.value); setImageError(""); }} className="block w-40 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500" placeholder="Mặc định" />
        </label>
        <label htmlFor="selected-blog-image-align" className="space-y-1 text-xs font-semibold">Căn ảnh
          <select id="selected-blog-image-align" value={selectedImageAlign} onChange={(event) => setSelectedImageAlign(event.target.value as ImageAlign)} className="block w-36 rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-amber-500">
            <option value="left">Trái</option><option value="center">Giữa</option><option value="right">Phải</option>
          </select>
        </label>
        <button type="button" className={buttonClass} onClick={applySelectedImageSettings}>Áp dụng</button>
        <button type="button" className={buttonClass} onClick={() => { selectedImageRef.current?.removeAttribute("width"); selectedImageRef.current?.removeAttribute("data-image-align"); selectedImageRef.current?.style.removeProperty("width"); setSelectedImageWidth(""); setSelectedImageAlign("center"); emit(); setImageError(""); }}>Mặc định</button>
      </div>}
      {imageError && <p role="alert" className="border-b border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-300">{imageError}</p>}
      <div className="grid lg:grid-cols-2">
        <div className="h-[70vh] min-h-[420px] max-h-[720px] min-w-0 overflow-y-auto">
          {sourceMode ? (
            <textarea aria-label="Mã HTML bài viết" value={isHtmlBlogContent(value) ? getBlogHtml(value) : editorHtml(value)} onChange={(event) => { const next = BLOG_HTML_PREFIX + event.target.value; lastEmitted.current = next; onChange(next); }} spellCheck={false} className="h-full min-h-[420px] w-full resize-none bg-neutral-950 p-4 font-mono text-xs leading-6 text-neutral-100 outline-none" placeholder="Dán hoặc sửa mã HTML tại đây..." />
          ) : (
            <div ref={editorRef} contentEditable suppressContentEditableWarning onInput={emit} onPaste={paste} onClick={selectImage} onMouseUp={rememberSelection} onKeyUp={() => { rememberSelection(); const node = window.getSelection()?.anchorNode; selectedTableRef.current = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLTableElement>("table") || null; }} onBlur={rememberSelection} aria-label="Soạn nội dung bài viết" role="textbox" aria-multiline="true" className="blog-rich-content min-h-full bg-neutral-100 p-5 text-sm text-neutral-900 outline-none dark:bg-[#1a1a1a] dark:text-white sm:text-base" data-placeholder="Viết bài hoặc dán nội dung HTML vào đây..." />
          )}
        </div>
        <div className="h-[70vh] min-h-[420px] max-h-[720px] min-w-0 overflow-y-auto border-t border-neutral-700 bg-neutral-100 p-5 text-neutral-900 dark:bg-[#1a1a1a] dark:text-white lg:border-l lg:border-t-0">{preview}</div>
      </div>
    </div>
  );
}
