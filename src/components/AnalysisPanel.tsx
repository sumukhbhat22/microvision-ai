import { useState, useEffect } from "react";
import { Loader2, CheckCircle2, Microscope, AlertCircle } from "lucide-react";
import { analyzeSample } from "@/lib/api";
import ResultsDashboard from "./ResultsDashboard";
import { toast } from "sonner";

interface AnalysisPanelProps {
  imagePreview: string;
}

type AnalysisStage = "uploading" | "analyzing" | "complete" | "error";

const AnalysisPanel = ({ imagePreview }: AnalysisPanelProps) => {
  const [stage, setStage] = useState<AnalysisStage>("uploading");
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const runAnalysis = async () => {
    try {
      setStage("uploading");
      setError(null);
      setElapsed(0);

      await new Promise((r) => setTimeout(r, 400));
      setStage("analyzing");

      const data = await analyzeSample(imagePreview);

      setResults(data);
      setStage("complete");
    } catch (e: any) {
      console.error("Analysis error:", e);
      setError(e.message || "Analysis failed. Please try again.");
      setStage("error");
      toast.error(e.message || "Analysis failed");
    }
  };

  useEffect(() => {
    runAnalysis();
  }, [imagePreview]);

  // Elapsed timer while analyzing
  useEffect(() => {
    if (stage !== "analyzing") return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [stage]);

  const analyzingLabel =
    elapsed < 5
      ? "AI analyzing fluorescent particles..."
      : elapsed < 15
      ? "Still analyzing... AI is processing the image"
      : elapsed < 30
      ? "Taking a bit longer... retrying with backup models"
      : "Almost there... please be patient";

  const stageItems = [
    { id: "uploading", label: "Compressing & sending image..." },
    { id: "analyzing", label: analyzingLabel },
    { id: "complete", label: "AI + Classical CV analysis complete" },
  ];

  if (stage === "error") {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 text-destructive shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-semibold text-foreground">Analysis Failed</p>
          <p className="text-xs text-muted-foreground">{error}</p>
        </div>
        <button
          onClick={runAnalysis}
          className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity shrink-0"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Microscope className="w-4 h-4 text-primary" />
          AI Analysis Pipeline
        </div>
        <div className="space-y-3">
          {stageItems.map((item) => {
            const stageOrder = ["uploading", "analyzing", "complete"];
            const currentIdx = stageOrder.indexOf(stage);
            const itemIdx = stageOrder.indexOf(item.id);
            const isDone = itemIdx < currentIdx || stage === "complete";
            const isActive = item.id === stage && stage !== "complete";

            return (
              <div key={item.id} className="flex items-center gap-3">
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                ) : isActive ? (
                  <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-border shrink-0" />
                )}
                <span className={`text-sm ${isDone ? "text-foreground" : isActive ? "text-primary font-medium" : "text-muted-foreground"}`}>
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
        {stage !== "complete" && (
          <div className="w-full bg-secondary rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-primary h-full rounded-full transition-all duration-1000 ease-out"
              style={{ width: stage === "uploading" ? "30%" : stage === "analyzing" ? "70%" : "100%" }}
            />
          </div>
        )}
      </div>

      {stage === "complete" && results && (
        <ResultsDashboard results={results} imagePreview={imagePreview} />
      )}
    </div>
  );
};

export default AnalysisPanel;
