import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  Coffee,
  Moon,
  Plane,
  Plus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { useApp } from "../lib/store";
import { dashboard, leaveDays, leaveTypeLabel } from "../lib/engine";
import { fmtDate, fmtDayDate, fmtRange, fmtTime, relativeDay, todayISO } from "../lib/date";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHead,
  EmptyState,
  Modal,
  StatCard,
  StatusBadge,
  TextArea,
  cn,
} from "../components/ui";
import type { Leave } from "../types";
import type { RouteId } from "../routes";

function WelcomeName({ name }: { name: string }) {
  return (
    <span className="welcome-underline">
      <span className="welcome-name" aria-label={name}>
        {Array.from(name).map((ch, i) => (
          <span
            key={`${ch}-${i}`}
            className="welcome-char"
            aria-hidden="true"
            style={{ animationDelay: `${140 + i * 42}ms` }}
          >
            {ch === " " ? "\u00A0" : ch}
          </span>
        ))}
      </span>
    </span>
  );
}

export default function Dashboard({ navigate }: { navigate: (r: RouteId) => void }) {
  const { state, can, decideLeave, user } = useApp();
  const today = todayISO();
  const data = useMemo(() => dashboard(state, today), [state, today]);
  const [decision, setDecision] = useState<{ leave: Leave; status: "Approved" | "Rejected" } | null>(null);
  const [note, setNote] = useState("");

  const alerts = [...data.conflicts, ...data.weekConflicts.filter((c) => c.date !== today)]
    .filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
    .slice(0, 6);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow mb-1">{fmtDayDate(today)}</p>
          <h1 className="page-title">
            <span className="font-normal text-muted">Welcome back, </span>
            <WelcomeName name={user?.name ?? "Admin"} />
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] text-muted">
            Here is the floor today — who is working, who is off and what needs you.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {can("roster.manage") ? (
            <Button icon={<CalendarRange size={14} />} onClick={() => navigate("roster")}>
              Plan shifts
            </Button>
          ) : null}
          {can("leave.manage") ? (
            <Button variant="primary" icon={<Plus size={14} />} onClick={() => navigate("leave")}>
              Record leave
            </Button>
          ) : null}
        </div>
      </div>

      <div className="mb-3 flex flex-col gap-1 rounded-xl border border-line bg-white px-4 py-3 text-[13px] text-ink-soft sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2">
        <span className="font-semibold text-ink">
          {data.working.length} of {data.totalActive} on the floor today.
        </span>
        <span className="hidden text-muted sm:inline">·</span>
        <span>
          {data.pending.length
            ? `${data.pending.length} leave request${data.pending.length === 1 ? "" : "s"} waiting for you.`
            : "No leave requests waiting."}
        </span>
        <span className="hidden text-muted sm:inline">·</span>
        <span className={alerts.length ? "font-medium text-red" : ""}>
          {alerts.length ? `${alerts.length} thing${alerts.length === 1 ? "" : "s"} to check.` : "Nothing to fix."}
        </span>
      </div>

      {data.holiday ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-violet/20 bg-violet-soft px-4 py-2.5 text-[13px] text-violet">
          <Coffee size={15} />
          <span className="font-semibold">{data.holiday.name}</span>
          <span className="opacity-80">is a paid holiday. Staff who work today can take a comp-off later.</span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="On the floor"
          value={data.working.length}
          hint="have a shift today"
          icon={<Users size={13} />}
          tone="green"
          emphasis
          onClick={() => navigate("roster")}
        />
        <StatCard
          label="On leave"
          value={data.onLeave.length}
          hint="approved leave"
          icon={<Plane size={13} />}
          tone="violet"
          onClick={() => navigate("leave")}
        />
        <StatCard
          label="Weekly off"
          value={data.weeklyOff.length}
          hint="rest day"
          icon={<Moon size={13} />}
          tone="blue"
          onClick={() => navigate("weeklyoffs")}
        />
        <StatCard
          label="Absent"
          value={data.absent.length}
          hint={data.absent.length ? "did not come in" : "everyone is in"}
          icon={<UserX size={13} />}
          tone={data.absent.length ? "red" : "gray"}
          onClick={() => navigate("attendance")}
        />
        <StatCard
          label="Clocked in"
          value={data.onDuty.length}
          hint="still on duty"
          icon={<Clock size={13} />}
          tone="amber"
          onClick={() => navigate("attendance")}
        />
        <StatCard
          label="Total staff"
          value={data.totalActive}
          hint="active people"
          icon={<Users size={13} />}
          tone="gray"
          onClick={() => navigate("employees")}
        />
      </div>

      {data.unrostered.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber/25 bg-amber-soft px-3.5 py-2.5 text-[12.5px] text-amber">
          <AlertTriangle size={14} />
          <span>
            <strong>{data.unrostered.length}</strong> staff have no shift or day off today.
          </span>
          {can("roster.manage") ? (
            <button type="button" className="cursor-pointer font-semibold underline" onClick={() => navigate("roster")}>
              Fix the roster
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        <Card>
          <CardHead
            title="Waiting for your decision"
            subtitle={`${data.pending.length} leave request${data.pending.length === 1 ? "" : "s"}`}
            icon={<Plane size={15} />}
            action={
              <button type="button" className="link text-[12px]" onClick={() => navigate("leave")}>
                See all
              </button>
            }
          />
          <div className="divide-y divide-line-soft">
            {data.pending.length === 0 ? (
              <EmptyState
                icon={<Check size={22} />}
                title="Nothing to decide"
                body="New leave requests will appear here as soon as you record them."
              />
            ) : (
              data.pending.slice(0, 4).map((l) => {
                const emp = state.employees.find((e) => e.id === l.employeeId);
                const days = leaveDays(state, l);
                return (
                  <div key={l.id} className="px-4 py-3">
                    <div className="flex items-start gap-2.5">
                      <Avatar name={emp?.name ?? "?"} photo={emp?.photo} size={30} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">{emp?.name}</p>
                        <p className="text-[12px] text-muted">
                          {leaveTypeLabel(state, l.typeId)} · {fmtRange(l.from, l.to)} ·{" "}
                          {days === 0.5 ? "Half day" : `${days} day${days === 1 ? "" : "s"}`}
                        </p>
                        {l.reason ? <p className="mt-0.5 truncate text-[11.5px] text-ink-soft italic">“{l.reason}”</p> : null}
                      </div>
                    </div>
                    {can("leave.manage") ? (
                      <div className="mt-2 flex gap-1.5 pl-[42px]">
                        <Button
                          size="sm"
                          variant="primary"
                          icon={<Check size={12} />}
                          onClick={() => {
                            setDecision({ leave: l, status: "Approved" });
                            setNote("");
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          icon={<X size={12} />}
                          onClick={() => {
                            setDecision({ leave: l, status: "Rejected" });
                            setNote("");
                          }}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card>
          <CardHead
            title="Things to check"
            subtitle="Shift gaps, clashes and long hours"
            icon={<AlertTriangle size={15} />}
            action={<Badge tone={alerts.length ? "red" : "green"}>{alerts.length}</Badge>}
          />
          <div className="divide-y divide-line-soft">
            {alerts.length === 0 ? (
              <EmptyState
                icon={<Check size={22} />}
                title="All clear"
                body="No leave clashes, overlapping shifts or short-staffed days in the next two weeks."
              />
            ) : (
              alerts.map((c) => (
                <div key={c.id} className="flex items-start gap-2 px-4 py-2.5">
                  <span
                    className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      c.severity === "high" ? "bg-red" : c.severity === "medium" ? "bg-amber" : "bg-blue"
                    )}
                  />
                  <p className="text-[12.5px] leading-snug text-ink-soft">{c.message}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-3">
        <CardHead
          title="Who is working today"
          subtitle={`${data.working.length} staff · ${fmtDate(today)}`}
          icon={<CalendarDays size={15} />}
          action={
            <Badge tone={data.working.length >= state.settings.staffing.minPerDay ? "green" : "amber"}>
              need {state.settings.staffing.minPerDay} a day
            </Badge>
          }
        />
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          {data.shiftGroups.map(({ shift, employees }) => {
            const short = employees.length < state.settings.staffing.minPerShift;
            return (
              <div key={shift.id} className="rounded-xl border border-line bg-paper/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-ink">{shift.name}</p>
                    <p className="text-[12px] text-muted">
                      {fmtTime(shift.start)} – {fmtTime(shift.end)}
                    </p>
                  </div>
                  <Badge tone={short ? "red" : "green"}>{employees.length}</Badge>
                </div>
                <div className="mt-2.5 space-y-1.5">
                  {employees.length === 0 ? (
                    <p className="text-[12px] text-muted italic">Nobody yet</p>
                  ) : (
                    employees.map((e) => (
                      <div key={e.id} className="flex items-center gap-1.5">
                        <Avatar name={e.name} photo={e.photo} size={22} />
                        <span className="truncate text-[12px] text-ink-soft">{e.name}</span>
                      </div>
                    ))
                  )}
                </div>
                {short ? (
                  <p className="mt-2 text-[11.5px] font-medium text-red">
                    Short by {state.settings.staffing.minPerShift - employees.length}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft px-4 py-2.5 text-[12px] text-muted">
          <span className="flex items-center gap-1.5">
            <Moon size={12} /> {data.weeklyOff.length} weekly off
          </span>
          <span className="flex items-center gap-1.5">
            <Plane size={12} /> {data.onLeave.length} on leave
          </span>
          <span className="flex items-center gap-1.5">
            <Users size={12} /> {data.unrostered.length} not planned
          </span>
          <span className="ml-auto">
            Attendance marked: {data.attendanceMarked}/{data.working.length}
          </span>
        </div>
      </Card>

      <Card className="mt-3">
        <CardHead title="Leave coming up" subtitle="Approved, next three weeks" icon={<Plane size={15} />} />
        <div className="divide-y divide-line-soft">
          {data.upcoming.length === 0 ? (
            <EmptyState title="No leave coming up" body="Approved leave for the next three weeks will show here." />
          ) : (
            data.upcoming.slice(0, 5).map((l) => {
              const emp = state.employees.find((e) => e.id === l.employeeId);
              return (
                <div key={l.id} className="flex items-center gap-2.5 px-4 py-2.5">
                  <Avatar name={emp?.name ?? "?"} photo={emp?.photo} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{emp?.name}</p>
                    <p className="text-[12px] text-muted">
                      {fmtRange(l.from, l.to)} · {leaveTypeLabel(state, l.typeId)}
                    </p>
                  </div>
                  <Badge tone={relativeDay(l.from) === "Today" ? "green" : "gray"}>{relativeDay(l.from)}</Badge>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <Modal
        open={!!decision}
        onClose={() => setDecision(null)}
        title={decision?.status === "Approved" ? "Approve leave" : "Reject leave"}
        subtitle={
          decision
            ? `${state.employees.find((e) => e.id === decision.leave.employeeId)?.name} · ${leaveTypeLabel(
                state,
                decision.leave.typeId
              )} · ${fmtRange(decision.leave.from, decision.leave.to)}`
            : undefined
        }
        width={480}
        footer={
          <>
            <Button onClick={() => setDecision(null)}>Cancel</Button>
            <Button
              variant={decision?.status === "Approved" ? "primary" : "danger"}
              onClick={() => {
                if (!decision) return;
                decideLeave(decision.leave.id, decision.status, note.trim() || undefined);
                setDecision(null);
              }}
            >
              {decision?.status === "Approved" ? "Approve leave" : "Reject leave"}
            </Button>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <StatusBadge status={decision?.leave.status ?? "Pending"} />
          <Badge tone="gray">Received {decision ? fmtDate(decision.leave.requestedOn) : ""}</Badge>
          <Badge tone="gray">
            {decision ? leaveDays(state, decision.leave) : 0} day
            {decision && leaveDays(state, decision.leave) === 1 ? "" : "s"} charged
          </Badge>
        </div>
        <p className="text-[13px] text-ink-soft">{decision?.leave.reason || "No reason recorded."}</p>
        <label className="mt-3 block">
          <span className="label">Note (optional)</span>
          <TextArea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              decision?.status === "Approved"
                ? "e.g. Approved — please hand over closing duties."
                : "e.g. Rejected — the closing shift is short that day."
            }
          />
        </label>
        <p className="mt-2 text-[12px] text-muted">
          {decision?.status === "Approved"
            ? "Approving takes the days off the employee's balance automatically."
            : "Rejecting does not change the leave balance."}
        </p>
      </Modal>
    </div>
  );
}
