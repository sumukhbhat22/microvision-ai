import heroImage from "@/assets/hero-fluorescence.jpg";
import { ArrowDown, Shield, Zap, Target } from "lucide-react";

const HeroSection = ({ onScrollToUpload }: { onScrollToUpload: () => void }) => {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        <img src={heroImage} alt="UV fluorescence microscopy of microplastic particles" className="w-full h-full object-cover opacity-30 dark:opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/80 to-background" />
      </div>

      <div className="relative container mx-auto px-4 py-20 md:py-32">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-primary/5 text-primary text-sm font-medium">
            <span className="w-2 h-2 rounded-full bg-primary particle-fade" />
            UV Fluorescence Detection
          </div>
          
          <h1 className="text-4xl md:text-6xl font-bold text-foreground tracking-tight leading-tight">
            Smartphone-Based
            <span className="block text-primary">Microplastic Detection</span>
          </h1>
          
          <p className="text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
            Upload UV-illuminated images of Nile Red stained water samples. Our AI screening tool identifies and quantifies fluorescent microplastic particles for preliminary analysis.
          </p>

          <button
            onClick={onScrollToUpload}
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-semibold rounded-lg hover:opacity-90 transition-opacity shadow-lg"
          >
            Start Analysis
            <ArrowDown className="w-4 h-4" />
          </button>

          <div className="grid grid-cols-3 gap-4 pt-8 max-w-lg mx-auto">
            {[
              { icon: Target, label: "5µm Detection", desc: "Membrane filter" },
              { icon: Zap, label: "UV Analysis", desc: "Nile Red stain" },
              { icon: Shield, label: "Screening Tool", desc: "Preliminary analysis" },
            ].map(({ icon: Icon, label, desc }) => (
              <div key={label} className="text-center space-y-1">
                <Icon className="w-5 h-5 text-primary mx-auto" />
                <p className="text-sm font-semibold text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
