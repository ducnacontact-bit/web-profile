const MAX_DATA_URL_LENGTH = 1_700_000;

function encodeImage(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Không thể xử lý ảnh nền đã chọn."));
    }, type, quality);
  });
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Không thể đọc ảnh nền đã chọn."));
    reader.onerror = () => reject(new Error("Không thể đọc ảnh nền đã chọn."));
    reader.readAsDataURL(blob);
  });
}

export async function prepareHeroImage(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Định dạng ảnh không được hỗ trợ. Hãy chọn PNG, JPG hoặc WebP.");
  }

  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Trình duyệt không thể xử lý ảnh nền.");

    for (const maxWidth of [1920, 1600, 1280]) {
      const scale = Math.min(1, maxWidth / bitmap.width, maxWidth / bitmap.height);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const type of ["image/webp", "image/jpeg"]) {
        for (const quality of [0.84, 0.74, 0.64]) {
          const blob = await encodeImage(canvas, type, quality);
          if (blob.type !== type || blob.size > 1_270_000) continue;
          const dataUrl = await toDataUrl(blob);
          if (dataUrl.length <= MAX_DATA_URL_LENGTH) return dataUrl;
        }
      }
    }
    throw new Error("Ảnh nền vẫn quá lớn sau khi tối ưu. Hãy chọn ảnh khác hoặc dùng URL ảnh.");
  } finally {
    bitmap.close();
  }
}
