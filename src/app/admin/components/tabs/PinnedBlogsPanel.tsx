"use client";

import { useEffect, useRef, useState } from "react";
import { Save } from "lucide-react";

interface PostOption {
  id: number;
  title: string;
  published: boolean;
}

interface PinResponse {
  ids: number[];
  configured: boolean;
  error?: string;
}

export default function PinnedBlogsPanel({ posts, postsLoading }: { posts: PostOption[]; postsLoading: boolean }) {
  const [config, setConfig] = useState<PinResponse | null>(null);
  const [ids, setIds] = useState<(number | "")[]>(["", "", "", ""]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const initialized = useRef(false);

  useEffect(() => {
    let active = true;
    fetch("/api/blog/pins", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as PinResponse;
        if (!response.ok) throw new Error(result.error || "Không thể tải bài ghim.");
        if (active) setConfig(result);
      })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Không thể tải bài ghim."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (initialized.current || !config || postsLoading) return;
    const initial = config.configured ? config.ids : posts.filter((post) => post.published).slice(0, 4).map((post) => post.id);
    setIds([0, 1, 2, 3].map((index) => initial[index] || ""));
    initialized.current = true;
  }, [config, posts, postsLoading]);

  async function savePins() {
    setError("");
    setNotice("");
    if (ids.some((id) => id === "") || new Set(ids).size !== 4) {
      setError("Hãy chọn đúng 4 bài khác nhau.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/blog/pins", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const result = await response.json() as PinResponse;
      if (!response.ok) throw new Error(result.error || "Không thể lưu bài ghim.");
      setConfig(result);
      setNotice("Đã ghim cố định 4 bài trên trang chủ.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu bài ghim.");
    } finally {
      setSaving(false);
    }
  }

  const publishedPosts = posts.filter((post) => post.published);
  return (
    <section className="rounded-2xl border border-neutral-800 bg-[#121215] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">Ghim 4 bài trên trang chủ</h3>
          <p className="mt-1 text-xs text-neutral-400">Ô 1 hiển thị lớn; ô 2–4 hiển thị bên cạnh. Bài mới đăng sẽ không tự thay thế bài đã ghim.</p>
        </div>
        <button type="button" onClick={() => void savePins()} disabled={loading || postsLoading || saving || publishedPosts.length < 4} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-50">
          <Save size={14} /> {saving ? "Đang lưu..." : "Lưu 4 bài ghim"}
        </button>
      </div>
      {!loading && !config?.configured && <p className="mt-3 text-xs text-amber-400">Trang chủ đang tạm hiện 4 bài mới nhất. Bấm lưu để cố định các bài bạn chọn.</p>}
      {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
      {notice && <p role="status" className="mt-3 text-xs text-emerald-400">{notice}</p>}
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {ids.map((id, index) => (
          <label key={index} className="space-y-1.5 text-xs font-medium text-neutral-300">
            {index === 0 ? "Ô 1 · Bài nổi bật" : `Ô ${index + 1}`}
            <select value={id} disabled={loading || postsLoading || saving} onChange={(event) => { const next = [...ids]; next[index] = event.target.value ? Number(event.target.value) : ""; setIds(next); setError(""); setNotice(""); }} className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500 disabled:opacity-50">
              <option value="">Chọn bài đã đăng</option>
              {publishedPosts.map((post) => <option key={post.id} value={post.id}>{post.title}</option>)}
            </select>
          </label>
        ))}
      </div>
      {!postsLoading && publishedPosts.length < 4 && <p className="mt-3 text-xs text-neutral-400">Cần ít nhất 4 bài đã xuất bản để ghim đủ 4 ô.</p>}
    </section>
  );
}
