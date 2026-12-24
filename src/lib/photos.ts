// Shrinks a photo in the browser and uploads it through /api/upload (the imgbb key stays on the server).
import { apiFetch } from "@/lib/api";

/** Draws the image onto a canvas no bigger than maxSide (square crop if square=true) and returns a JPEG data URL. */
export function toJpeg(source: CanvasImageSource, width: number, height: number, maxSide: number, square = false): string {
  const side = Math.min(width, height);
  const sw = square ? side : width;
  const sh = square ? side : height;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not available");
  // JPEG has no see-through parts: without this they turn black.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, (width - sw) / 2, (height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function fileToJpeg(file: File, maxSide: number, square = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try { resolve(toJpeg(img, img.naturalWidth, img.naturalHeight, maxSide, square)); }
      catch (e) { reject(e); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file isn't a photo we can read.")); };
    img.src = url;
  });
}

export async function uploadPhoto(dataUrl: string): Promise<string> {
  const { url } = await apiFetch<{ url: string }>("/api/upload", { image: dataUrl });
  return url;
}
