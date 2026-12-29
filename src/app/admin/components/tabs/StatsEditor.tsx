"use client";

import { useEffect, useState } from "react";
import { Award, Briefcase, Code2, Coffee, Heart, Save, Star, Trophy, Users } from "lucide-react";
import { DEFAULT_STATS, STAT_ICON_NAMES, displayStats, type SiteStat, type StatIconName } from "@/lib/site-stats";

const icons = { Trophy, Heart, Briefcase, Award, Coffee, Users, Star, Code2 };
const iconLabels: Record<StatIconName, string> = {
  Trophy: "Cúp",
  Heart: "Trái tim",
  Briefcase: "Cặp công việc",
  Award: "Huy chương",
  Coffee: "Tách cà phê",
  Users: "Khách hàng",
  Star: "Ngôi sao",
  Code2: "Lập trình",
};

export default function StatsEditor() {
  const [items, setItems] = useState<SiteStat[]>(displayStats([]));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/stats", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(result)) throw new Error("Không thể tải các chỉ số.");
        if (active) setItems(displayStats(result));
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Không thể tải các chỉ số.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function updateItem(index: number, field: "label" | "labelEn" | "value" | "iconName", value: string) {
    setItems((current) => current.map((item, itemIndex) => itemIndex === index
      ? { ...item, [field]: value, ...(field === "label" ? { labelEn: "" } : {}) }
      : item));
    setError("");
    setNotice("");
  }

  async function saveStats(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/stats", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !Array.isArray(result)) {
        throw new Error(result?.error || "Không thể lưu các chỉ số.");
      }
      setItems(displayStats(result));
      setNotice("Đã lưu 4 chỉ số. Tải lại trang chủ để xem thay đổi.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu các chỉ số.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={saveStats} className="space-y-5 rounded-2xl border border-neutral-800 bg-[#121215] p-5 shadow-xl sm:p-6">
      <div>
        <h3 className="text-sm font-bold text-white">4 chỉ số hiển thị trên trang chủ</h3>
        <p className="mt-1 text-xs text-neutral-400">Chỉnh tên, số liệu và biểu tượng. Để trống tên tiếng Anh nếu muốn tự dịch từ tiếng Việt.</p>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-xs text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/30 p-3 text-xs text-emerald-300">{notice}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((item, index) => {
          const iconName = item.iconName in icons ? item.iconName as StatIconName : DEFAULT_STATS[index].iconName as StatIconName;
          const Icon = icons[iconName];
          return (
            <fieldset key={index} disabled={loading || saving} className="space-y-3 rounded-xl border border-neutral-800 bg-neutral-900/70 p-4">
              <legend className="px-1 text-xs font-semibold text-neutral-200">Chỉ số {index + 1}</legend>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-700 bg-neutral-800 text-white"><Icon size={19} /></span>
                <label className="flex-1 space-y-1 text-xs text-neutral-300">
                  <span>Biểu tượng</span>
                  <select value={item.iconName} onChange={(event) => updateItem(index, "iconName", event.target.value)} className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-white">
                    {STAT_ICON_NAMES.map((name) => <option key={name} value={name}>{iconLabels[name]}</option>)}
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-xs text-neutral-300">
                <span>Tên tiếng Việt</span>
                <input required maxLength={100} value={item.label} onChange={(event) => updateItem(index, "label", event.target.value)} className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
              </label>
              <label className="block space-y-1 text-xs text-neutral-300">
                <span>Tên tiếng Anh</span>
                <input maxLength={100} value={item.labelEn ?? ""} onChange={(event) => updateItem(index, "labelEn", event.target.value)} placeholder="Để trống để tự dịch" className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
              </label>
              <label className="block space-y-1 text-xs text-neutral-300">
                <span>Giá trị hiển thị</span>
                <input required maxLength={30} value={item.value} onChange={(event) => updateItem(index, "value", event.target.value)} placeholder="Ví dụ: 1200 hoặc 1.2K+" className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-white" />
              </label>
            </fieldset>
          );
        })}
      </div>

      <button type="submit" disabled={loading || saving} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50">
        <Save size={15} /> {saving ? "Đang lưu..." : "Lưu 4 chỉ số"}
      </button>
    </form>
  );
}
