"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, BriefcaseBusiness, Layers, Mail, RefreshCw } from "lucide-react";

interface RecentMessage {
  id: number;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

interface OverviewData {
  projects: number;
  blogs: number;
  messages: number;
  services: number;
  recentMessages: RecentMessage[];
}

interface OverviewTabProps {
  onMessageCountChange?: (count: number) => void;
  onSelectTab?: (tab: string) => void;
}

async function fetchOverview(signal?: AbortSignal): Promise<OverviewData> {
  const response = await fetch("/api/admin/overview", {
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("Không thể tải dữ liệu tổng quan.");
  return response.json();
}

export default function OverviewTab({
  onMessageCountChange,
  onSelectTab,
}: OverviewTabProps) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await fetchOverview();
      setData(result);
      onMessageCountChange?.(result.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi.");
    } finally {
      setLoading(false);
    }
  }, [onMessageCountChange]);

  useEffect(() => {
    const controller = new AbortController();
    fetchOverview(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        onMessageCountChange?.(result.messages);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Đã xảy ra lỗi.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [onMessageCountChange]);

  const cards = [
    { label: "Dự án", value: data?.projects, icon: BriefcaseBusiness, tab: "projects" },
    { label: "Bài viết đã đăng", value: data?.blogs, icon: BookOpen, tab: "blogs" },
    { label: "Tin nhắn liên hệ", value: data?.messages, icon: Mail, tab: "messages" },
    { label: "Dịch vụ", value: data?.services, icon: Layers, tab: "services" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Tổng quan</h1>
          <p className="mt-1 text-xs text-neutral-400">
            Số liệu hiện tại của portfolio.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-700 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-800 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Làm mới
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300">
          {error} Vui lòng thử lại.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tab }) => (
          <button
            key={tab}
            type="button"
            onClick={() => onSelectTab?.(tab)}
            className="rounded-xl border border-neutral-800 bg-[#121215] p-5 text-left hover:border-neutral-600"
          >
            <div className="flex items-center justify-between text-neutral-400">
              <span className="text-xs font-medium">{label}</span>
              <Icon size={17} />
            </div>
            <div className="mt-3 text-3xl font-bold text-white">
              {loading && !data ? "…" : data ? value : "—"}
            </div>
          </button>
        ))}
      </div>

      <section className="rounded-xl border border-neutral-800 bg-[#121215] p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Tin nhắn gần đây</h2>
          <button
            type="button"
            onClick={() => onSelectTab?.("messages")}
            className="text-xs text-neutral-400 hover:text-white"
          >
            Xem tất cả
          </button>
        </div>
        {!data && loading ? (
          <p className="text-xs text-neutral-500">Đang tải tin nhắn…</p>
        ) : !data && error ? (
          <p className="text-xs text-neutral-500">Chưa tải được tin nhắn.</p>
        ) : data?.recentMessages.length ? (
          <div className="divide-y divide-neutral-800">
            {data.recentMessages.map((item) => (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-white">{item.name}</p>
                  <time className="text-xs text-neutral-500" dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString("vi-VN")}
                  </time>
                </div>
                <p className="mt-0.5 text-xs text-neutral-500">{item.email}</p>
                <p className="mt-2 line-clamp-2 text-xs text-neutral-300">{item.message}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-neutral-500">Chưa có tin nhắn nào.</p>
        )}
      </section>
    </div>
  );
}
