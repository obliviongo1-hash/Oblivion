import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { LanguageProvider } from "@/hooks/useLanguage";
import Landing from "@/pages/Landing";
import Auth from "@/pages/Auth";
import ClientApp from "@/pages/ClientApp";
import DriverApp from "@/pages/DriverApp";
import AdminDashboard from "@/pages/AdminDashboard";
import NotFound from "@/pages/not-found";

function Router() {
  const { user, isLoading, isAuthenticated } = useAuth();

  // Show landing page for unauthenticated users or while loading
  if (isLoading || !isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/auth" component={Auth} />
        <Route path="/login" component={Auth} />
        <Route path="/register" component={Auth} />
        <Route path="/admin" component={() => { window.location.href = '/auth'; return null; }} />
        <Route path="/driver" component={() => { window.location.href = '/auth'; return null; }} />
        <Route path="/client" component={() => { window.location.href = '/auth'; return null; }} />
        <Route component={NotFound} />
      </Switch>
    );
  }

  // Route authenticated users based on their role
  return (
    <Switch>
      <Route path="/">
        {user?.role === 'admin' ? (
          <AdminDashboard />
        ) : user?.role === 'driver' ? (
          <DriverApp />
        ) : (
          <ClientApp />
        )}
      </Route>
      <Route path="/admin/:rest*">
        {user?.role === 'admin' ? <AdminDashboard /> : <NotFound />}
      </Route>
      <Route path="/driver/:rest*">
        {user?.role === 'driver' ? <DriverApp /> : <NotFound />}
      </Route>
      <Route path="/client/:rest*">
        {user?.role === 'client' ? <ClientApp /> : <NotFound />}
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

export default App;
