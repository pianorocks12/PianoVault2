/**
 * Utility for compressing piano photos to fit within cloud document limits while preserving maximum visual quality.
 */

export function getBase64ByteSize(dataUrl: string): number {
  if (!dataUrl) return 0;
  const base64Index = dataUrl.indexOf(",");
  const base64Str = base64Index >= 0 ? dataUrl.slice(base64Index + 1) : dataUrl;
  const padding = (base64Str.match(/=/g) || []).length;
  return Math.round((base64Str.length * 3) / 4 - padding);
}

/**
 * Compresses a base64 image data URL to ensure it is under `maxBytes` (default ~700KB),
 * iteratively adjusting quality and dimensions to keep the highest possible quality.
 */
export async function compressPhotoToMaxSize(
  dataUrl: string,
  maxBytes: number = 700 * 1024
): Promise<string> {
  const currentSize = getBase64ByteSize(dataUrl);
  if (currentSize <= maxBytes) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = dataUrl;

    img.onload = () => {
      let width = img.width;
      let height = img.height;
      let quality = 0.92;

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      // Iterative compression: step down quality and dimensions until string fits maxBytes
      for (let attempt = 0; attempt < 12; attempt++) {
        canvas.width = Math.max(1, Math.round(width));
        canvas.height = Math.max(1, Math.round(height));

        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          // High quality image smoothing
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }

        const compressedUrl = canvas.toDataURL("image/jpeg", quality);
        const compressedSize = getBase64ByteSize(compressedUrl);

        if (compressedSize <= maxBytes) {
          resolve(compressedUrl);
          return;
        }

        // Adjust parameters for next iteration
        if (quality > 0.65) {
          quality -= 0.08;
        } else {
          width *= 0.88;
          height *= 0.88;
        }
      }

      // Final fallback canvas render if iterative attempts pass 12 steps
      canvas.width = Math.min(width, 1000);
      canvas.height = Math.min(height, 1000);
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      resolve(canvas.toDataURL("image/jpeg", 0.60));
    };

    img.onerror = () => {
      resolve(dataUrl); // Return original if image loading fails
    };
  });
}
