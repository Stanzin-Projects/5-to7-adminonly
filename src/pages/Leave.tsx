import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  History,
  Pencil,
  Plus,
  Scale,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useApp, type LeaveInput } from "../lib/store";
import {
  balanceFor,
  balancesFor,
  dayInfo,
  hasLeaveOverlap,
  leaveDays,
  leaveLedger,
  leaveType,
} from "../lib/engine";
import {
  addMonths,
  daysInMonth,
  endOfMonth,
  fmtDate,
  fmtDays,
  fmtMonth,
  fmtRange,
  monthKey,
  startOfMonth,
  todayISO,
  WEEKDAY_INITIAL,
  weekdayOf,
  parseISO,
} from "../lib/date";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHead,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Tabs,
  TextArea,
  TextInput,
  cn,
  useConfirm,
} from "../components/ui";
import { AdjustBalanceModal } from "../components/AdjustBalance";
import type { Employee, Leave as LeaveRecord } from "../types";
import { TONE_SOFT } from "../components/ui";

export default function Leave() {
  const { state, can, decideLeave, cancelLeave } = useApp();
  const confirm = useConfirm();
  const [tab, setTab] = useState<"requests" | "calendar" | "balances">("requests");
  const [status, setStatus] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [empFilter, setEmpFilter] = useState("all");
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveRecord | null>(null);
  const [decision, setDecision] = useState<{ leave: LeaveRecord; status: "Approved" | "Rejected" } | null>(null);
  const [note, setNote] = useState("");
  const [ledgerFor, setLedgerFor] = useState<Employee | null>(null);
  const [adjustFor, setAdjustFor] = useState<Employee | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const today = todayISO();
  const mStart = startOfMonth(`${month}-01`);
  const mEnd = endOfMonth(`${month}-01`);

  const filtered = useMemo(
    () =>
      state.leaves
        .filter((l) => l.from <= mEnd && l.to >= mStart)
        .filter((l) => (status === "all" ? true : l.status === status))
        .filter((l) => (typeFilter === "all" ? true : l.typeId === typeFilter))
        .filter((l) => (empFilter === "all" ? true : l.employeeId === empFilter))
        .sort((a, b) => (a.from === b.from ? (a.status === "Pending" ? -1 : 1) : a.from < b.from ? 1 : -1)),
    [state.leaves, status, typeFilter, empFilter, mStart, mEnd]
  );

  const pending = state.leaves.filter((l) => l.status === "Pending");
  const approvedThisMonth = state.leaves.filter(
    (l) => l.status === "Approved" && l.from <= mEnd && l.to >= mStart
  );
  const daysThisMonth = approvedThisMonth.reduce((s, l) => s + leaveDays(state, l), 0);
  const onLeaveToday = state.leaves.filter(
    (l) => l.status === "Approved" && l.from <= today && l.to >= today
  );

  return (
    <div>
      <PageHeader
        title="Leave"
        subtitle="When someone asks for leave, record it here. Approve or reject it and balances update on their own."
        actions={
          can("leave.manage") ? (
            <Button
              variant="primary"
              icon={<Plus size={14} />}
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              Record leave request
            </Button>
          ) : null
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Waiting for you" value={pending.length} hint="leave requests" tone={pending.length ? "amber" : "green"} icon={<Scale size={13} />} />
        <StatCard label="On leave today" value={onLeaveToday.length} tone="violet" icon={<CalendarDays size={13} />} />
        <StatCard label="Approved" value={approvedThisMonth.length} hint={fmtMonth(`${month}-01`)} tone="blue" />
        <StatCard label="Days taken" value={fmtDays(daysThisMonth)} hint="this month" tone="gray" />
      </div>

      <Card className="overflow-hidden">
        <div className="px-3 pt-2">
          <Tabs
            tabs={[
              { value: "requests", label: "Requests", count: state.leaves.length },
              { value: "calendar", label: "Calendar" },
              { value: "balances", label: "Balances" },
            ]}
            value={tab}
            onChange={(v) => setTab(v as typeof tab)}
          />
        </div>

        {tab === "requests" ? (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-line-soft p-3">
              <div className="flex items-center gap-1">
                <IconButton label="Previous month" onClick={() => setMonth(monthKey(addMonths(`${month}-01`, -1)))}>
                  <ChevronLeft size={14} />
                </IconButton>
                <span className="min-w-[118px] text-center text-[13px] font-semibold">
                  {fmtMonth(`${month}-01`)}
                </span>
                <IconButton label="Next month" onClick={() => setMonth(monthKey(addMonths(`${month}-01`, 1)))}>
                  <ChevronRight size={14} />
                </IconButton>
              </div>
              <Button
                size="sm"
                icon={<SlidersHorizontal size={13} />}
                onClick={() => setShowFilters((v) => !v)}
                className="ml-auto"
              >
                Filters
                {[status, typeFilter, empFilter].filter((v) => v !== "all").length
                  ? ` (${[status, typeFilter, empFilter].filter((v) => v !== "all").length})`
                  : ""}
              </Button>
              <span className="text-[12px] text-muted">{filtered.length} records</span>
            </div>

            {showFilters ? (
              <div className="flex flex-wrap items-center gap-2 border-b border-line-soft bg-paper/60 p-3">
                <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto">
                  <option value="all">All statuses</option>
                  {["Pending", "Approved", "Rejected", "Cancelled"].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-auto">
                  <option value="all">All leave types</option>
                  {state.settings.leaveTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} — {t.name}
                    </option>
                  ))}
                </Select>
                <Select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="w-auto">
                  <option value="all">All employees</option>
                  {state.employees
                    .filter((e) => !e.archived)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                </Select>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setStatus("all");
                    setTypeFilter("all");
                    setEmpFilter("all");
                  }}
                >
                  Clear
                </Button>
              </div>
            ) : null}

            {filtered.length === 0 ? (
              <EmptyState
                title="No leave records in this view"
                body="Change the month or filters, or record a new request that management received."
              />
            ) : (
              <div className="scroll-x">
                <table className="tbl min-w-[760px]">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Type</th>
                      <th>Dates</th>
                      <th className="text-right">Days</th>
                      <th>Status</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((l) => {
                      const emp = state.employees.find((e) => e.id === l.employeeId);
                      const t = leaveType(state, l.typeId);
                      const days = leaveDays(state, l);
                      return (
                        <tr key={l.id}>
                          <td>
                            <div className="flex items-center gap-2">
                              <Avatar name={emp?.name ?? "?"} photo={emp?.photo} size={26} />
                              <div>
                                <p className="text-[12px] font-semibold text-ink">{emp?.name ?? "Unknown"}</p>
                                <p className="text-[10px] text-muted">{emp?.designation}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span
                              className={cn(
                                "badge border",
                                TONE_SOFT[t?.tone ?? "gray"] ?? TONE_SOFT.gray
                              )}
                            >
                              {t?.code ?? l.typeId}
                            </span>
                            {l.emergency ? <Badge tone="red" className="ml-1">Emergency</Badge> : null}
                          </td>
                          <td>
                            <p className="text-[12.5px] text-ink-soft">{fmtRange(l.from, l.to)}</p>
                            <p className="text-[11px] text-muted">
                              {l.halfDay ? `Half day · ${l.halfDaySession ?? "First half"}` : l.reason || "—"}
                            </p>
                            <p className="text-[11px] text-muted">Asked {fmtDate(l.requestedOn)}</p>
                          </td>
                          <td className="text-right text-[12.5px] font-semibold">{fmtDays(days)}</td>
                          <td>
                            <StatusBadge status={l.status} />
                            {l.decidedBy ? (
                              <p
                                className="mt-0.5 max-w-[130px] truncate text-[10.5px] text-muted"
                                title={l.decisionNote || undefined}
                              >
                                {l.decidedBy}
                              </p>
                            ) : null}
                          </td>
                          <td>
                            <div className="flex items-center justify-end gap-1">
                              {can("leave.manage") && l.status === "Pending" ? (
                                <>
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    className="px-2 py-0.5 text-[11px]"
                                    onClick={() => {
                                      setDecision({ leave: l, status: "Approved" });
                                      setNote("");
                                    }}
                                  >
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="px-2 py-0.5 text-[11px]"
                                    onClick={() => {
                                      setDecision({ leave: l, status: "Rejected" });
                                      setNote("");
                                    }}
                                  >
                                    Reject
                                  </Button>
                                </>
                              ) : null}
                              {can("leave.manage") && l.status === "Approved" ? (
                                <Button
                                  size="sm"
                                  className="px-2 py-0.5 text-[11px]"
                                  onClick={async () => {
                                    const ok = await confirm({
                                      title: "Cancel this approved leave?",
                                      body: "The days will be restored to the employee's balance and the cancellation is logged in the audit trail.",
                                      confirmLabel: "Cancel leave",
                                      tone: "danger",
                                    });
                                    if (ok) cancelLeave(l.id, "Cancelled by management");
                                  }}
                                >
                                  Cancel
                                </Button>
                              ) : null}
                              {can("leave.manage") ? (
                                <IconButton
                                  label="Edit"
                                  onClick={() => {
                                    setEditing(l);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Pencil size={13} />
                                </IconButton>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}

        {tab === "calendar" ? (
          <LeaveCalendar month={month} setMonth={setMonth} />
        ) : null}

        {tab === "balances" ? (
          <div>
            <div className="flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-1">
                <IconButton label="Previous month" onClick={() => setMonth(monthKey(addMonths(`${month}-01`, -1)))}>
                  <ChevronLeft size={14} />
                </IconButton>
                <span className="min-w-[112px] text-center text-[12.5px] font-semibold">{fmtMonth(`${month}-01`)}</span>
                <IconButton label="Next month" onClick={() => setMonth(monthKey(addMonths(`${month}-01`, 1)))}>
                  <ChevronRight size={14} />
                </IconButton>
              </div>
              <p className="text-[11.5px] text-muted">
                Balance = entitlement + manual adjustments − approved leave. Weekly offs and public holidays inside
                a leave range are not charged.
              </p>
            </div>
            <div className="scroll-x">
              <table className="tbl min-w-[900px]">
                <thead>
                  <tr>
                    <th>Employee</th>
                    {state.settings.leaveTypes
                      .filter((t) => t.deducts)
                      .map((t) => (
                        <th key={t.id} className="text-center">
                          {t.code}
                        </th>
                      ))}
                    <th className="text-center">LWP used</th>
                    <th className="text-center">Comp off</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {state.employees
                    .filter((e) => !e.archived)
                    .map((emp) => {
                      const balances = balancesFor(state, emp.id);
                      const lwp = balanceFor(state, emp.id, "LWP");
                      const co = balanceFor(state, emp.id, "COMP_OFF");
                      return (
                        <tr key={emp.id}>
                          <td>
                            <div className="flex items-center gap-2">
                              <Avatar name={emp.name} photo={emp.photo} size={26} />
                              <div>
                                <p className="text-[12px] font-semibold text-ink">{emp.name}</p>
                                <p className="text-[10px] text-muted">{emp.department}</p>
                              </div>
                            </div>
                          </td>
                          {balances
                            .filter((b) => state.settings.leaveTypes.find((t) => t.id === b.typeId)?.deducts)
                            .map((b) => (
                              <td key={b.typeId} className="text-center">
                                <p className="text-[13px] font-semibold text-ink">{fmtDays(b.balance)}</p>
                                <p className="text-[10px] text-muted">
                                  {fmtDays(b.used)} / {fmtDays(b.entitlement + b.adjusted)}
                                </p>
                              </td>
                            ))}
                          <td className="text-center text-[12px]">{fmtDays(lwp.used)}</td>
                          <td className="text-center text-[12px]">{fmtDays(co.adjusted - co.used)}</td>
                          <td>
                            <div className="flex items-center justify-end gap-1">
                              <IconButton label="History" onClick={() => setLedgerFor(emp)}>
                                <History size={13} />
                              </IconButton>
                              {can("leave.manage") ? (
                                <IconButton label="Adjust balance" onClick={() => setAdjustFor(emp)}>
                                  <SlidersHorizontal size={13} />
                                </IconButton>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Card>

      <LeaveFormModal
        open={formOpen}
        leave={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <Modal
        open={!!decision}
        onClose={() => setDecision(null)}
        title={decision?.status === "Approved" ? "Approve leave" : "Reject leave"}
        subtitle={
          decision
            ? `${state.employees.find((e) => e.id === decision.leave.employeeId)?.name} · ${fmtRange(
                decision.leave.from,
                decision.leave.to
              )}`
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
              {decision?.status === "Approved" ? "Approve" : "Reject"}
            </Button>
          </>
        }
      >
        {decision ? (
          <>
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={decision.leave.status} />
              <Badge tone="gray">{fmtDays(leaveDays(state, decision.leave))} days</Badge>
              <Badge tone="gray">Received {fmtDate(decision.leave.requestedOn)}</Badge>
              {decision.leave.halfDay ? <Badge tone="amber">Half day</Badge> : null}
            </div>
            <p className="mt-3 text-[12.5px] text-ink-soft">{decision.leave.reason || "No reason recorded."}</p>
            <Field label="Decision note" className="mt-3">
              <TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </>
        ) : null}
      </Modal>

      <LedgerModal employee={ledgerFor} onClose={() => setLedgerFor(null)} />
      <AdjustBalanceModal open={!!adjustFor} onClose={() => setAdjustFor(null)} employee={adjustFor} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function LeaveCalendar({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  const { state } = useApp();
  const first = `${month}-01`;
  const total = daysInMonth(first);
  const days = Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const today = todayISO();
  const employees = state.employees.filter((e) => !e.archived && e.status === "Active");

  return (
    <div>
      <div className="flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1">
          <IconButton label="Previous month" onClick={() => setMonth(monthKey(addMonths(first, -1)))}>
            <ChevronLeft size={14} />
          </IconButton>
          <span className="min-w-[124px] text-center text-[13px] font-semibold">{fmtMonth(first)}</span>
          <IconButton label="Next month" onClick={() => setMonth(monthKey(addMonths(first, 1)))}>
            <ChevronRight size={14} />
          </IconButton>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] text-muted">
          {state.settings.leaveTypes.map((t) => (
            <span key={t.id} className="flex items-center gap-1">
              <span className={cn("h-2 w-2 rounded-sm border", TONE_SOFT[t.tone] ?? TONE_SOFT.gray)} />
              {t.code}
            </span>
          ))}
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-ink/20" /> off
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-violet/60" /> holiday
          </span>
        </div>
      </div>

      <div className="scroll-x">
        <table className="min-w-[900px] border-collapse">
          <thead>
            <tr>
              <th className="sticky left-0 z-20 border-b border-line bg-paper px-3 py-1.5 text-left text-[10px] font-bold tracking-wide text-muted uppercase">
                Employee
              </th>
              {days.map((d) => {
                const wd = weekdayOf(d);
                return (
                  <th
                    key={d}
                    className={cn(
                      "border-b border-line px-0 py-1 text-center text-[9px] font-semibold",
                      d === today ? "bg-brand-soft text-brand-deep" : "text-muted",
                      (wd === 0 || wd === 6) && d !== today && "bg-paper-deep/40"
                    )}
                  >
                    <div>{WEEKDAY_INITIAL[wd]}</div>
                    <div className="text-[10px] text-ink-soft">{Number(d.slice(8))}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => (
              <tr key={emp.id}>
                <td className="sticky left-0 z-10 border-b border-line-soft bg-white px-3 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <Avatar name={emp.name} photo={emp.photo} size={20} />
                    <span className="max-w-[110px] truncate text-[11.5px] font-medium text-ink">{emp.name}</span>
                  </div>
                </td>
                {days.map((d) => {
                  const info = dayInfo(state, emp.id, d);
                  const leave = info.leaves[0];
                  const type = leave ? leaveType(state, leave.typeId) : undefined;
                  return (
                    <td
                      key={d}
                      title={
                        leave
                          ? `${leave.typeId} · ${fmtRange(leave.from, leave.to)} · ${leave.reason}`
                          : info.holiday
                            ? info.holiday.name
                            : info.kind
                      }
                      className={cn(
                        "border-b border-line-soft p-0 text-center",
                        d === today && "bg-brand-soft/40"
                      )}
                    >
                      <div
                        className={cn(
                          "mx-auto flex h-6 w-full items-center justify-center text-[9px] font-semibold",
                          leave && cn("border-y", TONE_SOFT[type?.tone ?? "gray"] ?? TONE_SOFT.gray),
                          !leave && info.holiday && "bg-violet-soft text-violet",
                          !leave && !info.holiday && info.kind === "Weekly Off" && "text-ink/25"
                        )}
                      >
                        {leave
                          ? leave.halfDay
                            ? "½"
                            : type?.code ?? leave.typeId
                          : info.holiday
                            ? "H"
                            : info.kind === "Weekly Off"
                              ? "·"
                              : ""}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-3 py-2 text-[10.5px] text-muted">
        Hover any cell to see the leave reason, holiday name or day status. Weekly offs are shown as a dot and are
        never deducted from a leave balance.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function LedgerModal({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const { state } = useApp();
  const [typeId, setTypeId] = useState("CL");
  const rows = employee ? leaveLedger(state, employee.id, typeId) : [];
  const balance = employee ? balanceFor(state, employee.id, typeId) : null;

  return (
    <Modal
      open={!!employee}
      onClose={onClose}
      title="Leave history"
      subtitle={employee ? `${employee.name} · ${employee.code}` : undefined}
      width={640}
    >
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <Field label="Leave type" className="min-w-[200px]">
          <Select value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {state.settings.leaveTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.name}
              </option>
            ))}
          </Select>
        </Field>
        {balance ? (
          <div className="mb-0.5 flex items-center gap-2 rounded-lg border border-line bg-paper/60 px-3 py-1.5 text-[11.5px]">
            <span className="text-muted">Balance</span>
            <span className="font-semibold">{fmtDays(balance.balance)}</span>
            <span className="text-muted">· used {fmtDays(balance.used)}</span>
            <span className="text-muted">· adjusted {balance.adjusted > 0 ? "+" : ""}{fmtDays(balance.adjusted)}</span>
          </div>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No transactions yet" body="Entitlement, manual adjustments and approved leave will appear here." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Transaction</th>
                <th className="text-right">Days</th>
                <th className="text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap text-[11px] text-muted">{fmtDate(r.at)}</td>
                  <td className="text-[11.5px]">
                    <span className="mr-1.5 rounded px-1 py-0.5 text-[9.5px] font-semibold uppercase bg-paper-deep text-muted">
                      {r.kind}
                    </span>
                    {r.label}
                  </td>
                  <td className={cn("text-right text-[11.5px] font-semibold", r.days < 0 ? "text-red" : "text-green")}>
                    {r.days > 0 ? "+" : ""}
                    {fmtDays(r.days)}
                  </td>
                  <td className="text-right text-[11.5px]">{fmtDays(r.balance ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function LeaveFormModal({
  open,
  leave,
  onClose,
}: {
  open: boolean;
  leave: LeaveRecord | null;
  onClose: () => void;
}) {
  const { state, createLeave, updateLeave } = useApp();
  const employees = state.employees.filter((e) => !e.archived);
  const today = todayISO();

  const [draft, setDraft] = useState<LeaveInput>({
    employeeId: employees[0]?.id ?? "",
    typeId: "CL",
    from: today,
    to: today,
    halfDay: false,
    halfDaySession: "First half",
    reason: "",
    requestedOn: today,
    emergency: false,
    status: "Pending",
  });
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setDraft({
      employeeId: leave?.employeeId ?? employees[0]?.id ?? "",
      typeId: leave?.typeId ?? "CL",
      from: leave?.from ?? today,
      to: leave?.to ?? today,
      halfDay: leave?.halfDay ?? false,
      halfDaySession: leave?.halfDaySession ?? "First half",
      reason: leave?.reason ?? "",
      requestedOn: leave?.requestedOn ?? today,
      emergency: leave?.emergency ?? false,
      status: leave?.status === "Rejected" || leave?.status === "Cancelled" ? leave.status : leave?.status ?? "Pending",
    });
    setError(null);
  };

  // reset when opening with a different record
  useEffect(() => {
    if (open) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, leave?.id]);

  const preview: LeaveRecord = {
    ...draft,
    id: "preview",
    createdAt: "",
    updatedAt: "",
    history: [],
  };
  const days = leaveDays(state, preview);
  const type = leaveType(state, draft.typeId);
  const balance = balanceFor(state, draft.employeeId, draft.typeId);
  const overlap = hasLeaveOverlap(state, draft.employeeId, draft.from, draft.to, leave?.id);
  const thisMonthLeaves = state.leaves.filter(
    (l) =>
      l.employeeId === draft.employeeId &&
      l.status !== "Rejected" &&
      l.status !== "Cancelled" &&
      monthKey(l.from) === monthKey(draft.from)
  ).length;
  const calendarDays =
    draft.from && draft.to && draft.to >= draft.from
      ? Math.round((parseISO(draft.to).getTime() - parseISO(draft.from).getTime()) / 86400000) + 1
      : 0;

  const warnings: { tone: "red" | "amber" | "blue"; text: string }[] = [];
  if (overlap) warnings.push({ tone: "red", text: `Overlaps an existing ${overlap.status.toLowerCase()} ${overlap.typeId} leave (${fmtRange(overlap.from, overlap.to)}).` });
  if (type?.deducts && balance.balance < days)
    warnings.push({ tone: "amber", text: `Only ${fmtDays(balance.balance)} ${type.code} left — this will take the balance to ${fmtDays(balance.balance - days)}.` });
  if (calendarDays > state.settings.approval.maxConsecutiveDays)
    warnings.push({ tone: "amber", text: `Longer than the ${state.settings.approval.maxConsecutiveDays}-day consecutive limit set in settings.` });
  if (thisMonthLeaves >= state.settings.approval.maxLeavesPerMonth && !leave)
    warnings.push({ tone: "blue", text: `This employee already has ${thisMonthLeaves} leave records this month.` });
  if (calendarDays > days && days > 0)
    warnings.push({ tone: "blue", text: `${calendarDays - days} day(s) fall on a weekly off or public holiday and will not be charged.` });

  function submit() {
    if (!draft.employeeId) return setError("Select an employee.");
    if (!draft.from || !draft.to) return setError("Choose the leave dates.");
    if (draft.to < draft.from) return setError("The end date cannot be before the start date.");
    if (draft.reason.trim().length < 3) return setError("Record the reason management was given.");
    const payload: LeaveInput = {
      ...draft,
      to: draft.halfDay ? draft.from : draft.to,
      reason: draft.reason.trim(),
    };
    if (leave) updateLeave(leave.id, payload);
    else createLeave(payload);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={leave ? "Edit leave" : "Record leave"}
      subtitle="Who asked, which days, and why. Balances update when you approve."
      width={640}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>
            {leave ? "Save changes" : draft.status === "Approved" ? "Record & approve" : "Record request"}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Employee" required className="sm:col-span-2">
          <Select value={draft.employeeId} onChange={(e) => setDraft({ ...draft, employeeId: e.target.value })}>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {e.code} · {e.department}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Leave type" required>
          <Select value={draft.typeId} onChange={(e) => setDraft({ ...draft, typeId: e.target.value })}>
            {state.settings.leaveTypes
              .filter((t) => t.active)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Asked on" hint="The day they asked you.">
          <TextInput
            type="date"
            value={draft.requestedOn}
            onChange={(e) => setDraft({ ...draft, requestedOn: e.target.value })}
          />
        </Field>

        <Field label="From" required>
          <TextInput
            type="date"
            value={draft.from}
            onChange={(e) =>
              setDraft({
                ...draft,
                from: e.target.value,
                to: draft.halfDay || draft.to < e.target.value ? e.target.value : draft.to,
              })
            }
          />
        </Field>
        <Field label="To" required>
          <TextInput
            type="date"
            value={draft.to}
            disabled={draft.halfDay}
            min={draft.from}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
          />
        </Field>

        <div className="sm:col-span-2 flex flex-wrap items-center gap-4 rounded-lg border border-line bg-paper/50 px-3 py-2">
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
            <input
              type="checkbox"
              checked={draft.halfDay}
              onChange={(e) =>
                setDraft({ ...draft, halfDay: e.target.checked, to: e.target.checked ? draft.from : draft.to })
              }
              className="accent-brand"
            />
            Half day
          </label>
          {draft.halfDay ? (
            <Select
              value={draft.halfDaySession ?? "First half"}
              onChange={(e) => setDraft({ ...draft, halfDaySession: e.target.value as LeaveInput["halfDaySession"] })}
              className="w-auto"
            >
              <option value="First half">First half</option>
              <option value="Second half">Second half</option>
            </Select>
          ) : null}
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
            <input
              type="checkbox"
              checked={draft.emergency}
              onChange={(e) => setDraft({ ...draft, emergency: e.target.checked })}
              className="accent-brand"
            />
            Emergency leave
          </label>
          <div className="ml-auto flex items-center gap-2 text-[11.5px]">
            <span className="text-muted">Charged</span>
            <span className="font-semibold text-ink">{fmtDays(days)} day{days === 1 ? "" : "s"}</span>
          </div>
        </div>

        <Field label="Reason recorded" required className="sm:col-span-2">
          <TextArea
            rows={2}
            value={draft.reason}
            onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
            placeholder="e.g. Family function at home town"
          />
        </Field>

        <Field label="Decision" hint="Choose Approved to deduct the balance immediately.">
          <Select
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value as LeaveInput["status"] })}
          >
            <option value="Pending">Pending — decide later</option>
            <option value="Approved">Approved — deduct now</option>
            <option value="Rejected">Rejected</option>
            {leave && (leave.status === "Cancelled" || leave.status === "Rejected") ? (
              <option value={leave.status}>{leave.status}</option>
            ) : null}
          </Select>
        </Field>
        <div className="flex items-end">
          <div className="w-full rounded-lg border border-line bg-paper/50 px-3 py-2">
            <p className="text-[10px] font-semibold tracking-wide text-muted uppercase">Balance after</p>
            <p className="text-[15px] font-semibold text-ink">
              {fmtDays(balance.balance - (draft.status === "Approved" ? days : 0))}{" "}
              <span className="text-[11px] font-normal text-muted">{type?.code}</span>
            </p>
          </div>
        </div>
      </div>

      {warnings.length ? (
        <div className="mt-3 space-y-1.5">
          {warnings.map((w, i) => (
            <p
              key={i}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-[11.5px]",
                w.tone === "red"
                  ? "border-red/20 bg-red-soft text-red"
                  : w.tone === "amber"
                    ? "border-amber/25 bg-amber-soft text-amber"
                    : "border-blue/20 bg-blue-soft text-blue"
              )}
            >
              {w.text}
            </p>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-lg border border-red/20 bg-red-soft px-3 py-2 text-[12px] text-red">{error}</p>
      ) : null}
    </Modal>
  );
}
