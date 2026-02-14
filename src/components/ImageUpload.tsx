import { useState, useCallback, useRef } from "react";
import { Upload, Image as ImageIcon, X, AlertCircle, Camera, Microscope, Info, Smartphone, ChevronRight } from "lucide-react";

interface ImageUploadProps {
  onImageSelect: (file: File, preview: string) => void;
  selectedImage: string | null;
  onClear: () => void;
}

const ImageUpload = ({ onImageSelect, selectedImage, onClear }: ImageUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      onImageSelect(file, e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }, [onImageSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  if (selectedImage) {
    return (
      <div className="relative rounded-lg overflow-hidden border border-border bg-card">
        <img src={selectedImage} alt="Uploaded sample" className="w-full h-64 md:h-80 object-contain bg-secondary/30" />
        <button
          onClick={onClear}
          className="absolute top-3 right-3 p-1.5 rounded-md bg-background/80 backdrop-blur-sm border border-border hover:bg-destructive hover:text-destructive-foreground transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-background/90 to-transparent p-4">
          <p className="text-sm font-medium text-foreground">Sample image loaded</p>
          <p className="text-xs text-muted-foreground">Ready for analysis</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Camera capture — opens rear camera (macro lens) on mobile */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />

      <button
        onClick={() => cameraInputRef.current?.click()}
        className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white rounded-xl font-semibold text-base transition-all duration-200 shadow-lg hover:shadow-primary/25"
      >
        <Camera className="w-5 h-5" />
        Capture with Macro Lens
      </button>

      {/* Important macro mode alert — always visible on mobile */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 flex items-start gap-2.5">
        <Smartphone className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div className="text-xs text-muted-foreground">
          <p className="font-semibold text-amber-500 mb-1">⚠️ Switch to Macro mode in your camera</p>
          <p>When the camera opens, it defaults to <strong>Photo</strong> mode. Swipe to <strong>"More"</strong> and select <strong>"Macro"</strong> for best results.</p>
        </div>
      </div>

      {/* Tips toggle */}
      <button
        onClick={() => setShowTips(!showTips)}
        className="w-full flex items-center justify-center gap-2 text-xs text-primary hover:text-primary/80 transition-colors"
      >
        <Info className="w-3.5 h-3.5" />
        {showTips ? "Hide" : "Show"} how to enable Macro mode on your phone
      </button>

      {showTips && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-4 text-sm">
          {/* Brand-specific macro instructions */}
          <div className="space-y-3">
            <h4 className="text-primary font-semibold flex items-center gap-2">
              <Smartphone className="w-4 h-4" />
              How to find Macro Mode on your phone
            </h4>

            {[
              {
                brand: "Samsung Galaxy",
                steps: "Photo → More → Macro",
                detail: "Swipe camera modes left → tap \"MORE\" → select \"MACRO\"",
              },
              {
                brand: "Xiaomi / Redmi / POCO",
                steps: "Photo → More → Macro",
                detail: "Swipe modes left → tap \"More\" → tap the flower 🌸 icon (Macro)",
              },
              {
                brand: "OnePlus",
                steps: "Photo → More → Macro",
                detail: "Swipe camera modes → tap \"MORE\" → select \"MACRO\"",
              },
              {
                brand: "Realme / Oppo",
                steps: "Photo → More → Macro",
                detail: "Swipe left on modes bar → tap \"MORE\" → select \"MACRO\" or \"MICROSCOPE\"",
              },
              {
                brand: "Vivo / iQOO",
                steps: "Photo → More → Super Macro",
                detail: "Swipe modes → tap \"More\" → select \"Super Macro\"",
              },
              {
                brand: "Motorola",
                steps: "Photo → Macro icon",
                detail: "Look for the flower icon 🌸 in the top toolbar while in Photo mode",
              },
              {
                brand: "iPhone 13 Pro+",
                steps: "Automatic",
                detail: "Move close to subject — macro mode activates automatically (ultrawide lens)",
              },
            ].map(({ brand, steps, detail }) => (
              <div key={brand} className="rounded-lg border border-border bg-card/50 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground text-xs">{brand}</span>
                  <span className="text-[10px] font-mono text-primary bg-primary/10 px-2 py-0.5 rounded-full">{steps}</span>
                </div>
                <p className="text-[11px] text-muted-foreground flex items-start gap-1">
                  <ChevronRight className="w-3 h-3 shrink-0 mt-0.5 text-primary" />
                  {detail}
                </p>
              </div>
            ))}
          </div>

          {/* General capture steps */}
          <div className="space-y-2 pt-2 border-t border-border">
            <h4 className="text-primary font-semibold flex items-center gap-2">
              <Microscope className="w-4 h-4" />
              Capture Steps
            </h4>
            <div className="space-y-1.5 text-muted-foreground">
              {[
                "Attach clip-on macro lens (20x–60x) over rear camera",
                "Place stained filter on flat dark surface",
                "UV LED (365nm) at 45° angle to sample",
                "Turn off all room lights",
                "Switch to Macro mode (see above for your phone)",
                "Hold 2–5 cm from sample → tap to focus → capture",
              ].map((text, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <span className="text-primary font-bold mt-0.5 w-4 shrink-0">{i + 1}.</span>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 bg-primary/5 border border-primary/10 rounded-lg">
            <p className="text-xs text-primary/80">
              <strong>No macro mode?</strong> Use the clip-on macro lens with regular Photo mode — bring the phone very close (2–3 cm) and tap to focus. The clip-on lens does most of the magnification work.
            </p>
          </div>
        </div>
      )}

      {/* Divider */}
      <div className="flex items-center gap-4">
        <div className="flex-1 h-px bg-border" />
        <span className="text-xs text-muted-foreground font-medium">OR UPLOAD FILE</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      {/* Existing drag-and-drop upload */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`
          relative rounded-lg border-2 border-dashed p-10 md:p-16 text-center cursor-pointer transition-all
          ${isDragging
            ? "border-primary bg-primary/5 shadow-[var(--shadow-glow)]"
            : "border-border hover:border-primary/50 hover:bg-card/50"
          }
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        
        <div className="space-y-4">
          <div className="w-14 h-14 mx-auto rounded-xl bg-primary/10 flex items-center justify-center">
            {isDragging ? (
              <ImageIcon className="w-7 h-7 text-primary" />
            ) : (
              <Upload className="w-7 h-7 text-primary" />
            )}
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">
              {isDragging ? "Drop image here" : "Upload sample image"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Drag & drop or click to browse
            </p>
          </div>
          <div className="flex items-start gap-2 text-xs text-muted-foreground bg-secondary/50 rounded-md p-3 max-w-sm mx-auto text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Best results with 5µm membrane filtered, Nile Red stained samples under UV (365nm) illumination.</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImageUpload;
