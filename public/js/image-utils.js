import { APP_CONFIG } from "./config.js";

/**
 * 將任意圖片 File / Blob 或 HTMLCanvasElement 壓縮為限寬 1600px JPEG
 * 若原本為透明底手寫畫布，會先鋪上純白底色，提升 AI 視覺辨識準確率。
 */
export async function compressImageSource(source, options = {}) {
  const {
    maxWidth = APP_CONFIG.imageLimits.maxWidth,
    jpegQuality = APP_CONFIG.imageLimits.jpegQuality,
    minQuality = APP_CONFIG.imageLimits.minQuality,
    maxFileBytes = APP_CONFIG.imageLimits.maxFileBytes,
  } = options;

  let imgWidth;
  let imgHeight;
  let drawable;
  let objectUrlToRevoke = null;

  try {
    if (source instanceof HTMLCanvasElement) {
      drawable = source;
      imgWidth = source.width;
      imgHeight = source.height;
    } else if (source instanceof Blob) {
      objectUrlToRevoke = URL.createObjectURL(source);
      const img = await loadHtmlImage(objectUrlToRevoke);
      drawable = img;
      imgWidth = img.naturalWidth || img.width;
      imgHeight = img.naturalHeight || img.height;
    } else {
      throw new Error("不支援的圖片輸入來源");
    }

    const scale = imgWidth > maxWidth ? maxWidth / imgWidth : 1;
    const targetWidth = Math.max(1, Math.round(imgWidth * scale));
    const targetHeight = Math.max(1, Math.round(imgHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");

    // 鋪上純白背景（避免透明手寫筆跡轉 JPEG 變全黑）
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(drawable, 0, 0, targetWidth, targetHeight);

    let quality = jpegQuality;
    let blob = await canvasToBlob(canvas, "image/jpeg", quality);

    while (blob.size > maxFileBytes && quality > minQuality) {
      quality = Math.max(minQuality, Number((quality - 0.1).toFixed(2)));
      blob = await canvasToBlob(canvas, "image/jpeg", quality);
    }

    if (blob.size > maxFileBytes) {
      throw new Error(
        `壓縮後圖片仍超過 ${(maxFileBytes / (1024 * 1024)).toFixed(1)} MB，請重新拍攝較近距離的照片`
      );
    }

    const dataUrl = await blobToDataUrl(blob);
    return {
      blob,
      dataUrl,
      width: targetWidth,
      height: targetHeight,
      sizeBytes: blob.size,
      quality,
    };
  } finally {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
  }
}

export function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("圖片載入失敗，請確認檔案格式是否為常見照片（JPG/PNG/HEIC 需先轉檔）"));
    img.src = src;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("圖片編碼失敗"));
        else resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("圖片讀取失敗"));
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
