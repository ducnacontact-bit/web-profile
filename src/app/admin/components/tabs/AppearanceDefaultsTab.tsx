"use client";

import { useEffect, useState } from "react";
import { Languages, Moon, Save, Sun } from "lucide-react";
import { DEFAULT_LANGUAGE_KEY, DEFAULT_THEME_KEY, parseSiteLanguage, parseSiteTheme, type SiteLanguage, type SiteTheme } from "@/lib/site-preferences";

export default function AppearanceDefaultsTab() {
  const [language, setLanguage] = useState<SiteLanguage>("VI");
  const [theme, setTheme] = useState<SiteTheme>("dark");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as Record<string, string> & { error?: string };
        if (!response.ok) throw new Error(result.error || "Không thể tải cài đặt giao diện.");
        if (active) {
          setLanguage(parseSiteLanguage(result[DEFAULT_LANGUAGE_KEY]));
          setTheme(parseSiteTheme(result[DEFAULT_THEME_KEY]));
        }
      })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Không thể tải cài đặt giao diện."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function saveDefaults() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [DEFAULT_LANGUAGE_KEY]: language, [DEFAULT_THEME_KEY]: theme }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Không thể lưu cài đặt giao diện.");
      setNotice("Đã lưu giao diện mặc định cho khách truy cập mới.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu cài đặt giao diện.");
    } finally {
      setSaving(false);
    }
  }

  const choiceClass = (selected: boolean) => `flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${selected ? "border-amber-500 bg-amber-500/10 text-white" : "border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500"}`;

  return (
    <div className="max-w-2xl space-y-6 text-neutral-100">
      <div>
        <h2 className="text-xl font-bold">Giao diện mặc định</h2>
        <p className="mt-1 text-xs leading-5 text-neutral-400">Áp dụng cho khách vào web lần đầu. Khách đã tự đổi ngôn ngữ hoặc giao diện sẽ giữ lựa chọn của họ.</p>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/30 p-3 text-sm text-emerald-300">{notice}</p>}

      <div className="space-y-6 rounded-2xl border border-neutral-800 bg-[#121215] p-4 sm:p-6">
        <fieldset disabled={loading || saving}>
          <legend className="mb-3 text-sm font-semibold">Ngôn ngữ ban đầu</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["VI", "EN"] as const).map((option) => <label key={option} className={choiceClass(language === option)}>
              <input type="radio" name="default-language" value={option} checked={language === option} onChange={() => { setLanguage(option); setNotice(""); }} className="accent-amber-500" />
              <Languages size={20} className="text-amber-400" />
              <span className="text-sm font-medium">{option === "VI" ? "Tiếng Việt" : "English"}</span>
            </label>)}
          </div>
        </fieldset>

        <fieldset disabled={loading || saving}>
          <legend className="mb-3 text-sm font-semibold">Giao diện ban đầu</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={choiceClass(theme === "dark")}>
              <input type="radio" name="default-theme" value="dark" checked={theme === "dark"} onChange={() => { setTheme("dark"); setNotice(""); }} className="accent-amber-500" />
              <Moon size={20} className="text-sky-400" /><span className="text-sm font-medium">Tối</span>
            </label>
            <label className={choiceClass(theme === "light")}>
              <input type="radio" name="default-theme" value="light" checked={theme === "light"} onChange={() => { setTheme("light"); setNotice(""); }} className="accent-amber-500" />
              <Sun size={20} className="text-amber-400" /><span className="text-sm font-medium">Sáng</span>
            </label>
          </div>
        </fieldset>

        <div className="border-t border-neutral-800 pt-4">
          <button type="button" onClick={() => void saveDefaults()} disabled={loading || saving} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50">
            <Save size={16} /> {saving ? "Đang lưu..." : "Lưu giao diện mặc định"}
          </button>
        </div>
      </div>
      <p className="text-xs text-neutral-500">Bạn có thể mở web trong cửa sổ riêng tư để kiểm tra giao diện khách mới thấy.</p>
    </div>
  );
}
