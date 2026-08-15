import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AppLayout } from "@/components/AppLayout";
import Dashboard from "./pages/Dashboard";
import Habits from "./pages/Habits";
import Supplements from "./pages/Supplements";
import HealthMetrics from "./pages/HealthMetrics";
import Fitbit from "./pages/Fitbit";
import Goals from "./pages/Goals";
import Reports from "./pages/Reports";
import Documents from "./pages/Documents";
import Water from "./pages/Water";
import Gym from "./pages/Gym";
import Food from "./pages/Food";
import Pain from "./pages/Pain";
import Glucose from "./pages/Glucose";
import SettingsPage from "./pages/Settings";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import { MonthlyBackupReminder } from "@/components/MonthlyBackupReminder";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <MonthlyBackupReminder />
          <Routes>
            {/* Public auth routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Protected routes */}
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/habits" element={<Habits />} />
                      <Route path="/supplements" element={<Supplements />} />
                      <Route path="/health-metrics" element={<HealthMetrics />} />
                      <Route path="/fitbit" element={<Fitbit />} />
                      <Route path="/goals" element={<Goals />} />
                      <Route path="/reports" element={<Reports />} />
                      <Route path="/documents" element={<Documents />} />
                      <Route path="/water" element={<Water />} />
                      <Route path="/gym" element={<Gym />} />
                      <Route path="/food" element={<Food />} />
                      <Route path="/pain" element={<Pain />} />
                      <Route path="/glucose" element={<Glucose />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
