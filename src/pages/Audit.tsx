import { useMemo, useState } from "react";
import { Download, Lock, Search, ScrollText } from "lucide-react";
import { useApp } from "../lib/store";
import { fmtStamp, todayISO, addDays } from "../lib/date";
import { exportCSV } from "../lib/export";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  StatCard,
  TextInput,
} from "../components/ui";

export default function Audit() {
  const { state } = useApp();
  const [q, setQ] = useState("");
  const [action, setAction] = useState("all");
  const [user, setUser] = useState("all");
  const [from, setFrom] = useState(addDays(todayISO(), -60));
  const [to, setTo] = useState(todayISO());

  const actions = Array.from(new Set(state.audit.map((a) => a.action))).sort();
  const users = Array.from(new Set(state.audit.map((a) => a.by))).sort();

  const list = useMemo(
    () =>
      state.audit.filter((a) => {
        const day = a.at.slice(0, 10);
        if (day < from || day > to) return false;
        if (action !== "all" && a.action !== action) return false;
        if (user !== "all" && a.by !== user) return false;
        if (q.trim() && !`${a.detail} ${a.action} ${a.entity} ${a.by}`.toLowerCase().includes(q.trim().toLowerCase()))
          return false;
        return true;
      }),
    [state.audit, q, action, user, from, to]
  );

  const todayCount = state.audit.filter((a) => a.at.slice(0, 10) === todayISO()).length;

  return (
    <div>
      <PageHeader
        title="Change history"
        subtitle="Every change, who made it and when. Entries cannot be edited."
        actions={
          <Button
            icon={<Download size={14} />}
            onClick={() =>
              exportCSV(`5to7-audit-${todayISO()}`, {
                title: "Audit log",
                subtitle: `${from} to ${to}`,
                columns: ["When", "User", "Action", "Entity", "Detail"],
                rows: list.map((a) => [fmtStamp(a.at), a.by, a.action, a.entity, a.detail]),
              })
            }
          >
            Export
          </Button>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Entries kept" value={state.audit.length} tone="gray" icon={<ScrollText size={13} />} />
        <StatCard label="Today" value={todayCount} tone="brand" />
        <StatCard label="Shown" value={list.length} tone="blue" />
        <StatCard label="Retention" value="3,000" hint="most recent entries" tone="gray" />
      </div>

      <Card>
        <div className="flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[180px] flex-1">
            <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
            <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the log…" className="pl-8" />
          </div>
          <Select value={action} onChange={(e) => setAction(e.target.value)} className="sm:w-auto">
            <option value="all">All actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
          <Select value={user} onChange={(e) => setUser(e.target.value)} className="sm:w-auto">
            <option value="all">All users</option>
            {users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Select>
          <TextInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="sm:w-[140px]" />
          <TextInput type="date" value={to} onChange={(e) => setTo(e.target.value)} className="sm:w-[140px]" />
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon={<Lock size={22} />}
            title="Nothing in this range"
            body="Adjust the filters or widen the date range to see earlier activity."
          />
        ) : (
          <div className="scroll-x">
            <table className="tbl min-w-[760px]">
              <thead>
                <tr>
                  <th>When</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Area</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, 300).map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap text-[11px] text-muted">{fmtStamp(a.at)}</td>
                    <td className="text-[11.5px] whitespace-nowrap text-ink-soft">{a.by}</td>
                    <td>
                      <Badge tone={a.action.toLowerCase().includes("reject") || a.action.toLowerCase().includes("archive") ? "red" : "gray"}>
                        {a.action}
                      </Badge>
                    </td>
                    <td className="text-[11px] text-muted">{a.entity}</td>
                    <td className="text-[11.5px] text-ink-soft">{a.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.length > 300 ? (
          <p className="border-t border-line-soft px-4 py-2 text-[11px] text-muted">
            Showing the most recent 300 entries. Narrow the date range or export for the full list.
          </p>
        ) : null}
      </Card>
    </div>
  );
}
