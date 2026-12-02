import { useEffect, useState, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { AppProvider, useApp } from "./lib/store";
import { ConfirmProvider, Toaster, Button, Card } from "./components/ui";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import CalendarPage from "./pages/Calendar";
import Employees from "./pages/Employees";
import Leave from "./pages/Leave";
import Roster from "./pages/Roster";
import Attendance from "./pages/Attendance";
import WeeklyOffs from "./pages/WeeklyOffs";
import Records from "./pages/Records";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Audit from "./pages/Audit";
import { ROUTE_PERMISSION, isRouteId, type RouteId } from "./routes";

function currentRoute(): RouteId {
  const hash = window.location.hash.replace(/^#\/?/, "");
  return isRouteId(hash) ? hash : "dashboard";
}

function Shell() {
  const { session, user, logout, can } = useApp();
  const [route, setRoute] = useState<RouteId>(currentRoute);

  useEffect(() => {
    const onHash = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (session && session.exp < Date.now()) logout();
    }, 30000);
    return () => window.clearInterval(id);
  }, [session, logout]);

  const navigate = (next: RouteId) => {
    window.location.hash = `/${next}`;
    setRoute(next);
  };

  if (!user) return <Login />;

  const permission = ROUTE_PERMISSION[route];
  const blocked = permission && !can(permission);

  const pages: Record<RouteId, ReactNode> = {
    dashboard: <Dashboard navigate={navigate} />,
    calendar: <CalendarPage />,
    employees: <Employees />,
    leave: <Leave />,
    roster: <Roster />,
    attendance: <Attendance />,
    weeklyoffs: <WeeklyOffs />,
    records: <Records />,
    reports: <Reports />,
    settings: <Settings />,
    audit: <Audit />,
  };

  return (
    <Layout route={route} navigate={navigate}>
      {blocked ? (
        <Card className="mx-auto mt-10 max-w-md p-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-amber-soft text-amber">
            <ShieldAlert size={20} />
          </div>
          <h2 className="font-serif text-[20px]">Restricted section</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Your account does not have permission to open this part of the console. Ask the administrator to
            update your access in Settings → Access &amp; security.
          </p>
          <Button className="mt-4" variant="primary" onClick={() => navigate("dashboard")}>
            Back to dashboard
          </Button>
        </Card>
      ) : (
        pages[route]
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ConfirmProvider>
        <Shell />
        <Toaster />
      </ConfirmProvider>
    </AppProvider>
  );
}
