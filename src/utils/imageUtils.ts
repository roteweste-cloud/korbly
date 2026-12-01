function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Datei konnte nicht gelesen werden.'));
      }
    };
    reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageFromBlob(blob: Blob): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const url = URL.createObjectURL(blob);
      img.onload = () => resolve({ img, revoke: () => URL.revokeObjectURL(url) });
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Bild konnte nicht dekodiert werden.'));
      };
      img.src = url;
      return;
    }

    readBlobAsDataUrl(blob)
      .then((dataUrl) => {
        img.onload = () => resolve({ img });
        img.onerror = () => reject(new Error('Bild konnte nicht dekodiert werden.'));
        img.src = dataUrl;
      })
      .catch(reject);
  });
}

/**
 * Komprimiert ein Foto lokal auf ein schlankes WebP- bzw. JPEG-Data-URL (~25 KB bei 360 px).
 */
export async function compressImageToDataUrl(
  file: Blob,
  maxDimension = 360,
  quality = 0.72,
): Promise<string> {
  const { img, revoke } = await loadImageFromBlob(file);
  try {
    const width = img.naturalWidth || img.width || maxDimension;
    const height = img.naturalHeight || img.height || maxDimension;
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas-Kontext nicht verfügbar.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    revoke?.();
  }
}

/**
 * Bereitet ein hochgeladenes Bon-Foto oder ein eBon-PDF für die Gemini Multimodal API vor.
 */
export async function prepareFileForGemini(
  file: File,
): Promise<{ mimeType: string; base64: string }> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    const dataUrl = await readBlobAsDataUrl(file);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    return { mimeType: 'application/pdf', base64 };
  }

  const compressed = await compressImageToDataUrl(file, 1600, 0.82);
  const match = compressed.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Bildformat konnte nicht aufbereitet werden.');
  }
  return { mimeType: match[1], base64: match[2] };
}
