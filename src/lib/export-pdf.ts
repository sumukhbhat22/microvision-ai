/**
 * PDF Report Generator for Micro-Vision AI
 * ──────────────────────────────────────────
 * Generates a professional multi-page PDF report with:
 *  - Header / branding
 *  - Sample image
 *  - AI analysis results (particles, concentration, polymers, sizes)
 *  - Classical CV results (spectral channels, texture features)
 */

import { jsPDF } from "jspdf";

// ── Colors ────────────────────────────────────────────────
const TEAL = [20, 184, 166] as const;   // primary brand
const DARK = [15, 23, 42] as const;     // text
const GRAY = [100, 116, 139] as const;  // muted
const LIGHT = [241, 245, 249] as const; // bg
const WHITE = [255, 255, 255] as const;
const RED = [239, 68, 68] as const;
const AMBER = [245, 158, 11] as const;
const GREEN = [34, 197, 94] as const;

type RGB = readonly [number, number, number];

interface Results {
  totalParticles: number;
  concentration: string;
  avgSize: string;
  confidence: string;
  polymerTypes: { name: string; percentage: number; color: string }[];
  sizeDistribution: { range: string; count: number }[];
  riskLevel: string;
  summary?: string;
  cvAnalysis?: any;
}

// ── Helpers ───────────────────────────────────────────────
function setColor(doc: jsPDF, color: RGB) {
  doc.setTextColor(color[0], color[1], color[2]);
}

function drawRect(doc: jsPDF, x: number, y: number, w: number, h: number, color: RGB) {
  doc.setFillColor(color[0], color[1], color[2]);
  doc.rect(x, y, w, h, "F");
}

function checkPage(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > 280) {
    doc.addPage();
    return 20;
  }
  return y;
}

function sectionTitle(doc: jsPDF, y: number, title: string): number {
  y = checkPage(doc, y, 15);
  drawRect(doc, 15, y, 180, 8, TEAL);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  setColor(doc, WHITE);
  doc.text(title, 20, y + 5.5);
  return y + 13;
}

function labelValue(doc: jsPDF, x: number, y: number, label: string, value: string, labelW = 55) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  setColor(doc, GRAY);
  doc.text(label, x, y);
  doc.setFont("helvetica", "bold");
  setColor(doc, DARK);
  doc.text(value, x + labelW, y);
}

// ══════════════════════════════════════════════════════════
//  MAIN EXPORT
// ══════════════════════════════════════════════════════════

export async function exportReportPDF(results: Results, imagePreview: string) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  let y = 0;

  // ── Page 1: Header ──────────────────────────────────────
  drawRect(doc, 0, 0, pageW, 40, DARK);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  setColor(doc, WHITE);
  doc.text("Micro-Vision AI", 20, 18);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  setColor(doc, [148, 163, 184]);
  doc.text("Microplastic Detection & Analysis Report", 20, 26);
  doc.setFontSize(8);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 20, 33);

  // Risk badge in header
  const riskColors: Record<string, RGB> = { low: GREEN, moderate: AMBER, high: RED };
  const riskLabels: Record<string, string> = { low: "LOW RISK", moderate: "MODERATE RISK", high: "HIGH RISK" };
  const riskCol = riskColors[results.riskLevel] || GRAY;
  const riskLbl = riskLabels[results.riskLevel] || "UNKNOWN";
  drawRect(doc, 140, 12, 50, 10, riskCol);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  setColor(doc, WHITE);
  doc.text(riskLbl, 165, 18.5, { align: "center" });

  y = 48;

  // ── Sample Image ────────────────────────────────────────
  try {
    const imgW = 70, imgH = 52;
    doc.addImage(imagePreview, "JPEG", 15, y, imgW, imgH);

    // Key metrics beside image
    const mx = 95;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    setColor(doc, DARK);
    doc.text("Analysis Overview", mx, y + 5);

    let my = y + 14;
    labelValue(doc, mx, my, "Total Particles:", results.totalParticles.toString(), 40); my += 7;
    labelValue(doc, mx, my, "Concentration:", `${results.concentration} particles/L`, 40); my += 7;
    labelValue(doc, mx, my, "Avg. Size:", `${results.avgSize} µm`, 40); my += 7;
    labelValue(doc, mx, my, "AI Confidence:", `${results.confidence}%`, 40); my += 7;
    labelValue(doc, mx, my, "Risk Level:", results.riskLevel.toUpperCase(), 40);

    y += imgH + 8;
  } catch {
    y += 5;
  }

  // ── AI Summary ──────────────────────────────────────────
  if (results.summary) {
    y = sectionTitle(doc, y, "AI Analysis Summary");
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    setColor(doc, DARK);
    const lines = doc.splitTextToSize(results.summary, 170);
    y = checkPage(doc, y, lines.length * 4.5);
    doc.text(lines, 20, y);
    y += lines.length * 4.5 + 5;
  }

  // ── Polymer Classification ──────────────────────────────
  y = sectionTitle(doc, y, "Polymer Classification (AI)");
  for (const p of results.polymerTypes) {
    y = checkPage(doc, y, 8);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    setColor(doc, DARK);
    doc.text(p.name, 20, y);
    doc.text(`${p.percentage}%`, 120, y);

    // bar
    drawRect(doc, 140, y - 3, 50, 4, LIGHT);
    const barW = Math.max((p.percentage / 100) * 50, 1);
    drawRect(doc, 140, y - 3, barW, 4, TEAL);
    y += 7;
  }
  y += 3;

  // ── Size Distribution ───────────────────────────────────
  y = sectionTitle(doc, y, "Size Distribution");
  const maxCount = Math.max(...results.sizeDistribution.map((s) => s.count), 1);
  for (const s of results.sizeDistribution) {
    y = checkPage(doc, y, 8);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    setColor(doc, DARK);
    doc.text(s.range, 20, y);
    doc.text(s.count.toString(), 115, y, { align: "right" });

    drawRect(doc, 120, y - 3, 70, 4, LIGHT);
    const barW = Math.max((s.count / maxCount) * 70, 1);
    drawRect(doc, 120, y - 3, barW, 4, TEAL);
    y += 7;
  }
  y += 3;

  // ══════════════════════════════════════════════════════════
  //  CLASSICAL CV ANALYSIS
  // ══════════════════════════════════════════════════════════
  if (results.cvAnalysis) {
    const cv = results.cvAnalysis;

    // ── Spectral / Color Channel Analysis ──────────────────
    y = sectionTitle(doc, y, "Spectral / Color Channel Analysis (Classical CV)");

    // Channel stats table
    y = checkPage(doc, y, 30);
    const channels = ["Red", "Green", "Blue"] as const;
    const chKeys = ["red", "green", "blue"] as const;
    const chColors: Record<string, RGB> = { Red: RED, Green: GREEN, Blue: [59, 130, 246] };

    // Table header
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    setColor(doc, GRAY);
    doc.text("Channel", 20, y);
    doc.text("Mean", 60, y);
    doc.text("Std Dev", 85, y);
    doc.text("Min", 110, y);
    doc.text("Max", 130, y);
    y += 2;
    drawRect(doc, 20, y, 130, 0.3, LIGHT);
    y += 4;

    for (let i = 0; i < 3; i++) {
      const stat = cv.spectral.channelStats[chKeys[i]];
      y = checkPage(doc, y, 6);
      doc.setFont("helvetica", "bold");
      setColor(doc, chColors[channels[i]]);
      doc.text(channels[i], 20, y);
      doc.setFont("helvetica", "normal");
      setColor(doc, DARK);
      doc.text(stat.mean.toString(), 60, y);
      doc.text(stat.std.toString(), 85, y);
      doc.text(stat.min.toString(), 110, y);
      doc.text(stat.max.toString(), 130, y);
      y += 6;
    }
    y += 3;

    // Fluorescence metrics
    y = checkPage(doc, y, 12);
    labelValue(doc, 20, y, "Fluorescence Coverage:", `${cv.spectral.fluorCoverage}%`); y += 6;
    labelValue(doc, 20, y, "Background:", `${cv.spectral.backgroundPercentage}%`); y += 6;
    labelValue(doc, 20, y, "Dominant Hue:", `${cv.spectral.dominantHue}°`); y += 8;

    // Spectral polymer mapping
    y = checkPage(doc, y, 10);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    setColor(doc, DARK);
    doc.text("Spectral Polymer Mapping (Nile Red HSV)", 20, y);
    y += 6;

    for (const p of cv.spectral.spectralPolymers) {
      y = checkPage(doc, y, 7);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      setColor(doc, DARK);
      doc.text(p.name, 25, y);
      doc.text(`${p.percentage}%  (${p.pixelCount} px)`, 110, y);
      drawRect(doc, 155, y - 2.5, 35, 3, LIGHT);
      drawRect(doc, 155, y - 2.5, Math.max((p.percentage / 100) * 35, 0.5), 3, TEAL);
      y += 6;
    }
    y += 5;

    // ── Image Texture Analysis ─────────────────────────────
    y = sectionTitle(doc, y, "Image Texture Analysis (Classical CV)");

    // Texture score
    y = checkPage(doc, y, 12);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    setColor(doc, TEAL);
    doc.text(`Texture Score: ${cv.texture.textureScore} / 100`, 20, y);
    y += 5;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    setColor(doc, GRAY);
    doc.text(cv.texture.textureQuality, 20, y);
    y += 8;

    // GLCM features table
    y = checkPage(doc, y, 30);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    setColor(doc, DARK);
    doc.text("GLCM Haralick Features", 20, y);
    y += 6;

    const glcmItems = [
      { label: "Contrast", value: cv.texture.glcm.contrast, desc: "Local intensity variation" },
      { label: "Homogeneity (IDM)", value: cv.texture.glcm.homogeneity, desc: "Diagonal closeness" },
      { label: "Energy (ASM)", value: cv.texture.glcm.energy, desc: "Textural uniformity" },
      { label: "Correlation", value: cv.texture.glcm.correlation, desc: "Gray-level dependency" },
      { label: "Entropy", value: cv.texture.glcm.entropy, desc: "Randomness / complexity" },
    ];

    for (const item of glcmItems) {
      y = checkPage(doc, y, 6);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      setColor(doc, DARK);
      doc.text(item.label, 25, y);
      doc.setFont("helvetica", "bold");
      doc.text(item.value.toString(), 80, y);
      doc.setFont("helvetica", "normal");
      setColor(doc, GRAY);
      doc.text(item.desc, 110, y);
      y += 5.5;
    }
    y += 3;

    // LBP + Edge
    y = checkPage(doc, y, 20);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    setColor(doc, DARK);
    doc.text("LBP & Edge Detection", 20, y);
    y += 6;

    labelValue(doc, 25, y, "Uniform Patterns:", cv.texture.lbp.uniformPatterns.toString()); y += 6;
    labelValue(doc, 25, y, "LBP Entropy:", cv.texture.lbp.lbpEntropy.toString()); y += 6;
    labelValue(doc, 25, y, "Edge Density:", `${cv.texture.edge.edgeDensity}%`); y += 6;
    labelValue(doc, 25, y, "Mean Gradient:", cv.texture.edge.meanGradient.toString()); y += 8;

    // Grayscale stats
    y = checkPage(doc, y, 20);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    setColor(doc, DARK);
    doc.text("Grayscale Statistics", 20, y);
    y += 6;

    labelValue(doc, 25, y, "Mean:", cv.texture.grayscale.mean.toString()); y += 5.5;
    labelValue(doc, 25, y, "Std Dev:", cv.texture.grayscale.std.toString()); y += 5.5;
    labelValue(doc, 25, y, "Range:", `${cv.texture.grayscale.min} – ${cv.texture.grayscale.max}`); y += 5.5;
    labelValue(doc, 25, y, "Dynamic Range:", cv.texture.grayscale.dynamicRange.toString()); y += 8;

    // CV processing time
    y = checkPage(doc, y, 8);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    setColor(doc, GRAY);
    doc.text(`Classical CV pipeline processing time: ${cv.processingTime}ms`, 20, y);
    y += 5;
  }

  // ── Footer on all pages ─────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawRect(doc, 0, 287, pageW, 10, DARK);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    setColor(doc, [148, 163, 184]);
    doc.text("Micro-Vision AI — Microplastic Detection System", 20, 293);
    doc.text(`Page ${p} of ${totalPages}`, 180, 293, { align: "right" });
  }

  // ── Save ────────────────────────────────────────────────
  const timestamp = new Date().toISOString().slice(0, 10);
  doc.save(`MicroVision-AI-Report-${timestamp}.pdf`);
}
