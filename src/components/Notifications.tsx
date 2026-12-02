import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  Moon,
  Plane,
  Users,
} from "lucide-react";
import { useApp } from "../lib/store";
import { activeEmployees, attendanceFor, dayInfo, holidayFor } from "../lib/engine";
import { addDays, fmtDate, todayISO } from "../lib/date";
import { cn } from "./ui";
import type { RouteId } from "../routes";

interface Notice {
  id: string;
  icon: ReactNode;
  tone: "amber" | "red" | "blue" | "violet" | "green";
  title: string;
  detail: string;
  route: RouteId;
}

const TONE: Record<Notice["tone"], string> = {
  amber: "bg-amber-soft text-amber",
  red: "bg-red-soft text-red",
  blue: "bg-blue-soft text-blue",
  violet: "bg-violet-soft text-violet",
  green: "bg-green-soft text-green",
};

export function NotificationBell({ navigate }: { navigate: (r: RouteId) => void }) {
  const { state } = useApp();
  const [open, setOpen] = useState(false);
  const today = todayISO();

  const items = useMemo<Notice[]>(() => {
    const out: Notice[] = [];
    const emps = activeEmployees(state);

    const pending = state.leaves.filter((l) => l.status === "Pending");
    if (pending.length) {
      out.push({
        id: "pending",
        icon: <Plane size={15} />,
        tone: "amber",
        title: `${pending.length} leave request${pending.length === 1 ? "" : "s"} waiting`,
        detail: "Approve or reject them on the Leave page.",
        route: "leave",
      });
    }

    const onLeaveToday = emps.filter((e) => dayInfo(state, e.id, today).leaves.length > 0);
    if (onLeaveToday.length) {
      out.push({
        id: "leave-today",
        icon: <Plane size={15} />,
        tone: "violet",
        title: `${onLeaveToday.length} on leave today`,
        detail: onLeaveToday.slice(0, 3).map((e) => e.name).join(", ") + (onLeaveToday.length > 3 ? "…" : ""),
        route: "leave",
      });
    }

    const notMarked = emps.filter((e) => {
      const info = dayInfo(state, e.id, today);
      return info.shiftIds.length > 0 && !info.leaves.length && !attendanceFor(state, e.id, today);
    });
    if (notMarked.length) {
      out.push({
        id: "not-marked",
        icon: <Clock size={15} />,
        tone: "blue",
        title: `${notMarked.length} not marked yet today`,
        detail: "Record who came in, who was late and who did not come.",
        route: "attendance",
      });
    }

    const unplanned = emps.filter((e) => {
      const info = dayInfo(state, e.id, today);
      return !info.shiftIds.length && !info.leaves.length && info.kind === "Unassigned";
    });
    if (unplanned.length) {
      out.push({
        id: "unplanned",
        icon: <Users size={15} />,
        tone: "amber",
        title: `${unplanned.length} with no shift today`,
        detail: unplanned.slice(0, 3).map((e) => e.name).join(", ") + (unplanned.length > 3 ? "…" : ""),
        route: "roster",
      });
    }

    const holidayToday = holidayFor(state, today);
    if (holidayToday) {
      out.push({
        id: "holiday-today",
        icon: <CalendarDays size={15} />,
        tone: "green",
        title: `${holidayToday.name} today`,
        detail: "Paid public holiday — staff who work today earn a comp-off.",
        route: "calendar",
      });
    }

    const soon = state.settings.holidays
      .filter((h) => h.date > today && h.date <= addDays(today, 10))
      .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    if (soon) {
      out.push({
        id: "holiday-soon",
        icon: <CalendarDays size={15} />,
        tone: "green",
        title: `${soon.name} on ${fmtDate(soon.date)}`,
        detail: "A paid public holiday is coming up.",
        route: "calendar",
      });
    }

    const weeklyOff = emps.filter((e) => dayInfo(state, e.id, today).kind === "Weekly Off");
    if (weeklyOff.length) {
      out.push({
        id: "weekly-off",
        icon: <Moon size={15} />,
        tone: "blue",
        title: `${weeklyOff.length} on their weekly off`,
        detail: "Rest days scheduled for today.",
        route: "weeklyoffs",
      });
    }

    return out;
  }, [state, today]);

  const urgent = items.filter((i) => i.tone === "amber" || i.tone === "red").length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn btn-icon relative"
        aria-label="Notifications"
        title="Notifications"
      >
        <Bell size={16} />
        {items.length ? (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[9.5px] font-bold text-white">
            {items.length}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-2 top-14 z-40 w-auto overflow-hidden rounded-xl border border-line bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-1.5 sm:w-[21rem]">
            <div className="flex items-center justify-between border-b border-line-soft px-3.5 py-2.5">
              <p className="text-[13px] font-semibold text-ink">Notifications</p>
              {urgent ? <span className="text-[11px] font-medium text-amber">{urgent} need action</span> : null}
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
                  <CheckCircle2 size={22} className="text-green" />
                  <p className="text-[12.5px] font-semibold text-ink">You are all caught up</p>
                  <p className="text-[11.5px] text-muted">New leave requests and daily reminders will appear here.</p>
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(item.route);
                    }}
                    className="flex w-full cursor-pointer items-start gap-2.5 border-b border-line-soft px-3.5 py-2.5 text-left last:border-b-0 hover:bg-paper"
                  >
                    <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", TONE[item.tone])}>
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-semibold text-ink">{item.title}</span>
                      <span className="block text-[11.5px] leading-snug text-muted">{item.detail}</span>
                    </span>
                  </button>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("calendar");
              }}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 border-t border-line-soft bg-paper/60 py-2.5 text-[12px] font-semibold text-brand hover:bg-paper"
            >
              <CalendarDays size={13} /> Open the calendar
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function AlertIcon() {
  return <AlertTriangle size={15} />;
}
