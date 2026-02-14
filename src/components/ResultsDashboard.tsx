import { useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Download, BarChart3, FlaskConical, Ruler, ShieldAlert, Palette, Fingerprint, Activity, Eye, Layers, Loader2, Shield, Shapes, XCircle, ImageIcon } from "lucide-react";
import { exportReportPDF } from "@/lib/export-pdf";

interface ChannelStat {
  mean: number;
  std: number;
  min: number;
  max: number;
}

interface SpectralPolymer {
  name: string;
  pixelCount: number;
  percentage: number;
  color: string;
}

interface HueBin {
  hue: string;
  intensity: number;
}

interface GLCMFeatures {
  contrast: number;
  homogeneity: number;
  energy: number;
  correlation: number;
  entropy: number;
}

interface CVAnalysis {
  spectral: {
    channelStats: { red: ChannelStat; green: ChannelStat; blue: ChannelStat };
    fluorCoverage: number;
    backgroundPercentage: number;
    dominantHue: number;
    spectralPolymers: SpectralPolymer[];
    hueHistogram: HueBin[];
  };
  texture: {
    glcm: GLCMFeatures;
    lbp: { uniformPatterns: number; lbpEntropy: number };
    edge: { edgeDensity: number; meanGradient: number };
    grayscale: { mean: number; std: number; min: number; max: number; dynamicRange: number };
    textureScore: number;
    textureQuality: string;
  };
  blobDetection?: {
    blobCount: number;
    polymerCounts: Record<string, number>;
    morphology: Record<string, number>;
    sizeDistribution: Record<string, number>;
    averageSizeMicrons: number;
  };
  processingTime: number;
}

interface CrossValidation {
  aiCount: number;
  cvCount: number;
  adjustedCount: number;
  agreement: number;
  originalConfidence: number;
  adjustedConfidence: number;
  morphologyCV: Record<string, number>;
  sizeDistributionCV: Record<string, number>;
}

interface Results {
  totalParticles: number;
  concentration: string;
  avgSize: string;
  confidence: string;
  polymerTypes: { name: string; percentage: number; color: string }[];
  sizeDistribution: { range: string; count: number }[];
  morphology?: { type: string; percentage: number }[];
  riskLevel: string;
  summary?: string;
  imageQuality?: string;
  falsePositivesFiltered?: number;
  cvAnalysis?: CVAnalysis;
  crossValidation?: CrossValidation;
}

const ResultsDashboard = ({ results, imagePreview }: { results: Results; imagePreview: string }) => {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportReportPDF(results, imagePreview);
    } catch (err) {
      console.error("PDF export failed:", err);
    } finally {
      setExporting(false);
    }
  };

  const riskConfig = {
    low: { icon: CheckCircle2, label: "Low Contamination", className: "text-primary border-primary/30 bg-primary/5" },
    moderate: { icon: Info, label: "Moderate Contamination", className: "text-accent border-accent/30 bg-accent/5" },
    high: { icon: AlertTriangle, label: "High Contamination", className: "text-destructive border-destructive/30 bg-destructive/5" },
  }[results.riskLevel] ?? { icon: Info, label: "Unknown", className: "text-muted-foreground border-border bg-secondary" };

  const RiskIcon = riskConfig.icon;
  const maxCount = Math.max(...results.sizeDistribution.map((s) => s.count));

  return (
    <div className="space-y-4">
      {/* Risk Banner */}
      <div className={`flex items-center gap-3 rounded-lg border p-4 ${riskConfig.className}`}>
        <RiskIcon className="w-5 h-5 shrink-0" />
        <div>
          <p className="font-semibold text-sm">{riskConfig.label}</p>
          <p className="text-xs opacity-80">{results.totalParticles} particles detected • {results.confidence}% confidence</p>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { icon: FlaskConical, label: "Particles", value: results.totalParticles.toString(), unit: "total" },
          { icon: BarChart3, label: "Concentration", value: results.concentration, unit: "particles/L" },
          { icon: Ruler, label: "Avg. Size", value: results.avgSize, unit: "µm" },
          { icon: ShieldAlert, label: "Confidence", value: `${results.confidence}%`, unit: "AI model" },
        ].map(({ icon: Icon, label, value, unit }) => (
          <div key={label} className="rounded-lg border border-border bg-card p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Icon className="w-3.5 h-3.5" />
              <span className="text-xs font-medium">{label}</span>
            </div>
            <p className="text-2xl font-bold text-foreground font-mono">{value}</p>
            <p className="text-xs text-muted-foreground">{unit}</p>
          </div>
        ))}
      </div>

      {/* Polymer Types */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Polymer Classification</h3>
        <div className="space-y-3">
          {results.polymerTypes.map((type) => (
            <div key={type.name} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground">{type.name}</span>
                <span className="font-mono text-muted-foreground">{type.percentage}%</span>
              </div>
              <div className="w-full bg-secondary rounded-full h-2 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${type.percentage}%`, backgroundColor: type.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Size Distribution */}
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Size Distribution</h3>
        <div className="space-y-2">
          {results.sizeDistribution.map((s) => (
            <div key={s.range} className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-20 font-mono shrink-0">{s.range}</span>
              <div className="flex-1 bg-secondary rounded-full h-5 overflow-hidden">
                <div
                  className="h-full bg-primary/70 rounded-full transition-all duration-700 flex items-center justify-end pr-2"
                  style={{ width: `${(s.count / maxCount) * 100}%` }}
                >
                  <span className="text-[10px] font-mono text-primary-foreground">{s.count}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Summary */}
      {results.summary && (
        <div className="rounded-lg border border-border bg-card p-5 space-y-2">
          <h3 className="text-sm font-semibold text-foreground">AI Analysis Summary</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{results.summary}</p>
        </div>
      )}

      {/* ─── Cross-Validation ─── */}
      {results.crossValidation && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">AI ↔ CV Cross-Validation</h3>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
              results.crossValidation.agreement >= 80
                ? "bg-green-500/10 text-green-600"
                : results.crossValidation.agreement >= 50
                ? "bg-yellow-500/10 text-yellow-600"
                : "bg-red-500/10 text-red-600"
            }`}>
              {results.crossValidation.agreement}% agreement
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "AI Count", value: results.crossValidation.aiCount, desc: "LLM detection" },
              { label: "CV Count", value: results.crossValidation.cvCount, desc: "Blob detection" },
              { label: "Adjusted Count", value: results.crossValidation.adjustedCount, desc: "60/40 weighted" },
              {
                label: "Confidence",
                value: `${results.crossValidation.adjustedConfidence}%`,
                desc: `was ${results.crossValidation.originalConfidence}%`,
              },
            ].map(({ label, value, desc }) => (
              <div key={label} className="rounded-lg border border-border bg-card p-3 space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
                <p className="text-xl font-bold text-foreground font-mono">{value}</p>
                <p className="text-[10px] text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Image Quality & False Positives ─── */}
      {(results.imageQuality || results.falsePositivesFiltered !== undefined) && (
        <div className="grid grid-cols-2 gap-3">
          {results.imageQuality && (
            <div className="rounded-lg border border-border bg-card p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <ImageIcon className="w-3.5 h-3.5" />
                <span className="text-xs font-medium">Image Quality</span>
              </div>
              <p className={`text-lg font-bold font-mono capitalize ${
                results.imageQuality === "excellent" ? "text-green-500" :
                results.imageQuality === "good" ? "text-primary" :
                results.imageQuality === "moderate" ? "text-yellow-500" : "text-red-500"
              }`}>{results.imageQuality}</p>
            </div>
          )}
          {results.falsePositivesFiltered !== undefined && results.falsePositivesFiltered > 0 && (
            <div className="rounded-lg border border-border bg-card p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <XCircle className="w-3.5 h-3.5" />
                <span className="text-xs font-medium">False Positives Filtered</span>
              </div>
              <p className="text-lg font-bold text-green-500 font-mono">{results.falsePositivesFiltered}</p>
              <p className="text-[10px] text-muted-foreground">Non-plastic particles excluded</p>
            </div>
          )}
        </div>
      )}

      {/* ─── Morphology Classification ─── */}
      {results.morphology && results.morphology.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Shapes className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Particle Morphology</h3>
          </div>
          <div className="space-y-3">
            {results.morphology.map((m) => {
              const morphColors: Record<string, string> = {
                Fragment: "hsl(340, 70%, 55%)",
                Fiber: "hsl(200, 70%, 50%)",
                Film: "hsl(45, 90%, 55%)",
                Pellet: "hsl(175, 80%, 45%)",
                Foam: "hsl(260, 60%, 60%)",
              };
              return (
                <div key={m.type} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-foreground">{m.type}</span>
                    <span className="font-mono text-muted-foreground">{m.percentage}%</span>
                  </div>
                  <div className="w-full bg-secondary rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${m.percentage}%`, backgroundColor: morphColors[m.type] || "hsl(var(--primary))" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── Classical CV Analysis ─── */}
      {results.cvAnalysis && (
        <>
          <div className="pt-2">
            <div className="flex items-center gap-2 mb-3">
              <Layers className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">Classical CV Pipeline</h2>
              <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-mono">
                {results.cvAnalysis.processingTime}ms
              </span>
            </div>
          </div>

          {/* ─── Spectral / Color Channel Analysis ─── */}
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Spectral / Color Channel Analysis</h3>
            </div>

            {/* Channel Stats */}
            <div className="grid grid-cols-3 gap-2">
              {(["red", "green", "blue"] as const).map((ch) => {
                const stat = results.cvAnalysis!.spectral.channelStats[ch];
                const colors = { red: "bg-red-500", green: "bg-green-500", blue: "bg-blue-500" };
                const labels = { red: "R", green: "G", blue: "B" };
                return (
                  <div key={ch} className="rounded-lg border border-border p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${colors[ch]}`} />
                      <span className="text-xs font-bold text-foreground">{labels[ch]} Channel</span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">Mean</span>
                        <span className="font-mono text-foreground">{stat.mean}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">Std</span>
                        <span className="font-mono text-foreground">{stat.std}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">Range</span>
                        <span className="font-mono text-foreground">{stat.min}–{stat.max}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Fluorescence Coverage */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Activity className="w-3 h-3" />
                  <span className="text-xs font-medium">Fluorescence Coverage</span>
                </div>
                <p className="text-xl font-bold text-foreground font-mono">{results.cvAnalysis.spectral.fluorCoverage}%</p>
                <p className="text-[10px] text-muted-foreground">of image area is fluorescent</p>
              </div>
              <div className="rounded-lg border border-border p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Eye className="w-3 h-3" />
                  <span className="text-xs font-medium">Dominant Hue</span>
                </div>
                <p className="text-xl font-bold text-foreground font-mono">{results.cvAnalysis.spectral.dominantHue}°</p>
                <p className="text-[10px] text-muted-foreground">peak fluorescence wavelength</p>
              </div>
            </div>

            {/* Spectral Polymer Classification */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Spectral Polymer Mapping (Nile Red HSV)</h4>
              <div className="space-y-2">
                {results.cvAnalysis.spectral.spectralPolymers.map((p) => (
                  <div key={p.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                        <span className="text-foreground">{p.name}</span>
                      </div>
                      <span className="font-mono text-muted-foreground">{p.percentage}% ({p.pixelCount} px)</span>
                    </div>
                    <div className="w-full bg-secondary rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{ width: `${p.percentage}%`, backgroundColor: p.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hue Histogram */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Hue Intensity Distribution</h4>
              <div className="flex items-end gap-1 h-16">
                {results.cvAnalysis.spectral.hueHistogram.map((bin, i) => {
                  const maxI = Math.max(...results.cvAnalysis!.spectral.hueHistogram.map((b) => b.intensity), 0.01);
                  const pct = (bin.intensity / maxI) * 100;
                  const hueColor = `hsl(${i * 30}, 70%, 50%)`;
                  return (
                    <div key={bin.hue} className="flex-1 flex flex-col items-center gap-0.5">
                      <div
                        className="w-full rounded-t transition-all duration-500"
                        style={{ height: `${Math.max(pct, 2)}%`, backgroundColor: hueColor, minHeight: 2 }}
                      />
                      <span className="text-[8px] text-muted-foreground font-mono">{bin.hue}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ─── Image Texture Analysis ─── */}
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Image Texture Analysis</h3>
            </div>

            {/* Texture Score Banner */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 flex items-center gap-4">
              <div className="relative w-14 h-14 shrink-0">
                <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
                  <circle cx="18" cy="18" r="15.5" fill="none" stroke="hsl(var(--secondary))" strokeWidth="3" />
                  <circle
                    cx="18" cy="18" r="15.5" fill="none" stroke="hsl(var(--primary))" strokeWidth="3"
                    strokeDasharray={`${results.cvAnalysis.texture.textureScore * 0.974} 100`}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground font-mono">
                  {results.cvAnalysis.texture.textureScore}
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Texture Complexity Score</p>
                <p className="text-xs text-muted-foreground">{results.cvAnalysis.texture.textureQuality}</p>
              </div>
            </div>

            {/* GLCM Features */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">GLCM Haralick Features</h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {[
                  { label: "Contrast", value: results.cvAnalysis.texture.glcm.contrast, desc: "Local intensity variation" },
                  { label: "Homogeneity", value: results.cvAnalysis.texture.glcm.homogeneity, desc: "Diagonal closeness (IDM)" },
                  { label: "Energy", value: results.cvAnalysis.texture.glcm.energy, desc: "Textural uniformity (ASM)" },
                  { label: "Correlation", value: results.cvAnalysis.texture.glcm.correlation, desc: "Gray-level linear dependency" },
                  { label: "Entropy", value: results.cvAnalysis.texture.glcm.entropy, desc: "Randomness / complexity" },
                ].map(({ label, value, desc }) => (
                  <div key={label} className="rounded-lg border border-border p-3 space-y-1">
                    <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
                    <p className="text-lg font-bold text-foreground font-mono">{value}</p>
                    <p className="text-[9px] text-muted-foreground">{desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* LBP & Edge Features */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border p-4 space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">LBP Analysis</h4>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Uniform Patterns</span>
                    <span className="font-mono text-foreground">{results.cvAnalysis.texture.lbp.uniformPatterns}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">LBP Entropy</span>
                    <span className="font-mono text-foreground">{results.cvAnalysis.texture.lbp.lbpEntropy}</span>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-border p-4 space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Edge Detection (Sobel)</h4>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Edge Density</span>
                    <span className="font-mono text-foreground">{results.cvAnalysis.texture.edge.edgeDensity}%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Mean Gradient</span>
                    <span className="font-mono text-foreground">{results.cvAnalysis.texture.edge.meanGradient}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Grayscale Stats */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Grayscale Statistics</h4>
              <div className="grid grid-cols-5 gap-2">
                {[
                  { label: "Mean", value: results.cvAnalysis.texture.grayscale.mean },
                  { label: "Std Dev", value: results.cvAnalysis.texture.grayscale.std },
                  { label: "Min", value: results.cvAnalysis.texture.grayscale.min },
                  { label: "Max", value: results.cvAnalysis.texture.grayscale.max },
                  { label: "Dynamic Range", value: results.cvAnalysis.texture.grayscale.dynamicRange },
                ].map(({ label, value }) => (
                  <div key={label} className="text-center rounded-lg border border-border p-2">
                    <p className="text-lg font-bold text-foreground font-mono">{value}</p>
                    <p className="text-[9px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Export */}
      <button
        onClick={handleExport}
        disabled={exporting}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-border bg-card rounded-lg text-sm font-medium text-foreground hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {exporting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Generating PDF...
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            Export Report (PDF)
          </>
        )}
      </button>
    </div>
  );
};

export default ResultsDashboard;
