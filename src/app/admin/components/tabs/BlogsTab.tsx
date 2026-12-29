"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Edit3, ExternalLink, Plus, Save, Trash2, Upload } from "lucide-react";
import BlogContent from "@/components/blog/BlogContent";
import RichBlogEditor from "@/components/blog/RichBlogEditor";
import { hasBlogContent } from "@/lib/blog-html";
import PinnedBlogsPanel from "./PinnedBlogsPanel";
import { slugifyBlogTitle } from "@/lib/blog-slugs";
import { BLOG_TITLE_SIZE_MAX, BLOG_TITLE_SIZE_MIN } from "@/lib/blog-title-size";

interface BlogPostItem {
  id: number;
  title: string;
  slug: string;
  titleEn: string | null;
  excerpt: string;
  excerptEn: string | null;
  image: string;
  published: boolean;
  createdAt: string;
}

interface BlogPostDetail extends BlogPostItem {
  titleSize: number | null;
  content: string | null;
  contentEn: string | null;
}

interface BlogPage {
  items: BlogPostItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface BlogForm {
  title: string;
  titleSize: string;
  slug: string;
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
  titleSize: "",
  slug: "",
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

async function getPosts(page: number): Promise<BlogPage> {
  const response = await fetch(`/api/blog?page=${page}`, { cache: "no-store" });
  const result = await readApiJson(response);
  if (!response.ok) throw new Error(result.error || "Không thể tải danh sách bài viết.");
  if (!result || !Array.isArray(result.items)) throw new Error("Dữ liệu bài viết không hợp lệ.");
  return result as BlogPage;
}

async function getPostForEdit(id: number): Promise<BlogPostDetail> {
  const response = await fetch(`/api/blog/${id}?view=admin`, { cache: "no-store" });
  const result = await readApiJson(response);
  if (!response.ok) throw new Error(result.error || "Không thể mở bài viết.");
  return result as BlogPostDetail;
}

export default function BlogsTab() {
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalPosts, setTotalPosts] = useState(0);
  const [pageSize, setPageSize] = useState(5);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [form, setForm] = useState<BlogForm>(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editorVersion, setEditorVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [inlineImagePending, setInlineImagePending] = useState(false);
  const [openingPost, setOpeningPost] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const editRequestRef = useRef(0);
  const listRequestRef = useRef(0);

  const fetchPosts = useCallback(async (requestedPage: number) => {
    const requestId = ++listRequestRef.current;
    try {
      const result = await getPosts(requestedPage);
      if (requestId !== listRequestRef.current) return;
      setPosts(result.items);
      setTotalPages(result.totalPages);
      setTotalPosts(result.total);
      setPageSize(result.pageSize);
      if (result.page !== requestedPage) setPage(result.page);
    } catch (caught) {
      if (requestId === listRequestRef.current) setError(caught instanceof Error ? caught.message : "Không thể tải bài viết.");
    } finally {
      if (requestId === listRequestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const requestId = ++listRequestRef.current;
    getPosts(page)
      .then((result) => {
        if (requestId !== listRequestRef.current) return;
        setPosts(result.items);
        setTotalPages(result.totalPages);
        setTotalPosts(result.total);
        setPageSize(result.pageSize);
        if (result.page !== page) setPage(result.page);
      })
      .catch((caught) => {
        if (requestId === listRequestRef.current) setError(caught instanceof Error ? caught.message : "Không thể tải bài viết.");
      })
      .finally(() => {
        if (requestId === listRequestRef.current) setLoading(false);
      });
  }, [page]);

  function changePage(nextPage: number) {
    if (nextPage === page || loading) return;
    setLoading(true);
    setPage(nextPage);
  }

  function update<K extends keyof BlogForm>(field: K, value: BlogForm[K]) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setNotice("");
  }

  function updateTitle(title: string) {
    setForm((previous) => ({
      ...previous,
      title,
      slug: !editingId && (!previous.slug || previous.slug === slugifyBlogTitle(previous.title))
        ? (title.trim() ? slugifyBlogTitle(title) : "")
        : previous.slug,
    }));
    setNotice("");
  }

  function clearEditor() {
    editRequestRef.current++;
    setOpeningPost(false);
    setEditingId(null);
    setForm(emptyForm);
    setInlineImagePending(false);
    setEditorVersion((version) => version + 1);
  }

  function startNew() {
    clearEditor();
    setError("");
    setNotice("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function startEdit(post: BlogPostItem) {
    const requestId = ++editRequestRef.current;
    setOpeningPost(true);
    setError("");
    setNotice("");
    try {
      const detail = await getPostForEdit(post.id);
      if (requestId !== editRequestRef.current) return;
      setEditingId(detail.id);
      setForm({
        title: detail.title,
        titleSize: detail.titleSize ? String(detail.titleSize) : "",
        slug: detail.slug,
        titleEn: detail.titleEn || "",
        excerpt: detail.excerpt,
        excerptEn: detail.excerptEn || "",
        image: detail.image,
        content: detail.content || "",
        contentEn: detail.contentEn || "",
        published: detail.published,
      });
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (caught) {
      if (requestId === editRequestRef.current) setError(caught instanceof Error ? caught.message : "Không thể mở bài viết.");
    } finally {
      if (requestId === editRequestRef.current) setOpeningPost(false);
    }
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
    if (openingPost) {
      setError("Hãy đợi bài viết mở xong trước khi lưu.");
      return;
    }
    if (!form.title.trim()) {
      setError("Vui lòng nhập tiêu đề.");
      return;
    }
    if (publish && (!form.excerpt.trim() || !form.image.trim() || !hasBlogContent(form.content))) {
      setError("Để đăng bài, hãy nhập mô tả, ảnh bìa và nội dung.");
      return;
    }
    if (uploading || inlineImagePending) {
      setError("Hãy đợi ảnh xử lý xong và bấm Chèn ảnh trước khi lưu bài.");
      return;
    }

    const payload = JSON.stringify({ ...form, published: publish });
    if (new Blob([payload]).size > 3.5 * 1024 * 1024) {
      setError("Bài viết vượt giới hạn gửi lên máy chủ. Hãy giảm dung lượng ảnh hoặc dùng URL ảnh.");
      return;
    }

    setSaving(true);
    try {
      const isNewPost = editingId === null;
      const response = await fetch(editingId ? `/api/blog/${editingId}` : "/api/blog", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      const result = await readApiJson(response);
      if (!response.ok) throw new Error(result.error || "Không thể lưu bài viết.");
      if (publish) {
        clearEditor();
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        setEditingId(result.id);
        setForm((previous) => ({
          ...previous,
          titleSize: result.titleSize ? String(result.titleSize) : "",
          titleEn: result.titleEn || previous.titleEn,
          slug: result.slug || previous.slug,
          excerptEn: result.excerptEn || previous.excerptEn,
          published: result.published,
        }));
      }
      setNotice(result.published ? "Đã đăng bài viết." : "Đã lưu bản nháp.");
      if (isNewPost && page !== 1) {
        setLoading(true);
        setPage(1);
      }
      else await fetchPosts(page);
      setRefreshVersion((version) => version + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu bài viết.");
    } finally {
      setSaving(false);
    }
  }

  async function publishDraft(post: BlogPostItem) {
    setError("");
    setNotice("");
    if (!post.title.trim() || !post.excerpt.trim() || !post.image.trim()) {
      await startEdit(post);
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
      if (editingId === post.id) clearEditor();
      await fetchPosts(page);
      setRefreshVersion((version) => version + 1);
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
      const result = await readApiJson(response);
      if (!response.ok) throw new Error(result.error || "Không thể xóa bài viết.");
      if (editingId === id) startNew();
      await fetchPosts(page);
      setRefreshVersion((version) => version + 1);
      setNotice("Đã xóa bài viết.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể xóa bài viết.");
    }
  }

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

      <PinnedBlogsPanel refreshVersion={refreshVersion} />

      <div ref={formRef} className="rounded-2xl border border-neutral-800 bg-[#121215] p-4 sm:p-6">
        <form onSubmit={(event) => { event.preventDefault(); void savePost(true); }} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold">{openingPost ? "Đang mở bài viết..." : editingId ? `Chỉnh sửa bài viết #${editingId}` : "Viết bài mới"}</h3>
            <span className="text-xs text-neutral-400">{editingId ? (form.published ? "Đã xuất bản" : "Bản nháp") : "Bài viết mới"}</span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <label className="space-y-1.5 text-xs font-medium text-neutral-300">Tiêu đề tiếng Việt
              <input value={form.title} onChange={(event) => updateTitle(event.target.value)} className={inputClass} placeholder="Nhập tiêu đề bài viết" />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-neutral-300">Mô tả ngắn
              <textarea value={form.excerpt} onChange={(event) => update("excerpt", event.target.value)} rows={2} className={inputClass} placeholder="Tóm tắt nội dung hiển thị trong danh sách" />
            </label>
          </div>

          <div className="rounded-xl border border-neutral-700 bg-neutral-900 p-4">
            <label htmlFor="blog-title-size" className="block text-xs font-medium text-neutral-300">Cỡ chữ tiêu đề bài viết (px)</label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <div className="w-36"><input id="blog-title-size" type="number" min={BLOG_TITLE_SIZE_MIN} max={BLOG_TITLE_SIZE_MAX} step="1" value={form.titleSize} onChange={(event) => update("titleSize", event.target.value)} placeholder="Mặc định" className={inputClass} /></div>
              <span className="text-xs text-neutral-500">Từ {BLOG_TITLE_SIZE_MIN} đến {BLOG_TITLE_SIZE_MAX} px. Để trống để dùng cỡ mặc định.</span>
            </div>
          </div>

          <label className="block space-y-1.5 text-xs font-medium text-neutral-300">Đường dẫn SEO
            <div className="flex items-center rounded-lg border border-neutral-700 bg-neutral-900 focus-within:border-neutral-400">
              <span className="shrink-0 pl-3 text-xs text-neutral-500">/blog/</span>
              <input value={form.slug} onChange={(event) => update("slug", event.target.value)} onBlur={() => { if (form.slug.trim()) update("slug", slugifyBlogTitle(form.slug)); }} className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm text-white outline-none" placeholder="ten-bai-viet" />
            </div>
            <span className="block text-xs font-normal text-neutral-500">Tự tạo từ tiêu đề; bạn có thể sửa. Khi đổi đường dẫn, link cũ sẽ chuyển sang link mới.</span>
          </label>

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
            <p className="block text-xs font-medium text-neutral-300">Nội dung bài viết</p>
            <RichBlogEditor key={`${editingId ?? "new"}-${editorVersion}`} value={form.content} onChange={(value) => update("content", value)} onImagePendingChange={setInlineImagePending} preview={
              <div className="mx-auto max-w-[950px]">
                <p className="mb-5 border-b border-neutral-300 pb-2 text-xs font-semibold uppercase tracking-widest text-neutral-500 dark:border-neutral-700">Xem trước bài viết</p>
                <h3 className="break-words text-3xl font-bold leading-tight sm:text-5xl" style={form.titleSize && Number(form.titleSize) >= BLOG_TITLE_SIZE_MIN && Number(form.titleSize) <= BLOG_TITLE_SIZE_MAX ? { fontSize: `clamp(24px, 8vw, ${form.titleSize}px)` } : undefined}>{form.title.trim() || "Tiêu đề bài viết"}</h3>
                <p className="mt-5 text-base leading-7 text-neutral-600 dark:text-neutral-400">{form.excerpt.trim() || "Mô tả ngắn của bài viết sẽ xuất hiện ở đây."}</p>
                <div className="mt-9 aspect-[16/9] overflow-hidden rounded-2xl bg-neutral-200 dark:bg-neutral-800">
                  {form.image ? <img src={form.image} alt={form.title.trim() || "Ảnh bìa bài viết"} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-neutral-500">Chưa có ảnh bìa</div>}
                </div>
                <div className="mt-10">{form.content.trim() ? <BlogContent content={form.content} /> : <p className="text-xs text-neutral-500">Nội dung sẽ hiện ở đây khi bạn viết.</p>}</div>
              </div>
            } />
            <p className="text-xs text-neutral-500">Tải ảnh lên, nhập tên mô tả, chọn cỡ và căn trái/giữa/phải rồi bấm “Chèn ảnh”. Bấm vào ảnh đã chèn để chỉnh lại. Bấm vào bảng hoặc vùng bên cạnh bảng rồi dùng nút Trái/Giữa/Phải để căn cả bảng. Vùng soạn thảo và xem trước cuộn riêng; bạn cũng có thể dán HTML hoặc sửa trong “Mã HTML”.</p>
          </div>

          <details className="rounded-lg border border-neutral-800 p-4">
            <summary className="cursor-pointer text-xs font-semibold text-neutral-300">Nội dung tiếng Anh (tùy chọn)</summary>
            <p className="mt-2 text-xs text-neutral-500">Tiêu đề và mô tả được dịch tự động nếu để trống. Nội dung bài viết cũng sẽ được dịch khi người đọc chọn EN; bạn có thể nhập bản tiếng Anh riêng để chủ động chỉnh câu chữ.</p>
            <div className="mt-4 space-y-3">
              <input value={form.titleEn} onChange={(event) => update("titleEn", event.target.value)} className={inputClass} placeholder="English title" />
              <textarea value={form.excerptEn} onChange={(event) => update("excerptEn", event.target.value)} rows={2} className={inputClass} placeholder="English excerpt" />
              <textarea value={form.contentEn} onChange={(event) => update("contentEn", event.target.value)} rows={10} className={`${inputClass} font-mono text-xs`} placeholder="English article content (Markdown)" />
            </div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-800 pt-4">
            <span className="text-xs text-neutral-500">Chọn cách lưu bài viết.</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void savePost(false)} disabled={saving || uploading || inlineImagePending || openingPost} className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 px-5 py-2.5 text-xs font-bold text-neutral-200 hover:bg-neutral-800 disabled:opacity-50">
                <Save size={15} /> Lưu bản nháp
              </button>
              <button type="submit" disabled={saving || uploading || inlineImagePending || openingPost} className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-xs font-bold text-black hover:bg-neutral-200 disabled:opacity-50">
                <Save size={15} /> {saving ? "Đang lưu..." : "Lưu và xuất bản"}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-[#121215] p-4 sm:p-6">
        <h3 className="mb-4 text-sm font-semibold">Danh sách bài viết ({totalPosts})</h3>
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
                  {post.published && <Link href={`/blog/${post.slug}`} target="_blank" title="Xem bài viết" className="rounded-lg p-2 text-neutral-300 hover:bg-neutral-800"><ExternalLink size={16} /></Link>}
                  {!post.published && <button type="button" onClick={() => void publishDraft(post)} disabled={saving} className="rounded-lg border border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-950/40 disabled:opacity-50">Xuất bản</button>}
                  <button type="button" onClick={() => void startEdit(post)} disabled={openingPost} title="Chỉnh sửa" className="rounded-lg p-2 text-sky-400 hover:bg-neutral-800 disabled:opacity-50"><Edit3 size={16} /></button>
                  <button type="button" onClick={() => void deletePost(post.id)} title="Xóa" className="rounded-lg p-2 text-rose-400 hover:bg-neutral-800"><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
        {totalPosts > 0 && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-800 pt-4">
          <p className="text-xs text-neutral-400">Hiển thị {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalPosts)} / {totalPosts} bài</p>
          {totalPages > 1 && <nav aria-label="Phân trang bài viết" className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => changePage(page - 1)} disabled={loading || page === 1} className="rounded-lg border border-neutral-700 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40">Trước</button>
            {[...new Set([1, page - 1, page, page + 1, totalPages])].filter((number) => number >= 1 && number <= totalPages).sort((a, b) => a - b).map((number) => (
              <button key={number} type="button" onClick={() => changePage(number)} disabled={loading} aria-current={page === number ? "page" : undefined} className={`min-w-9 rounded-lg border px-2.5 py-2 text-xs font-medium disabled:cursor-not-allowed ${page === number ? "border-amber-500 bg-amber-500 text-black" : "border-neutral-700 text-neutral-200 hover:bg-neutral-800"}`}>{number}</button>
            ))}
            <button type="button" onClick={() => changePage(page + 1)} disabled={loading || page === totalPages} className="rounded-lg border border-neutral-700 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40">Sau</button>
          </nav>}
        </div>}
      </div>
    </div>
  );
}
