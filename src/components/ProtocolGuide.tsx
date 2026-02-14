import { Droplets, FlaskConical, Sun, Camera } from "lucide-react";

const steps = [
  {
    icon: Droplets,
    title: "Filter Sample",
    desc: "Pass water sample through a 5µm polycarbonate membrane filter to capture microplastic particles.",
  },
  {
    icon: FlaskConical,
    title: "Apply Nile Red",
    desc: "Stain the membrane with Nile Red dye solution (1 µg/mL in acetone). Allow 10 min incubation.",
  },
  {
    icon: Sun,
    title: "UV Illumination",
    desc: "Illuminate the stained filter under 365nm UV light. Microplastics will fluoresce brightly.",
  },
  {
    icon: Camera,
    title: "Capture Image",
    desc: "Photograph the glowing particles with your smartphone camera. Ensure dark environment for best contrast.",
  },
];

const ProtocolGuide = () => {
  return (
    <section className="rounded-lg border border-border bg-card p-6 space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">Sample Preparation Protocol</h2>
        <p className="text-sm text-muted-foreground">Follow these steps before uploading your image for analysis.</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        {steps.map((step, i) => (
          <div key={step.title} className="flex gap-3 p-3 rounded-lg bg-secondary/30">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <step.icon className="w-4 h-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                <span className="text-primary font-mono mr-1">{String(i + 1).padStart(2, "0")}</span>
                {step.title}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ProtocolGuide;
