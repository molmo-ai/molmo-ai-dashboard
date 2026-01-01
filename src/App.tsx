import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Auth from "./pages/Auth";
import DashboardOverview from "./pages/dashboard/Overview";
import ModelsPage from "./pages/dashboard/Models";
import ModelDetailsPage from "./pages/dashboard/ModelDetails";
import ComparePage from "./pages/dashboard/Compare";
import BatchTrainingPage from "./pages/dashboard/BatchTraining";
import TrainingPage from "./pages/dashboard/Training";
import FineTuningPage from "./pages/dashboard/FineTuning";
import DeploymentsPage from "./pages/dashboard/Deployments";
import AnalyticsPage from "./pages/dashboard/Analytics";
import EducationPage from "./pages/dashboard/Education";
import SettingsPage from "./pages/dashboard/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="dark" storageKey="molmo-ui-theme">
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Auth />} />
              <Route path="/dashboard" element={<ProtectedRoute><DashboardOverview /></ProtectedRoute>} />
              <Route path="/dashboard/models" element={<ProtectedRoute><ModelsPage /></ProtectedRoute>} />
              <Route path="/dashboard/models/:id" element={<ProtectedRoute><ModelDetailsPage /></ProtectedRoute>} />
              <Route path="/dashboard/compare" element={<ProtectedRoute><ComparePage /></ProtectedRoute>} />
              <Route path="/dashboard/batch-training" element={<ProtectedRoute><BatchTrainingPage /></ProtectedRoute>} />
              <Route path="/dashboard/training" element={<ProtectedRoute><TrainingPage /></ProtectedRoute>} />
              <Route path="/dashboard/fine-tuning" element={<ProtectedRoute><FineTuningPage /></ProtectedRoute>} />
              <Route path="/dashboard/deployments" element={<ProtectedRoute><DeploymentsPage /></ProtectedRoute>} />
              <Route path="/dashboard/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
              <Route path="/dashboard/education" element={<ProtectedRoute><EducationPage /></ProtectedRoute>} />
              <Route path="/dashboard/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
