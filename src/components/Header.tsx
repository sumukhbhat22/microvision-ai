import { Microscope, FlaskConical } from "lucide-react";

const Header = () => {
  return (
    <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
            <Microscope className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">Micro-Vision AI</h1>
            <p className="text-xs text-muted-foreground leading-none">Microplastic Detection System</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <FlaskConical className="w-4 h-4" />
          <span className="hidden sm:inline">Screening Tool</span>
        </div>
      </div>
    </header>
  );
};

export default Header;
