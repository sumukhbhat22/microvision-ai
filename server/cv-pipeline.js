/**
 * Classical Computer Vision Pipeline for Micro-Vision AI
 * ─────────────────────────────────────────────────────────
 * Two independent analysis modules:
 *   1. Spectral / Color Channel Analysis — RGB→HSV, Nile Red fluorescence mapping
 *   2. Image Texture Analysis — GLCM features, LBP, edge density, entropy
 *
 * Runs entirely server-side using Sharp for pixel extraction.
 * Results are returned alongside the AI analysis for a hybrid approach.
 */

import sharp from "sharp";

// ════════════════════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════════════════════

/** Convert RGB [0-255] → HSV  (H: 0-360, S: 0-1, V: 0-1) */
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0, s = max === 0 ? 0 : d / max, v = max;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s, v };
}

/** Clamp a value between min and max */
function clamp(val, lo, hi) { return Math.max(lo, Math.min(hi, val)); }

/** Extract raw RGB buffer from a data URL via Sharp */
async function getPixels(dataUrl) {
  const base64 = dataUrl.replace(/^data:.+?;base64,/, "");
  const buf = Buffer.from(base64, "base64");
  const { data, info } = await sharp(buf)
    .resize(256, 256, { fit: "inside" }) // down-sample for speed
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { pixels: data, width: info.width, height: info.height };
}

// ════════════════════════════════════════════════════════════
//  MODULE 1: SPECTRAL / COLOR CHANNEL ANALYSIS
// ════════════════════════════════════════════════════════════

/**
 * Nile Red fluorescence color thresholds (HSV).
 * These map the solvatochromic emission of Nile Red on different polymer surfaces.
 *  - Yellow  → Polyethylene (PE):  λ_em ≈ 580 nm
 *  - Green   → Polypropylene/PS:   λ_em ≈ 520 nm
 *  - Orange  → Nylon (PA):         λ_em ≈ 600 nm
 *  - Red     → PET / others:       λ_em ≈ 630 nm
 */
const FLUOR_CLASSES = [
  { name: "Polyethylene (PE)",   hMin: 35,  hMax: 65,  sMin: 0.30, vMin: 0.35, color: "#E8C840" },
  { name: "Polypropylene (PP)",  hMin: 65,  hMax: 160, sMin: 0.25, vMin: 0.30, color: "#34D399" },
  { name: "Polystyrene (PS)",    hMin: 100, hMax: 170, sMin: 0.20, vMin: 0.25, color: "#60A5FA" },
  { name: "Nylon (PA)",          hMin: 10,  hMax: 35,  sMin: 0.35, vMin: 0.35, color: "#F59E0B" },
  { name: "PET / Other",         hMin: 340, hMax: 360, sMin: 0.25, vMin: 0.30, color: "#F472B6",
    // also wraps around 0-10
    altHMin: 0, altHMax: 10 },
];

export async function analyzeColorChannels(dataUrl) {
  const { pixels, width, height } = await getPixels(dataUrl);
  const totalPixels = width * height;

  // ── Per-channel statistics ──────────────────────────
  const channels = { R: [], G: [], B: [] };
  const histR = new Uint32Array(256);
  const histG = new Uint32Array(256);
  const histB = new Uint32Array(256);

  // Fluorescence classification counters
  const classCounts = FLUOR_CLASSES.map(() => 0);
  let fluorPixels = 0;  // pixels bright enough to be fluorescent
  let backgroundPixels = 0;

  // Intensity-weighted hue histogram (36 bins, each 10°)
  const hueHist = new Float64Array(36);

  // Running sums for channel stats
  let sumR = 0, sumG = 0, sumB = 0;
  let sumR2 = 0, sumG2 = 0, sumB2 = 0;
  let minR = 255, minG = 255, minB = 255;
  let maxR = 0, maxG = 0, maxB = 0;

  for (let i = 0; i < totalPixels; i++) {
    const r = pixels[i * 3];
    const g = pixels[i * 3 + 1];
    const b = pixels[i * 3 + 2];

    histR[r]++; histG[g]++; histB[b]++;
    sumR += r; sumG += g; sumB += b;
    sumR2 += r * r; sumG2 += g * g; sumB2 += b * b;
    if (r < minR) minR = r; if (r > maxR) maxR = r;
    if (g < minG) minG = g; if (g > maxG) maxG = g;
    if (b < minB) minB = b; if (b > maxB) maxB = b;

    // HSV conversion for fluorescence classification
    const hsv = rgbToHsv(r, g, b);

    // Bin the hue (weighted by saturation × value = fluorescence intensity)
    const hueBin = clamp(Math.floor(hsv.h / 10), 0, 35);
    hueHist[hueBin] += hsv.s * hsv.v;

    // Is this pixel bright/saturated enough to be fluorescent?
    if (hsv.v < 0.15 || hsv.s < 0.10) {
      backgroundPixels++;
      continue;
    }
    fluorPixels++;

    // Classify into polymer type by hue range
    for (let c = 0; c < FLUOR_CLASSES.length; c++) {
      const cls = FLUOR_CLASSES[c];
      const hInRange = hsv.h >= cls.hMin && hsv.h <= cls.hMax;
      const hInAlt = cls.altHMin !== undefined && hsv.h >= cls.altHMin && hsv.h <= cls.altHMax;
      if ((hInRange || hInAlt) && hsv.s >= cls.sMin && hsv.v >= cls.vMin) {
        classCounts[c]++;
        break;
      }
    }
  }

  // ── Compute channel statistics ──────────────────────
  const n = totalPixels;
  const meanR = sumR / n, meanG = sumG / n, meanB = sumB / n;
  const stdR = Math.sqrt(sumR2 / n - meanR * meanR);
  const stdG = Math.sqrt(sumG2 / n - meanG * meanG);
  const stdB = Math.sqrt(sumB2 / n - meanB * meanB);

  const channelStats = {
    red:   { mean: +meanR.toFixed(1), std: +stdR.toFixed(1), min: minR, max: maxR },
    green: { mean: +meanG.toFixed(1), std: +stdG.toFixed(1), min: minG, max: maxG },
    blue:  { mean: +meanB.toFixed(1), std: +stdB.toFixed(1), min: minB, max: maxB },
  };

  // ── Fluorescence coverage ───────────────────────────
  const fluorCoverage = +((fluorPixels / totalPixels) * 100).toFixed(1);

  // ── Polymer spectral classification ─────────────────
  const totalClassified = classCounts.reduce((a, b) => a + b, 0) || 1;
  const spectralPolymers = FLUOR_CLASSES.map((cls, i) => ({
    name: cls.name,
    pixelCount: classCounts[i],
    percentage: +((classCounts[i] / totalClassified) * 100).toFixed(1),
    color: cls.color,
  }));

  // ── Dominant hue ────────────────────────────────────
  let domHueBin = 0, domHueVal = 0;
  for (let i = 0; i < 36; i++) {
    if (hueHist[i] > domHueVal) { domHueBin = i; domHueVal = hueHist[i]; }
  }
  const dominantHue = domHueBin * 10 + 5; // center of bin

  // Build compact hue histogram (12 bins of 30°)
  const hueHistogram = [];
  const hueLabels = ["0°","30°","60°","90°","120°","150°","180°","210°","240°","270°","300°","330°"];
  for (let i = 0; i < 12; i++) {
    const val = hueHist[i * 3] + hueHist[i * 3 + 1] + hueHist[i * 3 + 2];
    hueHistogram.push({ hue: hueLabels[i], intensity: +val.toFixed(2) });
  }

  return {
    channelStats,
    fluorCoverage,
    backgroundPercentage: +((backgroundPixels / totalPixels) * 100).toFixed(1),
    dominantHue,
    spectralPolymers,
    hueHistogram,
    resolution: { width, height, totalPixels },
  };
}


// ════════════════════════════════════════════════════════════
//  MODULE 2: IMAGE TEXTURE ANALYSIS
// ════════════════════════════════════════════════════════════

/**
 * Compute a grayscale image from the RGB buffer.
 * Uses luminance weights: 0.299R + 0.587G + 0.114B
 */
function toGrayscale(pixels, w, h) {
  const gray = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    gray[i] = Math.round(
      0.299 * pixels[i * 3] + 0.587 * pixels[i * 3 + 1] + 0.114 * pixels[i * 3 + 2]
    );
  }
  return gray;
}

/**
 * GLCM (Gray-Level Co-occurrence Matrix) computation.
 * Quantised to 16 gray levels for performance.
 * Direction: 0° (horizontal, dx=1 dy=0)
 */
function computeGLCM(gray, w, h, levels = 16) {
  const scale = 256 / levels;
  const glcm = new Float64Array(levels * levels);
  let pairs = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = Math.floor(gray[y * w + x] / scale);
      const j = Math.floor(gray[y * w + x + 1] / scale);
      glcm[i * levels + j]++;
      glcm[j * levels + i]++; // symmetric
      pairs += 2;
    }
  }

  // Normalize
  if (pairs > 0) {
    for (let k = 0; k < glcm.length; k++) glcm[k] /= pairs;
  }
  return { glcm, levels };
}

/**
 * Extract Haralick texture features from GLCM:
 *   - Contrast: measures local intensity variation
 *   - Homogeneity (IDM): closeness of GLCM to diagonal
 *   - Energy (ASM): textural uniformity
 *   - Correlation: linear dependency of gray levels
 *   - Entropy: randomness/complexity
 */
function extractGLCMFeatures(glcm, levels) {
  let contrast = 0, homogeneity = 0, energy = 0, entropy = 0, correlation = 0;
  let muI = 0, muJ = 0, sigI = 0, sigJ = 0;

  // Marginal means
  for (let i = 0; i < levels; i++) {
    let rowSum = 0;
    for (let j = 0; j < levels; j++) rowSum += glcm[i * levels + j];
    muI += i * rowSum;
  }
  for (let j = 0; j < levels; j++) {
    let colSum = 0;
    for (let i = 0; i < levels; i++) colSum += glcm[i * levels + j];
    muJ += j * colSum;
  }

  // Marginal stds
  for (let i = 0; i < levels; i++) {
    let rowSum = 0;
    for (let j = 0; j < levels; j++) rowSum += glcm[i * levels + j];
    sigI += (i - muI) ** 2 * rowSum;
  }
  for (let j = 0; j < levels; j++) {
    let colSum = 0;
    for (let i = 0; i < levels; i++) colSum += glcm[i * levels + j];
    sigJ += (j - muJ) ** 2 * colSum;
  }
  sigI = Math.sqrt(sigI);
  sigJ = Math.sqrt(sigJ);

  for (let i = 0; i < levels; i++) {
    for (let j = 0; j < levels; j++) {
      const p = glcm[i * levels + j];
      if (p === 0) continue;
      contrast += (i - j) ** 2 * p;
      homogeneity += p / (1 + Math.abs(i - j));
      energy += p * p;
      entropy -= p * Math.log2(p + 1e-10);
      if (sigI > 0 && sigJ > 0) {
        correlation += ((i - muI) * (j - muJ) * p) / (sigI * sigJ);
      }
    }
  }

  return {
    contrast:    +contrast.toFixed(4),
    homogeneity: +homogeneity.toFixed(4),
    energy:      +energy.toFixed(4),
    correlation: +correlation.toFixed(4),
    entropy:     +entropy.toFixed(4),
  };
}

/**
 * Local Binary Pattern (LBP) histogram.
 * Simplified 8-neighbor LBP with uniform patterns.
 * Returns a 256-bin histogram normalised to [0,1].
 */
function computeLBP(gray, w, h) {
  const hist = new Float64Array(256);
  const dx = [-1, 0, 1, 1, 1, 0, -1, -1];
  const dy = [-1, -1, -1, 0, 1, 1, 1, 0];
  let count = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const center = gray[y * w + x];
      let pattern = 0;
      for (let n = 0; n < 8; n++) {
        const neighbor = gray[(y + dy[n]) * w + (x + dx[n])];
        if (neighbor >= center) pattern |= (1 << n);
      }
      hist[pattern]++;
      count++;
    }
  }

  // Normalize
  if (count > 0) {
    for (let i = 0; i < 256; i++) hist[i] /= count;
  }

  // Count uniform patterns (≤2 bitwise transitions = key texture patterns)
  let uniformCount = 0;
  for (let i = 0; i < 256; i++) {
    let transitions = 0;
    for (let bit = 0; bit < 8; bit++) {
      if (((i >> bit) & 1) !== ((i >> ((bit + 1) % 8)) & 1)) transitions++;
    }
    if (transitions <= 2) uniformCount++;
  }

  // LBP entropy
  let lbpEntropy = 0;
  for (let i = 0; i < 256; i++) {
    if (hist[i] > 0) lbpEntropy -= hist[i] * Math.log2(hist[i]);
  }

  return { uniformPatterns: uniformCount, lbpEntropy: +lbpEntropy.toFixed(4) };
}

/**
 * Edge density via Sobel-like gradient approximation.
 * Computes |Gx| + |Gy| at each pixel and returns the percentage above threshold.
 */
function computeEdgeDensity(gray, w, h, threshold = 30) {
  let edgePixels = 0;
  let totalGradient = 0;
  let count = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      // Sobel Gx
      const gx =
        -1 * gray[(y - 1) * w + (x - 1)] + 1 * gray[(y - 1) * w + (x + 1)]
        -2 * gray[y * w + (x - 1)]        + 2 * gray[y * w + (x + 1)]
        -1 * gray[(y + 1) * w + (x - 1)]  + 1 * gray[(y + 1) * w + (x + 1)];
      // Sobel Gy
      const gy =
        -1 * gray[(y - 1) * w + (x - 1)] - 2 * gray[(y - 1) * w + x] - 1 * gray[(y - 1) * w + (x + 1)]
        +1 * gray[(y + 1) * w + (x - 1)] + 2 * gray[(y + 1) * w + x] + 1 * gray[(y + 1) * w + (x + 1)];

      const mag = Math.abs(gx) + Math.abs(gy);
      totalGradient += mag;
      if (mag > threshold) edgePixels++;
      count++;
    }
  }

  return {
    edgeDensity: +((edgePixels / (count || 1)) * 100).toFixed(1),
    meanGradient: +(totalGradient / (count || 1)).toFixed(2),
  };
}

/**
 * Full texture analysis pipeline.
 */
export async function analyzeTexture(dataUrl) {
  const { pixels, width, height } = await getPixels(dataUrl);
  const gray = toGrayscale(pixels, width, height);

  // 1. GLCM features
  const { glcm, levels } = computeGLCM(gray, width, height, 16);
  const glcmFeatures = extractGLCMFeatures(glcm, levels);

  // 2. LBP features
  const lbpFeatures = computeLBP(gray, width, height);

  // 3. Edge density (Sobel)
  const edgeFeatures = computeEdgeDensity(gray, width, height, 30);

  // 4. Global grayscale stats
  let sum = 0, sum2 = 0, minV = 255, maxV = 0;
  for (let i = 0; i < gray.length; i++) {
    sum += gray[i]; sum2 += gray[i] * gray[i];
    if (gray[i] < minV) minV = gray[i];
    if (gray[i] > maxV) maxV = gray[i];
  }
  const mean = sum / gray.length;
  const std = Math.sqrt(sum2 / gray.length - mean * mean);

  // 5. Texture quality assessment
  const textureScore = (
    glcmFeatures.contrast * 0.2 +
    (1 - glcmFeatures.homogeneity) * 0.15 +
    glcmFeatures.entropy * 0.25 +
    edgeFeatures.edgeDensity * 0.2 +
    lbpFeatures.lbpEntropy * 0.2
  );
  const normalizedScore = clamp(textureScore / 5, 0, 1); // rough normalisation

  // Interpret texture quality
  let textureQuality;
  if (normalizedScore > 0.65) textureQuality = "High complexity – well-defined particle textures";
  else if (normalizedScore > 0.35) textureQuality = "Moderate complexity – some texture variation";
  else textureQuality = "Low complexity – uniform/smooth surface";

  return {
    glcm: glcmFeatures,
    lbp: lbpFeatures,
    edge: edgeFeatures,
    grayscale: {
      mean: +mean.toFixed(1),
      std: +std.toFixed(1),
      min: minV,
      max: maxV,
      dynamicRange: maxV - minV,
    },
    textureScore: +(normalizedScore * 100).toFixed(1),
    textureQuality,
  };
}


// ════════════════════════════════════════════════════════════
//  COMBINED PIPELINE
// ════════════════════════════════════════════════════════════

// ── Blob Detection Helpers ────────────────────────────────

/** Morphological open (erode then dilate) to remove small noise */
function morphOpen(mask, w, h, r) {
  // Erode
  const eroded = new Uint8Array(w * h);
  for (let y = r; y < h - r; y++) {
    for (let x = r; x < w - r; x++) {
      let all = true;
      for (let dy = -r; dy <= r && all; dy++)
        for (let dx = -r; dx <= r && all; dx++)
          if (mask[(y + dy) * w + (x + dx)] === 0) all = false;
      eroded[y * w + x] = all ? 1 : 0;
    }
  }
  // Dilate
  const dilated = new Uint8Array(w * h);
  for (let y = r; y < h - r; y++) {
    for (let x = r; x < w - r; x++) {
      let any = false;
      for (let dy = -r; dy <= r && !any; dy++)
        for (let dx = -r; dx <= r && !any; dx++)
          if (eroded[(y + dy) * w + (x + dx)] === 1) any = true;
      dilated[y * w + x] = any ? 1 : 0;
    }
  }
  return dilated;
}

/** Flood-fill connected component, returns blob stats */
function floodFill(mask, labels, w, h, sx, sy, label) {
  const stack = [[sx, sy]];
  let count = 0, sumX = 0, sumY = 0;
  let minX = w, maxX = 0, minY = h, maxY = 0;
  while (stack.length > 0) {
    const [x, y] = stack.pop();
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const idx = y * w + x;
    if (mask[idx] === 0 || labels[idx] !== 0) continue;
    labels[idx] = label;
    count++; sumX += x; sumY += y;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const bw = maxX - minX + 1, bh = maxY - minY + 1;
  const ar = bw / Math.max(bh, 1);
  const circ = count / (Math.PI * (Math.max(bw, bh) / 2) ** 2);
  let morph = "Fragment";
  if (ar > 4 || ar < 0.25) morph = "Fiber";
  else if (circ > 0.75) morph = "Pellet";
  else if (count > 80 && circ < 0.3) morph = "Film";
  // Estimate size assuming ~2mm field of view
  const fovMicrons = 2000;
  const scale = fovMicrons / w;
  const sizeMicrons = Math.round(Math.max(bw, bh) * scale * 10) / 10;
  return { count, cx: sumX / count, cy: sumY / count, bw, bh, ar, circ, morph, sizeMicrons, minX, minY, maxX, maxY };
}

/** Detect blobs via adaptive threshold + connected components */
function detectBlobs(gray, w, h) {
  // Adaptive threshold
  let sum = 0, sum2 = 0;
  for (let i = 0; i < gray.length; i++) { sum += gray[i]; sum2 += gray[i] * gray[i]; }
  const mean = sum / gray.length;
  const std = Math.sqrt(sum2 / gray.length - mean * mean);
  const thresh = Math.min(mean + 1.5 * std, 200);

  const mask = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) mask[i] = gray[i] > thresh ? 1 : 0;

  const opened = morphOpen(mask, w, h, 1);
  const labels = new Int32Array(w * h);
  let label = 0;
  const blobs = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (opened[y * w + x] === 1 && labels[y * w + x] === 0) {
        label++;
        const blob = floodFill(opened, labels, w, h, x, y, label);
        if (blob.count >= 3) blobs.push(blob); // filter noise (<3 pixels)
      }
    }
  }
  return { blobs, labels };
}

/** Classify each blob's polymer type by average hue of its pixels */
function classifyBlobPolymers(blobs, labels, rgbPixels, w, h) {
  const counts = { PE: 0, PP: 0, PS: 0, PA: 0, Other: 0 };
  for (const blob of blobs) {
    let hueSum = 0, hueN = 0;
    for (let y = blob.minY; y <= blob.maxY; y++) {
      for (let x = blob.minX; x <= blob.maxX; x++) {
        const idx = y * w + x;
        if (labels[idx] === 0) continue; // not part of any blob
        const ri = idx * 3;
        const hsv = rgbToHsv(rgbPixels[ri], rgbPixels[ri + 1], rgbPixels[ri + 2]);
        if (hsv.s > 0.15 && hsv.v > 0.15) { hueSum += hsv.h; hueN++; }
      }
    }
    if (hueN > 0) {
      const avgH = hueSum / hueN;
      if (avgH >= 35 && avgH < 65) counts.PE++;
      else if (avgH >= 65 && avgH < 160) counts.PP++;
      else if (avgH >= 160 && avgH < 260) counts.PS++;
      else if (avgH >= 10 && avgH < 35) counts.PA++;
      else counts.Other++;
    } else counts.Other++;
  }
  return counts;
}

/** Cross-validate AI results with CV blob detection results */
export function crossValidateResults(aiResults, blobData) {
  const aiCount = Number(aiResults.totalParticles) || 0;
  const cvCount = blobData.blobCount;
  const ratio = Math.min(aiCount, cvCount) / Math.max(aiCount, cvCount, 1);
  const agreement = Math.round(ratio * 100);

  // Weighted average: AI 60% (context understanding) + CV 40% (precise counting)
  const adjustedCount = Math.round(aiCount * 0.6 + cvCount * 0.4);
  const aiConf = parseFloat(aiResults.confidence) || 70;

  let adjustedConfidence;
  if (ratio > 0.8) adjustedConfidence = Math.min(aiConf + 10, 98);
  else if (ratio > 0.5) adjustedConfidence = aiConf;
  else adjustedConfidence = Math.max(aiConf - 15, 30);

  // Morphology from CV
  const morphCounts = {};
  for (const b of blobData.blobs) morphCounts[b.morph] = (morphCounts[b.morph] || 0) + 1;
  const total = blobData.blobs.length || 1;
  const morphCV = {};
  for (const [t, c] of Object.entries(morphCounts)) morphCV[t] = Math.round((c / total) * 100);

  // Size distribution from CV
  const sizeDistCV = { "5-20 µm": 0, "20-50 µm": 0, "50-100 µm": 0, "100-300 µm": 0, ">300 µm": 0 };
  for (const b of blobData.blobs) {
    if (b.sizeMicrons <= 20) sizeDistCV["5-20 µm"]++;
    else if (b.sizeMicrons <= 50) sizeDistCV["20-50 µm"]++;
    else if (b.sizeMicrons <= 100) sizeDistCV["50-100 µm"]++;
    else if (b.sizeMicrons <= 300) sizeDistCV["100-300 µm"]++;
    else sizeDistCV[">300 µm"]++;
  }

  return {
    aiCount, cvCount, adjustedCount, agreement,
    originalConfidence: aiConf,
    adjustedConfidence: Math.round(adjustedConfidence * 10) / 10,
    morphologyCV: morphCV,
    sizeDistributionCV: sizeDistCV,
  };
}

/**
 * Run spectral, texture, AND blob detection analyses in parallel.
 */
export async function runCVPipeline(dataUrl) {
  const t0 = Date.now();

  // Get pixels once, share across modules
  const { pixels, width, height } = await getPixels(dataUrl);
  const gray = toGrayscale(pixels, width, height);

  // Run all analyses
  const spectralPromise = analyzeColorChannels(dataUrl);
  const texturePromise = analyzeTexture(dataUrl);

  // Blob detection (sync, runs on shared gray buffer)
  const { blobs, labels } = detectBlobs(gray, width, height);
  const polymerCounts = classifyBlobPolymers(blobs, labels, pixels, width, height);

  // Morphology stats
  const morphStats = {};
  for (const b of blobs) morphStats[b.morph] = (morphStats[b.morph] || 0) + 1;

  // Size distribution
  const sizeDistCV = { "5-20 µm": 0, "20-50 µm": 0, "50-100 µm": 0, "100-300 µm": 0, ">300 µm": 0 };
  for (const b of blobs) {
    if (b.sizeMicrons <= 20) sizeDistCV["5-20 µm"]++;
    else if (b.sizeMicrons <= 50) sizeDistCV["20-50 µm"]++;
    else if (b.sizeMicrons <= 100) sizeDistCV["50-100 µm"]++;
    else if (b.sizeMicrons <= 300) sizeDistCV["100-300 µm"]++;
    else sizeDistCV[">300 µm"]++;
  }

  const avgSize = blobs.length > 0
    ? Math.round(blobs.reduce((s, b) => s + b.sizeMicrons, 0) / blobs.length * 10) / 10
    : 0;

  const [spectral, texture] = await Promise.all([spectralPromise, texturePromise]);
  const elapsed = Date.now() - t0;

  return {
    spectral,
    texture,
    blobDetection: {
      blobCount: blobs.length,
      blobs: blobs.slice(0, 50), // top 50
      polymerCounts,
      morphology: morphStats,
      sizeDistribution: sizeDistCV,
      averageSizeMicrons: avgSize,
    },
    processingTime: elapsed,
    pipelineVersion: "2.0.0",
  };
}
