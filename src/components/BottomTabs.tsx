import { useLocation } from "react-router-dom";
import { NavLink } from "@/components/NavLink";
import { 
  LayoutDashboard, ListChecks, Utensils, Droplets, Pill, Settings 
} from "lucide-react";

const tabs = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Habits", url: "/habits", icon: ListChecks },
  { title: "Food", url: "/food", icon: Utensils },
  { title: "Water", url: "/water", icon: Droplets },
  { title: "Supplements", url: "/supplements", icon: Pill },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function BottomTabs() {
  const location = useLocation();

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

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
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors min-w-0 ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <tab.icon className={`w-5 h-5 ${active ? "text-primary" : ""}`} />
              <span className={`text-[10px] font-medium truncate ${active ? "font-semibold" : ""}`}>
                {tab.title}
              </span>
              {active && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
              )}
            </NavLink>
          );
        })}
      </div>
      {/* Safe area padding for iOS */}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
