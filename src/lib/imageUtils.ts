/**
 * Client-side local image validation & portrait compression utility.
 * Produces crisp 3:4 JPEG data URLs safely bounded for localStorage, Firestore, and Gemini Vision.
 */
import { BLUEPRINT_LIMITS } from '../types/character';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB
const TARGET_WIDTH = 480;
const TARGET_HEIGHT = 640;

export interface ProcessedPortraitImage {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
}

export async function processLocalPortraitFile(file: File): Promise<ProcessedPortraitImage> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('僅支援 JPG、PNG 或 WebP 格式的本地圖片。');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('圖片檔案過大，請選擇 10MB 以內的圖片。');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('無法讀取這張圖片，請確認檔案未損毀。'));
      el.src = objectUrl;
    });

    // Center-crop to 3:4 portrait aspect ratio (favoring upper framing for faces/portraits)
    const targetRatio = TARGET_WIDTH / TARGET_HEIGHT;
    const srcRatio = img.naturalWidth / img.naturalHeight;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (srcRatio > targetRatio) {
      // Source is wider -> crop left/right equally
      sw = Math.round(img.naturalHeight * targetRatio);
      sx = Math.round((img.naturalWidth - sw) / 2);
    } else if (srcRatio < targetRatio) {
      // Source is taller -> favor top third so faces aren't cut off
      sh = Math.round(img.naturalWidth / targetRatio);
      sy = Math.round((img.naturalHeight - sh) * 0.2);
    }

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_WIDTH;
    canvas.height = TARGET_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('瀏覽器暫不支援圖片處理，請更換瀏覽器再試。');
    }

    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);

    // Step down quality until cleanly within storage budget (~145KB chars max)
    const maxDataUrlLen = BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_MAX - 10000;
    let dataUrl = '';
    for (const quality of [0.84, 0.74, 0.64, 0.52, 0.42]) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= maxDataUrlLen) {
        break;
      }
    }

    if (dataUrl.length > BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_MAX) {
      // Final resize fallback to 360x480
      canvas.width = 360;
      canvas.height = 480;
      const ctx2 = canvas.getContext('2d');
      if (ctx2) {
        ctx2.fillStyle = '#0B0C0E';
        ctx2.fillRect(0, 0, 360, 480);
        ctx2.drawImage(img, sx, sy, sw, sh, 0, 0, 360, 480);
        dataUrl = canvas.toDataURL('image/jpeg', 0.65);
      }
    }

    if (dataUrl.length > BLUEPRINT_LIMITS.CUSTOM_PORTRAIT_MAX) {
      throw new Error('圖片壓縮後仍超過容量上限，請選擇解析度較小的圖片。');
    }

    const prefix = 'data:image/jpeg;base64,';
    const base64 = dataUrl.startsWith(prefix) ? dataUrl.slice(prefix.length) : '';
    if (!base64) {
      throw new Error('圖片轉換失敗，請重新選擇圖片。');
    }

    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
