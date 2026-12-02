import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  BarChart3,
  BookUser,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  ChevronDown,
  Clock,
  Database,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ScrollText,
  Settings2,
  Users,
  X,
} from "lucide-react";
import { useApp } from "../lib/store";
import { fmtDate, todayISO, WEEKDAY_LONG, parseISO } from "../lib/date";
import { Avatar, Button, cn } from "./ui";
import { HelpModal } from "./Help";
import { NotificationBell } from "./Notifications";
import { Snowfall } from "./Christmas";
import type { RouteId } from "../routes";

type NavItem = { id: RouteId; label: string; icon: ComponentType<{ size?: number | string }> };

const MAIN_NAV: NavItem[] = [
  { id: "dashboard", label: "Today", icon: LayoutDashboard },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "employees", label: "Staff", icon: Users },
  { id: "leave", label: "Leave", icon: CalendarDays },
  { id: "roster", label: "Shifts", icon: CalendarRange },
  { id: "attendance", label: "Attendance", icon: Clock },
  { id: "weeklyoffs", label: "Weekly offs", icon: CalendarOff },
];

const MORE_NAV: NavItem[] = [
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "records", label: "Staff notes", icon: BookUser },
  { id: "settings", label: "Settings", icon: Settings2 },
  { id: "audit", label: "Change history", icon: ScrollText },
];

export default function Layout({
  route,
  navigate,
  children,
}: {
  route: RouteId;
  navigate: (r: RouteId) => void;
  children: ReactNode;
}) {
  const { user, state, can, logout, backups } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const pending = state.leaves.filter((l) => l.status === "Pending").length;

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [route]);

  const allowed = (id: RouteId) => {
    const perm = { employees: "employees.view", leave: "leave.view", roster: "roster.manage", attendance: "attendance.manage", weeklyoffs: "roster.manage", records: "records.view", reports: "reports.view", settings: "settings.manage", audit: "audit.view", dashboard: null, calendar: null }[id];
    return !perm || can(perm as never);
  };

  const today = todayISO();
  const dateLabel = `${WEEKDAY_LONG[parseISO(today).getDay()]}, ${fmtDate(today)}`;

  const navButton = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => navigate(item.id)}
        className={cn(
          "nav-item mx-2 w-[calc(100%-1rem)] cursor-pointer text-left",
          route === item.id && "nav-item-active"
        )}
      >
        <Icon size={17} />
        <span className="flex-1">{item.label}</span>
        {item.id === "leave" && pending > 0 ? (
          <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-white">{pending}</span>
        ) : null}
      </button>
    );
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
        <div className="rounded-lg bg-white p-1">
          <img src="/brand/logo.webp" alt="5to7" className="h-8 w-8 rounded object-cover" />
        </div>
        <div className="min-w-0">
          <p className="font-serif text-[17px] leading-none text-paper">5to7</p>
          <p className="mt-0.5 truncate text-[11px] text-paper/45">Team dashboard</p>
        </div>
        <button
          type="button"
          className="ml-auto cursor-pointer text-paper/40 hover:text-paper lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        >
          <X size={16} />
        </button>
      </div>

      <nav className="mt-1 flex-1 overflow-y-auto pb-3">
        {MAIN_NAV.filter((i) => allowed(i.id)).map(navButton)}

        {MORE_NAV.some((i) => allowed(i.id)) ? (
          <>
            <p className="nav-group">More</p>
            {MORE_NAV.filter((i) => allowed(i.id)).map(navButton)}
          </>
        ) : null}
      </nav>

      <div className="border-t border-white/10 px-3 py-3">
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="mb-2.5 flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg bg-white/8 px-2.5 py-2.5 text-[12.5px] font-medium text-paper/85 hover:bg-white/12 hover:text-paper"
        >
          <HelpCircle size={15} />
          How this works
        </button>
        <div className="flex items-center gap-2">
          <Avatar name={user?.name ?? ""} size={30} className="bg-white/15 text-paper" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-paper">{user?.name}</p>
            <p className="text-[10.5px] text-paper/45">{user?.role} access</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="cursor-pointer rounded-md p-1.5 text-paper/40 hover:bg-white/10 hover:text-paper"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
        <div className="mt-2.5 flex items-center gap-1.5 text-[10px] leading-tight text-paper/30">
          <Database size={11} />
          {backups[0]
            ? `Backup ${new Date(backups[0].at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
            : "No backup yet"}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper">
      <Snowfall />
      <aside className="side-ink fixed inset-y-0 left-0 z-40 hidden w-[236px] lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <div className="side-ink absolute inset-y-0 left-0 w-[268px] shadow-2xl" style={{ animation: "slideUp 0.16s ease-out" }}>
            {sidebar}
          </div>
        </div>
      ) : null}

      <div className="lg:pl-[236px]">
        <header className="no-print sticky top-0 z-30 border-b border-line bg-paper/85 shadow-[0_1px_0_rgba(194,86,43,0.18)] backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-2 px-3 sm:px-5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="btn btn-icon lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={16} />
            </button>

            <div className="hidden items-center gap-2 text-[12.5px] text-muted sm:flex">
              <CalendarDays size={14} className="text-muted" />
              <span className="font-medium text-ink-soft">{dateLabel}</span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              {can("leave.manage") ? (
                <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => navigate("leave")}>
                  <span className="hidden sm:inline">Record leave</span>
                  <span className="sm:hidden">Leave</span>
                </Button>
              ) : null}

              <NotificationBell navigate={navigate} />

              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="btn btn-icon"
                aria-label="How this works"
                title="How this works"
              >
                <HelpCircle size={15} />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white py-1 pr-2 pl-1.5 hover:bg-paper sm:min-h-0"
                >
                  <Avatar name={user?.name ?? ""} size={24} />
                  <span className="hidden text-[12.5px] font-semibold text-ink sm:inline">{user?.name}</span>
                  <ChevronDown size={12} className="text-muted" />
                </button>
                {menuOpen ? (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 z-20 mt-1.5 w-60 rounded-xl border border-line bg-white p-1 shadow-xl">
                      <div className="border-b border-line-soft px-3 py-2">
                        <p className="text-[13px] font-semibold text-ink">{user?.name}</p>
                        <p className="text-[11.5px] text-muted">
                          {user?.role} · signed in{" "}
                          {user?.lastLogin ? new Date(user.lastLogin).toLocaleDateString("en-IN") : "today"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setHelpOpen(true);
                        }}
                        className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-ink-soft hover:bg-paper"
                      >
                        <HelpCircle size={14} /> How this works
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate("settings");
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-ink-soft hover:bg-paper"
                      >
                        <Settings2 size={14} /> Settings
                      </button>
                      <button
                        type="button"
                        onClick={logout}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-red hover:bg-red-soft"
                      >
                        <LogOut size={14} /> Sign out
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-5 sm:py-6">{children}</main>
      </div>

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} navigate={navigate} />
    </div>
  );
}
