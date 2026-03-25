import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { BottomTabs } from "@/components/BottomTabs";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        {/* Desktop sidebar - hidden on mobile */}
        <div className="hidden md:block">
          <AppSidebar />
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          {/* Header with sidebar trigger (desktop only) */}
          <header className="hidden md:flex h-14 items-center border-b border-border px-4 bg-card/50 backdrop-blur-sm sticky top-0 z-40">
            <SidebarTrigger className="mr-4" />
            <span className="text-sm text-muted-foreground font-medium">
              Personal Health & Fitness Command Center
            </span>
          </header>

          {/* Mobile header */}
          <header className="md:hidden flex h-14 items-center border-b border-border px-4 bg-card/50 backdrop-blur-sm sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-health flex items-center justify-center">
                <span className="text-primary-foreground text-xs font-bold">H</span>
              </div>
              <span className="text-sm font-display font-bold text-foreground">
                Health Command
              </span>
            </div>
          </header>

          {/* Main content */}
          <main className="flex-1 p-4 md:p-6 pb-20 md:pb-6">
            {children}
          </main>
        </div>

        {/* Mobile bottom tabs */}
        <BottomTabs />
      </div>
    </SidebarProvider>
  );
}
