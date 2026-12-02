import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Coffee, Moon, Plane, Users } from "lucide-react";
import { useApp } from "../lib/store";
import { activeEmployees, dayInfo, holidayFor, leaveTypeLabel } from "../lib/engine";
import {
  addDays,
  addMonths,
  fmtDate,
  fmtMonth,
  monthKey,
  startOfMonth,
  startOfWeek,
  todayISO,
  weekdayOf,
  WEEKDAY_SHORT,
} from "../lib/date";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHead,
  EmptyState,
  IconButton,
  Modal,
  PageHeader,
  cn,
} from "../components/ui";

interface DayRow {
  date: string;
  leaves: { id: string; name: string; photo?: string | null; typeId: string; halfDay: boolean }[];
  offs: { id: string; name: string; photo?: string | null }[];
  working: number;
}

export default function CalendarPage() {
  const { state } = useApp();
  const today = todayISO();
  const [month, setMonth] = useState(monthKey(today));
  const [selected, setSelected] = useState<string | null>(null);

  const { days, data } = useMemo(() => {
    const first = startOfMonth(`${month}-01`);
    const gridStart = startOfWeek(first);
    const list = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
    const emps = activeEmployees(state);
    const map: Record<string, DayRow> = {};
    for (const date of list) {
      const leaves: DayRow["leaves"] = [];
      const offs: DayRow["offs"] = [];
      let working = 0;
      for (const emp of emps) {
        const info = dayInfo(state, emp.id, date);
        if (info.leaves.length) {
          leaves.push({
            id: emp.id,
            name: emp.name,
            photo: emp.photo,
            typeId: info.leaves[0].typeId,
            halfDay: info.leaves[0].halfDay,
          });
        } else if (info.kind === "Weekly Off") {
          offs.push({ id: emp.id, name: emp.name, photo: emp.photo });
        } else if (info.shiftIds.length) {
          working++;
        }
      }
      map[date] = { date, leaves, offs, working };
    }
    return { days: list, data: map };
  }, [state, month]);

  const holidays = [...state.settings.holidays].sort((a, b) => (a.date < b.date ? -1 : 1));
  const upcoming = holidays.filter((h) => h.date >= today).slice(0, 8);
  const shownHolidays = upcoming.length ? upcoming : holidays.slice(-6);
  const day = selected ? data[selected] : null;
  const dayHoliday = selected ? holidayFor(state, selected) : undefined;

  const shift = (n: number) => setMonth(monthKey(addMonths(`${month}-01`, n)));

  return (
    <div>
      <PageHeader
        title="Calendar"
        subtitle="Every date in one place — public holidays, leave and weekly offs."
        actions={
          <>
            <div className="flex items-center gap-1">
              <IconButton label="Previous month" onClick={() => shift(-1)}>
                <ChevronLeft size={14} />
              </IconButton>
              <span className="min-w-[126px] text-center text-[13px] font-semibold">{fmtMonth(`${month}-01`)}</span>
              <IconButton label="Next month" onClick={() => shift(1)}>
                <ChevronRight size={14} />
              </IconButton>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setMonth(monthKey(today))}>
              Today
            </Button>
          </>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
        <span className="flex items-center gap-1.5 font-semibold text-cal-red">
          <span className="h-2.5 w-2.5 rounded-sm bg-cal-red" /> Public holiday
        </span>
        <span className="flex items-center gap-1.5 font-semibold text-cal-blue">
          <span className="h-2.5 w-2.5 rounded-sm bg-cal-blue" /> On leave
        </span>
        <span className="flex items-center gap-1.5 font-semibold text-cal-yellow">
          <span className="h-2.5 w-2.5 rounded-full bg-cal-yellow" /> Weekly off
        </span>
        <span className="flex items-center gap-1.5 font-semibold text-cal-green">
          <span className="h-2.5 w-2.5 rounded-sm bg-cal-green" /> Today
        </span>
        <span className="ml-auto hidden sm:inline">Tap any date to see who is in and who is away.</span>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-line bg-paper/60">
          {[...WEEKDAY_SHORT.slice(1), WEEKDAY_SHORT[0]].map((w) => (
            <div
              key={w}
              className="py-2 text-center text-[9.5px] font-bold tracking-[0.1em] text-muted uppercase sm:text-[10.5px]"
            >
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((date, i) => {
            const info = data[date];
            const holiday = holidayFor(state, date);
            const inMonth = date.slice(0, 7) === month;
            const isToday = date === today;
            const isSelected = date === selected;
            const weekend = [0, 6].includes(weekdayOf(date));
            return (
              <button
                key={date}
                type="button"
                onClick={() => setSelected(date)}
                title={holiday ? holiday.name : undefined}
                className={cn(
                  "relative flex min-h-[64px] cursor-pointer flex-col gap-1 border-b border-line-soft p-1.5 text-left align-top transition hover:bg-paper-deep/50 sm:min-h-[100px] sm:p-2",
                  (i + 1) % 7 !== 0 && "border-r",
                  !inMonth && "bg-paper/50",
                  holiday && "bg-cal-red-soft hover:bg-cal-red-soft/80",
                  isSelected && "ring-2 ring-ink/25 ring-inset"
                )}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full text-[11.5px] font-semibold sm:h-[22px] sm:w-[22px] sm:text-[12.5px]",
                      !inMonth && "text-muted/60",
                      inMonth && !isToday && (weekend ? "text-ink-soft" : "text-ink"),
                      isToday && "bg-cal-green text-white",
                      !inMonth && holiday && "text-cal-red"
                    )}
                  >
                    {Number(date.slice(8))}
                  </span>
                  <span className="mt-1.5 flex items-center gap-1">
                    {holiday ? <span className="h-1.5 w-1.5 rounded-full bg-cal-red" /> : null}
                    {info.leaves.length ? <span className="h-1.5 w-1.5 rounded-full bg-cal-blue" /> : null}
                    {info.offs.length ? <span className="h-1.5 w-1.5 rounded-full bg-cal-yellow" /> : null}
                  </span>
                </div>

                {holiday ? (
                  <p className="truncate text-[9.5px] leading-tight font-semibold text-cal-red sm:text-[11px]">
                    {holiday.name}
                  </p>
                ) : null}

                <div className="mt-auto hidden flex-col gap-0.5 text-[10.5px] leading-tight text-muted sm:flex">
                  {info.leaves.length ? (
                    <span className="truncate text-cal-blue">
                      {info.leaves.length} on leave
                    </span>
                  ) : null}
                  {info.offs.length ? (
                    <span className="truncate text-cal-yellow">
                      {info.offs.length} weekly off
                    </span>
                  ) : null}
                  {info.working && !holiday ? (
                    <span className="truncate">{info.working} on shift</span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="mt-3">
        <CardHead
          title="Public holidays"
          subtitle={`${state.settings.holidays.length} set in Settings`}
          icon={<Coffee size={15} />}
          action={
            <button type="button" className="link text-[12px]" onClick={() => (window.location.hash = "/settings")}>
              Edit
            </button>
          }
        />
        {shownHolidays.length === 0 ? (
          <EmptyState title="No holidays set" body="Add the paid public holidays in Settings → Holidays." />
        ) : (
          <div className="divide-y divide-line-soft">
            {shownHolidays.map((h) => (
              <div key={h.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="w-11 shrink-0 rounded-lg border border-line bg-paper/60 py-1 text-center">
                  <p className="font-serif text-[16px] leading-none text-ink">{Number(h.date.slice(8))}</p>
                  <p className="mt-0.5 text-[9.5px] tracking-wide text-muted uppercase">
                    {WEEKDAY_SHORT[weekdayOf(h.date)]}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{h.name}</p>
                  <p className="text-[11.5px] text-muted">
                    {fmtDate(h.date)} · {h.paid ? "Paid holiday" : "Unpaid"}
                  </p>
                </div>
                <Badge tone={h.date === today ? "green" : "red"}>
                  {h.date === today ? "Today" : fmtMonth(h.date).split(" ")[0].slice(0, 3)}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? fmtDate(selected) : ""}
        subtitle={
          day
            ? `${day.working} working · ${day.offs.length} weekly off · ${day.leaves.length} on leave`
            : undefined
        }
        width={520}
      >
        {day ? (
          <div className="space-y-4">
            {dayHoliday ? (
              <div className="flex items-center gap-2 rounded-lg border border-cal-red/25 bg-cal-red-soft px-3 py-2 text-[12.5px] text-cal-red">
                <Coffee size={15} />
                <span>
                  <strong>{dayHoliday.name}</strong> — {dayHoliday.paid ? "paid public holiday" : "public holiday"}
                </span>
              </div>
            ) : null}

            <div>
              <p className="eyebrow mb-1.5 flex items-center gap-1.5">
                <Plane size={12} /> On leave ({day.leaves.length})
              </p>
              {day.leaves.length === 0 ? (
                <p className="text-[12px] text-muted">Nobody is on leave.</p>
              ) : (
                <div className="space-y-1.5">
                  {day.leaves.map((l) => (
                    <div key={l.id} className="flex items-center gap-2 rounded-lg border border-line bg-paper/40 px-2.5 py-1.5">
                      <Avatar name={l.name} photo={l.photo} size={24} />
                      <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{l.name}</span>
                      <Badge tone="blue">
                        {leaveTypeLabel(state, l.typeId)}
                        {l.halfDay ? " · half" : ""}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="eyebrow mb-1.5 flex items-center gap-1.5">
                <Moon size={12} /> Weekly off ({day.offs.length})
              </p>
              {day.offs.length === 0 ? (
                <p className="text-[12px] text-muted">Nobody is on a weekly off.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {day.offs.map((o) => (
                    <span key={o.id} className="chip">
                      {o.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] text-ink-soft">
              <Users size={14} className="text-muted" />
              <span>
                <strong className="text-ink">{day.working}</strong> staff have a shift this day.
              </span>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
