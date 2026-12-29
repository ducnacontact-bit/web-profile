"use client";

import { useEffect, useRef, useState } from "react";
import { Save } from "lucide-react";

interface PostOption {
  id: number;
  title: string;
  image: string;
}

interface PinResponse {
  ids: number[];
  configured: boolean;
  error?: string;
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.headers.get("content-type")?.includes("json")) {
    throw new Error(`Không thể tải dữ liệu ghim (HTTP ${response.status}).`);
  }
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error || "Không thể tải dữ liệu ghim.");
  return result;
}

export default function PinnedBlogsPanel({ refreshVersion }: { refreshVersion: number }) {
  const [config, setConfig] = useState<PinResponse | null>(null);
  const [posts, setPosts] = useState<PostOption[]>([]);
  const [ids, setIds] = useState<(number | "")[]>(["", "", "", ""]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const initialized = useRef(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/blog/pins", { cache: "no-store" }).then((response) => readJson<PinResponse>(response)),
      fetch("/api/blog?view=pin-options", { cache: "no-store" }).then((response) => readJson<PostOption[]>(response)),
    ])
      .then(([nextConfig, nextPosts]) => {
        if (!active) return;
        setConfig(nextConfig);
        setPosts(nextPosts);
        if (!initialized.current) {
          const initial = nextConfig.configured ? nextConfig.ids : nextPosts.slice(0, 4).map((post) => post.id);
          setIds([0, 1, 2, 3].map((index) => initial[index] || ""));
          initialized.current = true;
        }
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Không thể tải bài ghim.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshVersion]);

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
      setConfig(await readJson<PinResponse>(response));
      setNotice("Đã cập nhật 4 bài ghim trên trang chủ.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu bài ghim.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-neutral-800 bg-[#121215] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white">Ghim 4 bài trên trang chủ</h3>
          <p className="mt-1 text-xs leading-5 text-neutral-400">Chọn thứ tự hiển thị. Ô 1 là bài nổi bật lớn, ba ô còn lại nằm bên cạnh.</p>
        </div>
        <button type="button" onClick={() => void savePins()} disabled={loading || saving || posts.length < 4} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-black transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50">
          <Save size={14} /> {saving ? "Đang lưu..." : "Lưu 4 bài ghim"}
        </button>
      </div>

      {!loading && !config?.configured && <p className="mt-3 text-xs text-amber-400">Trang chủ đang hiện 4 bài mới nhất. Bấm lưu để cố định lựa chọn này.</p>}
      {error && <p role="alert" className="mt-3 text-xs text-red-400">{error}</p>}
      {notice && <p role="status" className="mt-3 text-xs text-emerald-400">{notice}</p>}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ids.map((id, index) => {
          const selected = posts.find((post) => post.id === id);
          return (
            <div key={index} className={`min-w-0 overflow-hidden rounded-xl border bg-neutral-900/70 transition-colors ${index === 0 ? "border-amber-500/60" : "border-neutral-700/80"}`}>
              <div className="relative aspect-[16/9] bg-neutral-800">
                {selected ? <img src={selected.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-neutral-500">Chọn bài viết</div>}
                <span className={`absolute left-3 top-3 rounded-md px-2 py-1 text-[11px] font-bold shadow ${index === 0 ? "bg-amber-500 text-black" : "bg-black/80 text-white"}`}>Ô {index + 1}</span>
              </div>
              <div className="space-y-2 p-3">
                <p className="min-h-10 line-clamp-2 text-sm font-semibold leading-5 text-white">{selected?.title || "Chưa chọn bài"}</p>
                <label htmlFor={`pinned-blog-${index}`} className="block text-xs font-medium text-neutral-400">{index === 0 ? "Bài nổi bật" : `Bài vị trí ${index + 1}`}</label>
                <select id={`pinned-blog-${index}`} value={id} disabled={loading || saving} onChange={(event) => {
                  const next = [...ids];
                  next[index] = event.target.value ? Number(event.target.value) : "";
                  setIds(next);
                  setError("");
                  setNotice("");
                }} className="w-full min-w-0 rounded-lg border border-neutral-700 bg-neutral-950 px-2.5 py-2 text-xs text-white outline-none focus:border-amber-500 disabled:opacity-50">
                  <option value="">Chọn bài đã đăng</option>
                  {posts.map((post) => <option key={post.id} value={post.id}>{post.title}</option>)}
                </select>
              </div>
            </div>
          );
        })}
      </div>
      {!loading && posts.length < 4 && <p className="mt-3 text-xs text-neutral-400">Cần ít nhất 4 bài đã xuất bản để ghim đủ 4 ô.</p>}
    </section>
  );
}
