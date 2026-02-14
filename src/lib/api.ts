// API client for Micro-Vision AI backend

const API_BASE = "/api";

/**
 * Compress / resize a data-URL image so the request payload stays small.
 * Large phone photos (5+ MB) become ~200-400 KB, which is plenty for Gemini.
 */
function compressImage(dataUrl: string, maxDim = 768, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Failed to load image for compression"));
    img.src = dataUrl;
  });
}

export async function analyzeSample(imageBase64: string): Promise<any> {
  // Compress before sending — cuts payload from ~7 MB to ~200-400 KB
  const compressed = await compressImage(imageBase64);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000); // 2 min timeout

  try {
    const response = await fetch(`${API_BASE}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64: compressed }),
      signal: controller.signal,
    });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: "Analysis failed" }));
    throw new Error(err.error || `Server error (${response.status})`);
  }

  const data = await response.json();

  if (data.error) {
    throw new Error(data.error);
  }

  return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function healthCheck(): Promise<{ status: string; hasApiKey: boolean }> {
  const response = await fetch(`${API_BASE}/health`);
  return response.json();
}
