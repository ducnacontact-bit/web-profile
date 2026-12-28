"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Edit3, ExternalLink, Plus, Save, Trash2, Upload } from "lucide-react";
import BlogContent from "@/components/blog/BlogContent";

interface BlogPostItem {
  id: number;
  title: string;
  titleEn: string | null;
  excerpt: string;
  excerptEn: string | null;
  image: string;
  content: string | null;
  contentEn: string | null;
  published: boolean;
  createdAt: string;
}

interface BlogForm {
  title: string;
  titleEn: string;
  excerpt: string;
  excerptEn: string;
  image: string;
  content: string;
  contentEn: string;
  published: boolean;
}

const emptyForm: BlogForm = {
  title: "",
  titleEn: "",
  excerpt: "",
  excerptEn: "",
  image: "",
  content: "",
  contentEn: "",
  published: true,
};

const inputClass = "w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-sm text-white outline-none focus:border-neutral-400";

async function readApiJson(response: Response) {
  if (!response.headers.get("content-type")?.includes("json")) {
    if (response.status === 413) {
      throw new Error("Ảnh hoặc nội dung quá lớn để gửi lên máy chủ. Hãy chọn ảnh nhỏ hơn.");
    }
    throw new Error(`Máy chủ trả về trang lỗi thay vì JSON (HTTP ${response.status}). Vui lòng tải lại trang rồi thử lại.`);
  }
  return response.json();
}

async function compressCover(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1400 / bitmap.width, 1400 / bitmap.height);
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Không thể xử lý ảnh trên trình duyệt này.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/webp", 0.75);
    });
    if (!blob || blob.size > 2 * 1024 * 1024) {
      throw new Error("Ảnh vẫn quá lớn sau khi nén. Hãy dùng ảnh nhỏ hơn hoặc dán URL ảnh.");
    }

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Không thể đọc ảnh đã nén."));
      reader.readAsDataURL(blob);
    });
  } finally {
    bitmap.close();
  }
}

async function getPosts(): Promise<BlogPostItem[]> {
  const response = await fetch("/api/blog", { cache: "no-store" });
  if (!response.ok) throw new Error("Không thể tải danh sách bài viết.");
  const result = await readApiJson(response);
  if (!Array.isArray(result)) throw new Error("Dữ liệu bài viết không hợp lệ.");
  return result;
}

export default function BlogsTab() {
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [form, setForm] = useState<BlogForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const fetchPosts = useCallback(async () => {
    try {
      setPosts(await getPosts());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể tải bài viết.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getPosts()
      .then((result) => {
        if (active) setPosts(result);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Không thể tải bài viết.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  function update<K extends keyof BlogForm>(field: K, value: BlogForm[K]) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setNotice("");
  }

  function startNew() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setNotice("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startEdit(post: BlogPostItem) {
    setEditingId(post.id);
    setForm({
      title: post.title,
      titleEn: post.titleEn || "",
      excerpt: post.excerpt,
      excerptEn: post.excerptEn || "",
      image: post.image,
      content: post.content || "",
      contentEn: post.contentEn || "",
      published: post.published,
    });
    setError("");
    setNotice("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function insertMarkdown(before: string, after = "", placeholder = "Nội dung") {
    const textarea = editorRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = form.content.slice(start, end) || placeholder;
    const inserted = `${before}${selected}${after}`;
    update("content", form.content.slice(0, start) + inserted + form.content.slice(end));
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  }

  async function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn tệp ảnh.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      update("image", await compressCover(file));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể xử lý ảnh.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function savePost(publish: boolean) {
    setError("");
    setNotice("");
    if (!form.title.trim()) {
      setError("Vui lòng nhập tiêu đề.");
      return;
    }
    if (publish && (!form.excerpt.trim() || !form.image.trim() || !form.content.trim())) {
      setError("Để đăng bài, hãy nhập mô tả, ảnh bìa và nội dung.");
      return;
    }
    if (uploading) {
      setError("Vui lòng đợi ảnh tải xong trước khi lưu.");
      return;
    }

    const payload = JSON.stringify({ ...form, published: publish });
    if (new Blob([payload]).size > 3.5 * 1024 * 1024) {
      setError("Bài viết vượt giới hạn gửi lên máy chủ. Hãy giảm dung lượng ảnh hoặc dùng URL ảnh.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(editingId ? `/api/blog/${editingId}` : "/api/blog", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      const result = await readApiJson(response);
      if (!response.ok) throw new Error(result.error || "Không thể lưu bài viết.");
      setEditingId(result.id);
      setForm((previous) => ({
        ...previous,
        titleEn: result.titleEn || previous.titleEn,
        excerptEn: result.excerptEn || previous.excerptEn,
        published: result.published,
      }));
      setNotice(result.published ? "Đã đăng bài viết." : "Đã lưu bản nháp.");
      await fetchPosts();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu bài viết.");
    } finally {
      setSaving(false);
    }
  }

  async function publishDraft(post: BlogPostItem) {
    setError("");
    setNotice("");
    if (!post.title.trim() || !post.excerpt.trim() || !post.image.trim() || !post.content?.trim()) {
      startEdit(post);
      setError("Bài nháp cần có tiêu đề, mô tả, ảnh bìa và nội dung trước khi xuất bản.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/blog/${post.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: true }),
      });
      const result = await readApiJson(response);
      if (!response.ok) throw new Error(result.error || "Không thể xuất bản bài viết.");
      if (editingId === post.id) setForm((previous) => ({ ...previous, published: true }));
      await fetchPosts();
      setNotice("Đã đăng bài viết.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể xuất bản bài viết.");
    } finally {
      setSaving(false);
    }
  }

  async function deletePost(id: number) {
    if (!window.confirm("Bạn có chắc muốn xóa bài viết này?")) return;
    setError("");
    try {
      const response = await fetch(`/api/blog/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Không thể xóa bài viết.");
      if (editingId === id) startNew();
      await fetchPosts();
      setNotice("Đã xóa bài viết.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể xóa bài viết.");
    }
  }

  const tools = [
    { label: "H2", title: "Tiêu đề H2", before: "\n# ", after: "\n", placeholder: "Tiêu đề H2" },
    { label: "H3", title: "Tiêu đề H3", before: "\n## ", after: "\n", placeholder: "Tiêu đề H3" },
    { label: "H4", title: "Tiêu đề H4", before: "\n### ", after: "\n", placeholder: "Tiêu đề H4" },
    { label: "B", title: "Chữ đậm", before: "**", after: "**", placeholder: "Chữ đậm" },
    { label: "I", title: "Chữ nghiêng", before: "*", after: "*", placeholder: "Chữ nghiêng" },
    { label: "U", title: "Gạch chân", before: "++", after: "++", placeholder: "Chữ gạch chân" },
    { label: "S", title: "Gạch ngang chữ", before: "~~", after: "~~", placeholder: "Chữ gạch ngang" },
    { label: "Tô sáng", title: "Tô sáng chữ", before: "==", after: "==", placeholder: "Chữ tô sáng" },
    { label: "•", title: "Danh sách dấu chấm", before: "\n- ", after: "\n", placeholder: "Mục trong danh sách" },
    { label: "1.", title: "Danh sách đánh số", before: "\n1. ", after: "\n", placeholder: "Mục trong danh sách" },
    { label: "❝", title: "Trích dẫn", before: "\n> ", after: "\n", placeholder: "Trích dẫn" },
    { label: "🔗", title: "Liên kết", before: "[", after: "](https://example.com)", placeholder: "Tên liên kết" },
    { label: "Ảnh", title: "Ảnh trong bài", before: "\n![", after: "](https://example.com/image.jpg)\n", placeholder: "Mô tả ảnh" },
    { label: "Mã", title: "Mã trong dòng", before: "`", after: "`", placeholder: "Đoạn mã" },
    { label: "</>", title: "Khối mã", before: "\n```\n", after: "\n```\n", placeholder: "Dán mã tại đây" },
    { label: "Bảng", title: "Bảng hai cột", before: "\n\n| Cột 1 | Cột 2 |\n| --- | --- |\n| ", after: " |\n\n", placeholder: "Giá trị 1 | Giá trị 2" },
    { label: "—", title: "Đường phân cách", before: "\n\n---\n\n", after: "", placeholder: "" },
  ];

  return (
    <div className="space-y-6 text-neutral-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Bài viết Blog</h2>
          <p className="mt-1 text-xs text-neutral-400">Viết bài, lưu nháp và xuất bản tại /blog.</p>
        </div>
        <button type="button" onClick={startNew} className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200">
          <Plus size={15} /> Bài viết mới
        </button>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/30 p-3 text-sm text-emerald-300">{notice}</p>}

      <div ref={formRef} className="rounded-2xl border border-neutral-800 bg-[#121215] p-4 sm:p-6">
        <form onSubmit={(event) => { event.preventDefault(); void savePost(true); }} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold">{editingId ? `Chỉnh sửa bài viết #${editingId}` : "Viết bài mới"}</h3>
            <span className="text-xs text-neutral-400">{editingId ? (form.published ? "Đã xuất bản" : "Bản nháp") : "Bài viết mới"}</span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <label className="space-y-1.5 text-xs font-medium text-neutral-300">Tiêu đề tiếng Việt
              <input value={form.title} onChange={(event) => update("title", event.target.value)} className={inputClass} placeholder="Nhập tiêu đề bài viết" />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-neutral-300">Mô tả ngắn
              <textarea value={form.excerpt} onChange={(event) => update("excerpt", event.target.value)} rows={2} className={inputClass} placeholder="Tóm tắt nội dung hiển thị trong danh sách" />
            </label>
          </div>

          <div className="rounded-xl border border-neutral-700 bg-neutral-900 p-4">
            <p className="text-xs font-semibold text-neutral-400">Xem trước kết quả tìm kiếm</p>
            <p className="mt-3 truncate text-xs text-emerald-400">www.ducngx.online/blog/{editingId || "bai-viet-moi"}</p>
            <p className="mt-1 line-clamp-2 text-base font-medium text-blue-400">{form.title.trim() || "Tiêu đề bài viết"}</p>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-400">{form.excerpt.trim() || "Mô tả ngắn của bài viết sẽ xuất hiện ở đây."}</p>
            <p className="mt-3 text-xs text-neutral-500">Tiêu đề và mô tả này được dùng trong thẻ SEO và khi chia sẻ bài viết. Hãy viết rõ chủ đề chính của bài.</p>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_180px]">
            <div className="space-y-2">
              <label htmlFor="blog-cover" className="block text-xs font-medium text-neutral-300">Ảnh bìa</label>
              <input id="blog-cover" value={form.image.startsWith("data:") ? "" : form.image} onChange={(event) => update("image", event.target.value)} className={inputClass} placeholder={form.image.startsWith("data:") ? "Đã tải ảnh từ máy lên" : "Dán URL ảnh hoặc tải ảnh lên"} />
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-700 px-3 py-2 text-xs hover:bg-neutral-800">
                <Upload size={14} /> {uploading ? "Đang nén ảnh..." : "Chọn ảnh từ máy"}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" />
              </label>
              {form.image && <button type="button" onClick={() => update("image", "")} className="ml-3 text-xs text-neutral-400 hover:text-white">Xóa ảnh</button>}
            </div>
            <div className="h-28 overflow-hidden rounded-lg bg-neutral-900">
              {form.image ? <img src={form.image} alt="Xem trước ảnh bìa" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-neutral-500">Chưa có ảnh</div>}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="blog-content" className="block text-xs font-medium text-neutral-300">Nội dung bài viết</label>
            <div className="flex flex-wrap gap-1.5 rounded-t-lg border border-b-0 border-neutral-700 bg-neutral-900 p-2">
              {tools.map((tool) => <button key={tool.title} type="button" title={tool.title} aria-label={tool.title} onClick={() => insertMarkdown(tool.before, tool.after, tool.placeholder)} className="rounded border border-transparent px-2.5 py-1.5 text-xs font-semibold text-neutral-200 hover:border-neutral-600 hover:bg-neutral-700">{tool.label}</button>)}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <textarea id="blog-content" ref={editorRef} value={form.content} onChange={(event) => update("content", event.target.value)} rows={20} className={`${inputClass} min-h-[420px] resize-y rounded-t-none font-mono text-xs leading-6`} placeholder="Viết nội dung tại đây. Dùng thanh công cụ để thêm tiêu đề, danh sách, liên kết, ảnh..." />
              <div className="min-h-[420px] overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-100 p-5 text-neutral-900 dark:bg-[#1a1a1a] dark:text-white">
                <p className="mb-4 border-b border-neutral-300 pb-2 text-xs font-semibold uppercase tracking-widest text-neutral-500 dark:border-neutral-700">Xem trước bài viết</p>
                {form.content.trim() ? <BlogContent content={form.content} /> : <p className="text-xs text-neutral-500">Nội dung sẽ hiện ở đây khi bạn viết.</p>}
              </div>
            </div>
            <p className="text-xs text-neutral-500">Dùng dòng trống để tách đoạn. Bài viết được hiển thị đúng định dạng tại /blog.</p>
          </div>

          <details className="rounded-lg border border-neutral-800 p-4">
            <summary className="cursor-pointer text-xs font-semibold text-neutral-300">Nội dung tiếng Anh (tùy chọn)</summary>
            <p className="mt-2 text-xs text-neutral-500">Tiêu đề và mô tả sẽ được dịch tự động nếu để trống. Nội dung tiếng Anh cần nhập riêng; nếu bỏ trống, trang sẽ hiển thị nội dung tiếng Việt.</p>
            <div className="mt-4 space-y-3">
              <input value={form.titleEn} onChange={(event) => update("titleEn", event.target.value)} className={inputClass} placeholder="English title" />
              <textarea value={form.excerptEn} onChange={(event) => update("excerptEn", event.target.value)} rows={2} className={inputClass} placeholder="English excerpt" />
              <textarea value={form.contentEn} onChange={(event) => update("contentEn", event.target.value)} rows={10} className={`${inputClass} font-mono text-xs`} placeholder="English article content (Markdown)" />
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-800 pt-4">
            <span className="text-xs text-neutral-500">Chọn cách lưu bài viết.</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void savePost(false)} disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 px-5 py-2.5 text-xs font-bold text-neutral-200 hover:bg-neutral-800 disabled:opacity-50">
                <Save size={15} /> Lưu bản nháp
              </button>
              <button type="submit" disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-xs font-bold text-black hover:bg-neutral-200 disabled:opacity-50">
                <Save size={15} /> {saving ? "Đang lưu..." : "Lưu và xuất bản"}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-[#121215] p-4 sm:p-6">
        <h3 className="mb-4 text-sm font-semibold">Danh sách bài viết ({posts.length})</h3>
        {loading ? <p className="text-xs text-neutral-500">Đang tải...</p> : posts.length === 0 ? <p className="text-xs text-neutral-500">Chưa có bài viết nào.</p> : (
          <div className="space-y-3">
            {posts.map((post) => (
              <div key={post.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-900 p-3">
                <div className="flex min-w-0 items-center gap-3">
                  {post.image ? <img src={post.image} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" /> : <div className="h-14 w-14 shrink-0 rounded-lg bg-neutral-800" />}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{post.title}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-neutral-500">{post.excerpt || "Chưa có mô tả"}</p>
                    <span className={`mt-1 inline-block text-[11px] ${post.published ? "text-emerald-400" : "text-amber-400"}`}>{post.published ? "Đã xuất bản" : "Bản nháp"}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {post.published && <Link href={`/blog/${post.id}`} target="_blank" title="Xem bài viết" className="rounded-lg p-2 text-neutral-300 hover:bg-neutral-800"><ExternalLink size={16} /></Link>}
                  {!post.published && <button type="button" onClick={() => void publishDraft(post)} disabled={saving} className="rounded-lg border border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-950/40 disabled:opacity-50">Xuất bản</button>}
                  <button type="button" onClick={() => startEdit(post)} title="Chỉnh sửa" className="rounded-lg p-2 text-sky-400 hover:bg-neutral-800"><Edit3 size={16} /></button>
                  <button type="button" onClick={() => void deletePost(post.id)} title="Xóa" className="rounded-lg p-2 text-rose-400 hover:bg-neutral-800"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
