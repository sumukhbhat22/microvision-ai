import { useState, useRef } from "react";
import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import ImageUpload from "@/components/ImageUpload";
import AnalysisPanel from "@/components/AnalysisPanel";
import ProtocolGuide from "@/components/ProtocolGuide";

const Index = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [analysisFile, setAnalysisFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const uploadRef = useRef<HTMLDivElement>(null);

  const handleImageSelect = (file: File, preview: string) => {
    setSelectedImage(preview);
    setAnalysisFile(file);
    setIsAnalyzing(false);
  };

  const handleClear = () => {
    setSelectedImage(null);
    setAnalysisFile(null);
    setIsAnalyzing(false);
  };

  const handleAnalyze = () => {
    if (selectedImage) setIsAnalyzing(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <HeroSection onScrollToUpload={() => uploadRef.current?.scrollIntoView({ behavior: "smooth" })} />

      <main className="container mx-auto px-4 py-12 space-y-10">
        {/* Upload & Analysis */}
        <div ref={uploadRef} className="max-w-2xl mx-auto space-y-5">
          <div>
            <h2 className="text-xl font-bold text-foreground">Image Analysis</h2>
            <p className="text-sm text-muted-foreground">Upload a UV-fluorescence image of your water sample.</p>
          </div>

          <ImageUpload
            onImageSelect={handleImageSelect}
            selectedImage={selectedImage}
            onClear={handleClear}
          />

          {selectedImage && !isAnalyzing && (
            <button
              onClick={handleAnalyze}
              className="w-full py-3 bg-primary text-primary-foreground font-semibold rounded-lg hover:opacity-90 transition-opacity glow-pulse"
            >
              Analyze Sample
            </button>
          )}

          {isAnalyzing && selectedImage && (
            <AnalysisPanel imagePreview={selectedImage} />
          )}
        </div>

        {/* Protocol */}
        <div className="max-w-2xl mx-auto">
          <ProtocolGuide />
        </div>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        <p>Micro-Vision AI — For research and screening purposes. Not a substitute for certified laboratory analysis.</p>
      </footer>
    </div>
  );
};

export default Index;
