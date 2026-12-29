"use client";

import { useEffect, useState } from "react";
import { TESTIMONIALS_ENABLED_KEY, testimonialsEnabled } from "@/lib/site-preferences";

export default function TestimonialsVisibility() {
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok || !result || typeof result !== "object") {
          throw new Error("Không thể tải trạng thái khối Testimonials.");
        }
        if (active) setEnabled(testimonialsEnabled(result[TESTIMONIALS_ENABLED_KEY]));
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Không thể tải trạng thái khối Testimonials.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function toggleVisibility() {
    const nextEnabled = !enabled;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [TESTIMONIALS_ENABLED_KEY]: String(nextEnabled) }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Không thể lưu trạng thái khối Testimonials.");
      setEnabled(nextEnabled);
      setNotice(nextEnabled
        ? "Đã bật toàn bộ khối Testimonials trên trang chủ."
        : "Đã ẩn toàn bộ khối Testimonials trên trang chủ.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu trạng thái khối Testimonials.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-neutral-800 bg-[#121215] p-5 shadow-xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white">Hiển thị khối Testimonials</h3>
          <p className="mt-1 text-xs text-neutral-400">Bật hoặc ẩn cả đánh giá khách hàng và 4 chỉ số trên trang chủ.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Hiển thị toàn bộ khối Testimonials"
          onClick={() => void toggleVisibility()}
          disabled={loading || saving}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${enabled ? "bg-emerald-500" : "bg-neutral-600"}`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${enabled ? "left-1 translate-x-6" : "left-1"}`} />
        </button>
      </div>
      <p className="mt-3 text-xs font-medium text-neutral-300">{loading ? "Đang tải trạng thái..." : saving ? "Đang lưu..." : enabled ? "Đang bật" : "Đang tắt"}</p>
      {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
      {notice && <p role="status" className="mt-3 text-xs text-emerald-300">{notice}</p>}
    </section>
  );
}
