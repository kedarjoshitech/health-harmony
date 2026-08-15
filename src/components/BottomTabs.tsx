import { useState } from "react";
import { useLocation } from "react-router-dom";
import { NavLink } from "@/components/NavLink";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  LayoutDashboard, ListChecks, Utensils, Droplets, Pill, Settings,
  MoreHorizontal, HeartPulse, Droplet, Watch, Dumbbell, Target, BarChart3, FileText, Activity,
} from "lucide-react";

const tabs = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Habits", url: "/habits", icon: ListChecks },
  { title: "Food", url: "/food", icon: Utensils },
  { title: "Water", url: "/water", icon: Droplets },
  { title: "Supplements", url: "/supplements", icon: Pill },
];

const moreLinks = [
  { title: "Glucose (CGM)", url: "/glucose", icon: Droplet },
  { title: "Health Metrics", url: "/health-metrics", icon: HeartPulse },
  { title: "Fitbit Sync", url: "/fitbit", icon: Watch },
  { title: "Pain & Arthritis", url: "/pain", icon: Activity },
  { title: "Gym", url: "/gym", icon: Dumbbell },
  { title: "Goals", url: "/goals", icon: Target },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "Documents", url: "/documents", icon: FileText },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function BottomTabs() {
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  const moreActive = moreLinks.some((l) => isActive(l.url));

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border backdrop-blur-lg bg-opacity-95">
      <div className="flex items-center justify-around h-16 px-1">
        {tabs.map((tab) => {
          const active = isActive(tab.url);
          return (
            <NavLink
              key={tab.url}
              to={tab.url}
              end={tab.url === "/"}
              className={`flex flex-col items-center gap-1 px-2 py-2 rounded-lg transition-colors min-w-0 ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <tab.icon className="w-5 h-5" />
              <span className={`text-[10px] font-medium truncate ${active ? "font-semibold" : ""}`}>
                {tab.title}
              </span>
            </NavLink>
          );
        })}

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button
              className={`flex flex-col items-center gap-1 px-2 py-2 rounded-lg transition-colors min-w-0 ${
                moreActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <MoreHorizontal className="w-5 h-5" />
              <span className={`text-[10px] font-medium ${moreActive ? "font-semibold" : ""}`}>More</span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <SheetHeader className="text-left">
              <SheetTitle>More</SheetTitle>
            </SheetHeader>
            <div className="grid grid-cols-3 gap-3 pt-4">
              {moreLinks.map((link) => (
                <NavLink
                  key={link.url}
                  to={link.url}
                  onClick={() => setOpen(false)}
                  className={`flex flex-col items-center gap-2 rounded-xl border border-border p-3 text-center ${
                    isActive(link.url) ? "text-primary border-primary/40 bg-primary/5" : "text-muted-foreground"
                  }`}
                >
                  <link.icon className="w-5 h-5" />
                  <span className="text-[11px] font-medium leading-tight">{link.title}</span>
                </NavLink>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      </div>
      {/* Safe area padding for iOS */}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
