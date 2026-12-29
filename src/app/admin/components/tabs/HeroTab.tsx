"use client";

import { useState, useEffect } from "react";
import { Save, Upload, Plus, Trash2 } from "lucide-react";
import { prepareHeroImage } from "@/lib/hero-image-client";

interface SocialLink {
  platform: string;
  url: string;
}

export default function HeroTab() {
  const [greeting, setGreeting] = useState("Hello,");
  const [roles, setRoles] = useState("Electrical Engineer,Developer,Creator");
  const [description, setDescription] = useState("");
  const [darkBgUrl, setDarkBgUrl] = useState("");
  const [lightBgUrl, setLightBgUrl] = useState("");
  const [darkBgPreview, setDarkBgPreview] = useState("");
  const [lightBgPreview, setLightBgPreview] = useState("");
  const [darkBgDirty, setDarkBgDirty] = useState(false);
  const [lightBgDirty, setLightBgDirty] = useState(false);
  const [socials, setSocials] = useState<SocialLink[]>([]);

  const [loading, setLoading] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [error, setError] = useState("");

  // Tải dữ liệu Hero từ API khi vào trang Admin
  useEffect(() => {
    fetch("/api/hero", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) throw new Error(data?.error || "Không thể tải cấu hình Hero.");
        return data;
      })
      .then((data) => {
        if (data && !data.error) {
          setGreeting(data.greeting || "Hello,");
          setRoles(data.roles || "");
          setDescription(data.description || "");
          setDarkBgUrl(data.darkBgUrl || "");
          setLightBgUrl(data.lightBgUrl || "");
          setDarkBgPreview(data.darkBgPreview || data.darkBgUrl || "");
          setLightBgPreview(data.lightBgPreview || data.lightBgUrl || "");
          setDarkBgDirty(false);
          setLightBgDirty(false);

          try {
            const parsedSocials =
              typeof data.socials === "string"
                ? JSON.parse(data.socials)
                : data.socials || [];
            setSocials(Array.isArray(parsedSocials) ? parsedSocials : []);
          } catch {
            setSocials([]);
          }
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Không thể tải cấu hình Hero."));
  }, []);

  // Resize and encode the selected image before it reaches Vercel's request limit.
  const handleBgUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "dark" | "light",
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingCount((count) => count + 1);
    setError("");
    try {
      const result = await prepareHeroImage(file);
      if (type === "dark") {
        setDarkBgUrl(result);
        setDarkBgPreview(result);
        setDarkBgDirty(true);
      } else {
        setLightBgUrl(result);
        setLightBgPreview(result);
        setLightBgDirty(true);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể xử lý ảnh nền.");
    } finally {
      setUploadingCount((count) => count - 1);
    }
  };

  // Thêm mạng xã hội mới
  const addSocial = () => {
    setSocials([...socials, { platform: "GitHub", url: "" }]);
  };

  // Cập nhật mạng xã hội
  const updateSocial = (
    index: number,
    field: keyof SocialLink,
    value: string,
  ) => {
    const updated = socials.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item,
    );
    setSocials(updated);
  };

  // Xóa mạng xã hội
  const removeSocial = (index: number) => {
    setSocials(socials.filter((_, i) => i !== index));
  };

  // Lưu cấu hình
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingCount > 0) return;
    setLoading(true);
    setError("");

    try {
      const payload = JSON.stringify({
        greeting,
        roles,
        description,
        socials: JSON.stringify(socials),
        ...(darkBgDirty ? { darkBgUrl } : {}),
        ...(lightBgDirty ? { lightBgUrl } : {}),
      });
      if (new Blob([payload]).size > 4_000_000) {
        throw new Error("Dữ liệu quá lớn. Hãy tải lại ảnh nền để hệ thống tối ưu trước khi lưu.");
      }
      const res = await fetch("/api/hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data) {
        throw new Error(data?.error || (res.status === 413
          ? "Ảnh nền quá lớn. Hãy tải ảnh lại để hệ thống tối ưu trước khi lưu."
          : "Không thể lưu cấu hình Hero."));
      }
      setDarkBgUrl(data.darkBgUrl || "");
      setLightBgUrl(data.lightBgUrl || "");
      setDarkBgPreview(data.darkBgPreview || data.darkBgUrl || "");
      setLightBgPreview(data.lightBgPreview || data.lightBgUrl || "");
      setDarkBgDirty(false);
      setLightBgDirty(false);
      alert("Đã lưu cấu hình Hero thành công!");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể lưu cấu hình Hero.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      <div>
        <h2 className="text-base sm:text-lg font-bold text-white">
          Quản lý Phần Hero (Trang chủ)
        </h2>
        <p className="text-xs text-neutral-400">
          Tùy chỉnh lời chào, hiệu ứng chữ chạy, mô tả, ảnh nền và các liên kết
          mạng xã hội.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[#121215] border border-neutral-800 rounded-2xl p-4 sm:p-6 space-y-5 sm:space-y-6 shadow-xl w-full min-w-0"
      >
        {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-xs text-red-300">{error}</p>}
        {/* Lời chào & Vai trò */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2 min-w-0">
            <label className="text-xs font-semibold text-neutral-300">
              Lời chào (Greeting)
            </label>
            <input
              type="text"
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              placeholder="Ví dụ: Hello,"
              className="w-full min-w-0 bg-neutral-900 border border-neutral-800 rounded-lg px-3.5 py-2 text-xs text-white focus:outline-none focus:border-neutral-600"
            />
          </div>

          <div className="space-y-2 min-w-0">
            <label className="text-xs font-semibold text-neutral-300">
              Các vai trò (Ngăn cách bằng dấu phẩy)
            </label>
            <input
              type="text"
              value={roles}
              onChange={(e) => setRoles(e.target.value)}
              placeholder="Ví dụ: Electrical Engineer,Developer,Creator"
              className="w-full min-w-0 bg-neutral-900 border border-neutral-800 rounded-lg px-3.5 py-2 text-xs text-white focus:outline-none focus:border-neutral-600"
            />
          </div>
        </div>

        {/* Mô tả */}
        <div className="space-y-2 min-w-0">
          <label className="text-xs font-semibold text-neutral-300">
            Mô tả ngắn (Description)
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nhập giới thiệu ngắn gọn..."
            className="w-full min-w-0 bg-neutral-900 border border-neutral-800 rounded-lg px-3.5 py-2 text-xs text-white focus:outline-none focus:border-neutral-600"
          />
        </div>

        {/* Ảnh nền Dark/Light Mode */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-neutral-800">
          {/* Dark Background */}
          <div className="space-y-2 min-w-0">
            <label className="text-xs font-semibold text-neutral-300">
              Ảnh nền chế độ Tối
            </label>
            <div className="h-24 bg-neutral-900 border border-neutral-800 rounded-lg flex items-center justify-center p-2 overflow-hidden mb-2">
              {darkBgPreview ? (
                <img
                  src={darkBgPreview}
                  alt="Dark BG"
                  className="h-full w-full object-cover rounded"
                />
              ) : (
                <span className="text-[10px] text-neutral-500">
                  Chưa có ảnh nền
                </span>
              )}
            </div>
            <input
              type="text"
              value={darkBgUrl.startsWith("data:") ? "" : darkBgUrl}
              onChange={(e) => {
                setDarkBgUrl(e.target.value);
                setDarkBgPreview(e.target.value);
                setDarkBgDirty(true);
              }}
              placeholder={darkBgPreview ? "Ảnh đã chọn — dán URL để thay" : "Dán link ảnh hoặc tải lên..."}
              className="w-full min-w-0 bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-white mb-2"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold rounded-lg cursor-pointer transition-colors">
                <Upload size={13} /> Tải ảnh lên
                <input
                  type="file"
                  accept="image/*"
                  disabled={loading || uploadingCount > 0}
                  onChange={(e) => void handleBgUpload(e, "dark")}
                  className="hidden"
                />
              </label>
              {darkBgPreview && <button type="button" onClick={() => {
                setDarkBgUrl("");
                setDarkBgPreview("");
                setDarkBgDirty(true);
              }} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-rose-400 hover:text-rose-300"><Trash2 size={13} /> Xóa ảnh</button>}
            </div>
          </div>

          {/* Light Background */}
          <div className="space-y-2 min-w-0">
            <label className="text-xs font-semibold text-neutral-300">
              Ảnh nền chế độ Sáng
            </label>
            <div className="h-24 bg-neutral-200 border border-neutral-300 rounded-lg flex items-center justify-center p-2 overflow-hidden mb-2">
              {lightBgPreview ? (
                <img
                  src={lightBgPreview}
                  alt="Light BG"
                  className="h-full w-full object-cover rounded"
                />
              ) : (
                <span className="text-[10px] text-neutral-500">
                  Chưa có ảnh nền
                </span>
              )}
            </div>
            <input
              type="text"
              value={lightBgUrl.startsWith("data:") ? "" : lightBgUrl}
              onChange={(e) => {
                setLightBgUrl(e.target.value);
                setLightBgPreview(e.target.value);
                setLightBgDirty(true);
              }}
              placeholder={lightBgPreview ? "Ảnh đã chọn — dán URL để thay" : "Dán link ảnh hoặc tải lên..."}
              className="w-full min-w-0 bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-white mb-2"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold rounded-lg cursor-pointer transition-colors">
                <Upload size={13} /> Tải ảnh lên
                <input
                  type="file"
                  accept="image/*"
                  disabled={loading || uploadingCount > 0}
                  onChange={(e) => void handleBgUpload(e, "light")}
                  className="hidden"
                />
              </label>
              {lightBgPreview && <button type="button" onClick={() => {
                setLightBgUrl("");
                setLightBgPreview("");
                setLightBgDirty(true);
              }} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-rose-400 hover:text-rose-300"><Trash2 size={13} /> Xóa ảnh</button>}
            </div>
          </div>
        </div>

        {/* Quản lý Mạng xã hội (Socials) */}
        <div className="pt-4 border-t border-neutral-800 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-xs font-semibold text-neutral-300">
              Liên kết Mạng xã hội
            </label>
            <button
              type="button"
              onClick={addSocial}
              className="flex items-center gap-1 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Plus size={13} /> Thêm mạng xã hội
            </button>
          </div>

          <div className="space-y-2.5">
            {socials.map((social, index) => (
              <div
                key={index}
                className="grid grid-cols-1 sm:grid-cols-[135px_minmax(0,1fr)_auto] items-center gap-2 sm:gap-3 bg-neutral-950/50 sm:bg-transparent p-2.5 sm:p-0 rounded-xl sm:rounded-none border border-neutral-800/70 sm:border-0"
              >
                <select
                  value={social.platform}
                  onChange={(e) =>
                    updateSocial(index, "platform", e.target.value)
                  }
                  className="w-full min-w-0 bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="GitHub">GitHub</option>
                  <option value="LinkedIn">LinkedIn</option>
                  <option value="Facebook">Facebook</option>
                  <option value="Instagram">Instagram</option>
                  <option value="TikTok">TikTok</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Twitter">Twitter / X</option>
                </select>

                <div className="flex items-center gap-2 min-w-0 sm:contents">
                  <input
                    type="text"
                    value={social.url}
                    onChange={(e) => updateSocial(index, "url", e.target.value)}
                    placeholder="Nhập đường dẫn URL..."
                    className="flex-1 sm:flex-none w-full min-w-0 bg-neutral-900 border border-neutral-800 rounded-lg px-3.5 py-2 text-xs text-white focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => removeSocial(index)}
                    className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
                    aria-label="Xóa liên kết mạng xã hội"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nút lưu */}
        <div className="pt-4 border-t border-neutral-800 flex justify-end">
          <button
            type="submit"
            disabled={loading || uploadingCount > 0}
            className="w-full sm:w-auto justify-center flex items-center gap-2 bg-white text-black px-5 py-2.5 rounded-xl font-bold text-xs hover:bg-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save size={15} /> {loading ? "Đang lưu..." : uploadingCount > 0 ? "Đang xử lý ảnh..." : "Lưu thay đổi"}
          </button>
        </div>
      </form>
    </div>
  );
}
