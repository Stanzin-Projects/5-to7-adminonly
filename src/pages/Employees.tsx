import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  Download,
  Pencil,
  Phone,
  Plus,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "../lib/store";
import {
  DAY_NAMES,
  archivedEmployees,
  balancesFor,
  monthAttendanceSummary,
  tenure,
} from "../lib/engine";
import { fmtDate, fmtDays, fmtHours, todayISO } from "../lib/date";
import { exportCSV } from "../lib/export";
import { toast } from "../lib/toast";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  SectionLabel,
  Select,
  StatCard,
  StatusBadge,
  TextArea,
  TextInput,
  cn,
  formatMoney,
  useConfirm,
} from "../components/ui";
import { AdjustBalanceModal } from "../components/AdjustBalance";
import type { Employee } from "../types";
import { uid } from "../lib/id";

function blankEmployee(state: ReturnType<typeof useApp>["state"]): Employee {
  const nextNum = state.employees.length + 1;
  return {
    id: uid("e"),
    code: `5T7-${String(nextNum).padStart(3, "0")}`,
    name: "",
    photo: null,
    phone: "",
    email: "",
    joinDate: todayISO(),
    designation: state.settings.designations[0] ?? "",
    department: state.settings.departments[0] ?? "",
    employmentType: "Full-time",
    salary: { monthly: 0, note: "" },
    emergency: { name: "", phone: "", relation: "" },
    status: "Active",
    archived: false,
    weeklyOffDay: 1,
    address: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export default function Employees() {
  const { state, can, saveEmployee, setEmployeeArchived } = useApp();
  const confirm = useConfirm();
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("all");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [adjustFor, setAdjustFor] = useState<Employee | null>(null);

  const detail = state.employees.find((e) => e.id === detailId) ?? null;

  const list = useMemo(() => {
    const base = showArchived ? state.employees : state.employees.filter((e) => !e.archived);
    return base
      .filter((e) => (dept === "all" ? true : e.department === dept))
      .filter((e) => (status === "all" ? true : e.status === status))
      .filter((e) => (type === "all" ? true : e.employmentType === type))
      .filter((e) =>
        q.trim()
          ? `${e.name} ${e.code} ${e.phone} ${e.designation} ${e.department}`
              .toLowerCase()
              .includes(q.trim().toLowerCase())
          : true
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.employees, q, dept, status, type, showArchived]);

  const active = state.employees.filter((e) => !e.archived && e.status === "Active");
  const summary = monthAttendanceSummary(state, todayISO()).find((r) => r.employee.id === detail?.id);
  const detailBalances = detail ? balancesFor(state, detail.id) : [];

  function exportDirectory() {
    const withSalary = can("salary.view");
    exportCSV(`5to7-employee-directory-${todayISO()}`, {
      title: "Employee directory",
      subtitle: `${list.length} records · ${fmtDate(todayISO())}`,
      columns: [
        "Employee ID",
        "Name",
        "Designation",
        "Department",
        "Type",
        "Phone",
        "Email",
        "Joined",
        "Weekly off",
        "Status",
        ...(withSalary ? ["Monthly salary"] : []),
      ],
      rows: list.map((e) => [
        e.code,
        e.name,
        e.designation,
        e.department,
        e.employmentType,
        e.phone,
        e.email ?? "",
        fmtDate(e.joinDate),
        e.weeklyOffDay === "rotating" ? "Rotating" : DAY_NAMES[e.weeklyOffDay],
        e.status,
        ...(withSalary ? [e.salary.monthly] : []),
      ]),
    });
  }

  async function archive(e: Employee) {
    if (e.archived) {
      setEmployeeArchived(e.id, false);
      return;
    }
    const ok = await confirm({
      title: `Archive ${e.name}?`,
      body: "The employee is removed from active lists and rosters but all history, leave and attendance records stay intact.",
      confirmLabel: "Archive employee",
      tone: "danger",
    });
    if (ok) setEmployeeArchived(e.id, true);
  }

  return (
    <div>
      <PageHeader
        title="Staff"
        subtitle={`${active.length} people work at 5to7. Open anyone to see their details, leave balance and this month.`}
        actions={
          <>
            {can("reports.view") ? (
              <Button icon={<Download size={14} />} onClick={exportDirectory}>
                Export
              </Button>
            ) : null}
            {can("employees.edit") ? (
              <Button
                variant="primary"
                icon={<Plus size={14} />}
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Add employee
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Active" value={active.length} tone="green" icon={<Users size={13} />} />
        <StatCard
          label="On leave today"
          value={state.leaves.filter((l) => l.status === "Approved" && l.from <= todayISO() && l.to >= todayISO()).length}
          tone="violet"
        />
        <StatCard label="Part-time / contract" value={active.filter((e) => e.employmentType !== "Full-time").length} tone="blue" />
        <StatCard label="Archived" value={archivedEmployees(state).length} tone="gray" icon={<Archive size={13} />} />
      </div>

      <Card>
        <div className="flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[180px] flex-1">
            <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
            <TextInput
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, ID, phone, designation…"
              className="pl-8"
            />
          </div>
          <Select value={dept} onChange={(e) => setDept(e.target.value)} className="sm:w-auto">
            <option value="all">All departments</option>
            {state.settings.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-auto">
            <option value="all">All statuses</option>
            {["Active", "Inactive", "Terminated"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value)} className="sm:w-auto">
            <option value="all">All types</option>
            {state.settings.employmentTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
          <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-ink-soft">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-brand"
            />
            Archived
          </label>
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon={<Users size={22} />}
            title="No employees match"
            body="Adjust the filters, or add a new employee to the directory."
            action={
              can("employees.edit") ? (
                <Button
                  variant="primary"
                  icon={<UserPlus size={14} />}
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  Add employee
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="scroll-x">
            <table className="tbl min-w-[820px]">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Designation</th>
                  <th>Contact</th>
                  <th>Joined</th>
                  <th>Type</th>
                  <th>Weekly off</th>
                  {can("salary.view") ? <th className="text-right">Salary</th> : null}
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} className="cursor-pointer" onClick={() => setDetailId(e.id)}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={e.name} photo={e.photo} size={32} />
                        <div>
                          <p className="text-[12.5px] font-semibold text-ink">{e.name}</p>
                          <p className="font-mono text-[10.5px] text-muted">{e.code}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="text-[12px] text-ink-soft">{e.designation}</p>
                      <p className="text-[10.5px] text-muted">{e.department}</p>
                    </td>
                    <td className="text-[11.5px] whitespace-nowrap text-ink-soft">{e.phone}</td>
                    <td className="text-[11.5px] whitespace-nowrap text-muted">{fmtDate(e.joinDate)}</td>
                    <td className="text-[11.5px] text-ink-soft">{e.employmentType}</td>
                    <td className="text-[11.5px] text-ink-soft">
                      {e.weeklyOffDay === "rotating" ? "Rotating" : DAY_NAMES[e.weeklyOffDay]}
                    </td>
                    {can("salary.view") ? (
                      <td className="text-right text-[11.5px] whitespace-nowrap text-ink-soft">
                        {formatMoney(e.salary.monthly, state.settings.company.currency)}
                      </td>
                    ) : null}
                    <td>
                      <div className="flex items-center gap-1">
                        <StatusBadge status={e.status} />
                        {e.archived ? <Badge tone="gray">Archived</Badge> : null}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {can("employees.edit") ? (
                          <>
                            <IconButton
                              label="Edit"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setEditing(e);
                                setFormOpen(true);
                              }}
                            >
                              <Pencil size={13} />
                            </IconButton>
                            <IconButton
                              label={e.archived ? "Restore" : "Archive"}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                archive(e);
                              }}
                            >
                              {e.archived ? <ArchiveRestore size={13} /> : <Archive size={13} />}
                            </IconButton>
                          </>
                        ) : null}
                        <ChevronRight size={14} className="text-muted" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Detail */}
      <Modal
        open={!!detail}
        onClose={() => setDetailId(null)}
        title={detail?.name ?? ""}
        subtitle={detail ? `${detail.code} · ${detail.designation} · ${detail.department}` : undefined}
        width={760}
        footer={
          <>
            {detail && can("leave.manage") ? (
              <Button onClick={() => setAdjustFor(detail)}>Adjust leave balance</Button>
            ) : null}
            {detail && can("employees.edit") ? (
              <Button
                variant="primary"
                icon={<Pencil size={13} />}
                onClick={() => {
                  setEditing(detail);
                  setFormOpen(true);
                  setDetailId(null);
                }}
              >
                Edit record
              </Button>
            ) : null}
          </>
        }
      >
        {detail ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar name={detail.name} photo={detail.photo} size={56} />
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={detail.status} />
                <Badge tone="gray">{detail.employmentType}</Badge>
                <Badge tone="brand">{tenure(detail.joinDate)} with 5to7</Badge>
                {detail.archived ? <Badge tone="gray">Archived</Badge> : null}
              </div>
            </div>

            <div>
              <SectionLabel>Contact &amp; employment</SectionLabel>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ["Phone", detail.phone],
                  ["Email", detail.email || "—"],
                  ["Joined", fmtDate(detail.joinDate)],
                  ["Weekly off", detail.weeklyOffDay === "rotating" ? "Rotating" : DAY_NAMES[detail.weeklyOffDay]],
                  ["Address", detail.address || "—"],
                  ["Emergency contact", `${detail.emergency.name} · ${detail.emergency.relation} · ${detail.emergency.phone}`],
                  ...(can("salary.view")
                    ? ([
                        ["Monthly salary", formatMoney(detail.salary.monthly, state.settings.company.currency)],
                        ["Salary note", detail.salary.note || "—"],
                      ] as [string, string][])
                    : []),
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-line bg-paper/50 px-3 py-2">
                    <p className="text-[10px] font-semibold tracking-wide text-muted uppercase">{label}</p>
                    <p className="mt-0.5 text-[12.5px] break-words text-ink-soft">{value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <SectionLabel>Leave balances</SectionLabel>
              <div className="grid gap-2 sm:grid-cols-3">
                {detailBalances
                  .filter((b) => {
                    const t = state.settings.leaveTypes.find((x) => x.id === b.typeId);
                    return t?.deducts;
                  })
                  .map((b) => {
                    const t = state.settings.leaveTypes.find((x) => x.id === b.typeId);
                    return (
                      <div key={b.typeId} className="rounded-lg border border-line bg-white px-3 py-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-semibold text-ink">{t?.code}</p>
                          <Badge tone={b.balance > 0 ? "green" : "amber"}>{fmtDays(b.balance)}</Badge>
                        </div>
                        <p className="mt-1 text-[10.5px] text-muted">
                          {fmtDays(b.used)} used of {fmtDays(b.entitlement + b.adjusted)}
                        </p>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div>
              <SectionLabel>This month</SectionLabel>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {[
                  ["Present", summary?.present ?? 0],
                  ["Absent", summary?.absent ?? 0],
                  ["Leave", summary?.leave ?? 0],
                  ["Late", summary?.late ?? 0],
                  ["Hours", fmtHours(summary?.hours ?? 0)],
                  ["Records", state.records.filter((r) => r.employeeId === detail.id).length],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border border-line bg-paper/50 px-2.5 py-2 text-center">
                    <p className="text-[15px] font-semibold text-ink">{value}</p>
                    <p className="text-[10px] text-muted">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <EmployeeForm
        open={formOpen}
        employee={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
      />

      <AdjustBalanceModal open={!!adjustFor} onClose={() => setAdjustFor(null)} employee={adjustFor} />
    </div>
  );
}

function EmployeeForm({
  open,
  employee,
  onClose,
}: {
  open: boolean;
  employee: Employee | null;
  onClose: () => void;
}) {
  const { state, saveEmployee, can } = useApp();
  const [draft, setDraft] = useState<Employee>(() => blankEmployee(state));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(employee ? structuredClone(employee) : blankEmployee(state));
    setError(null);
  }, [open, employee, state]);

  const set = <K extends keyof Employee>(key: K, value: Employee[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  function onPhoto(file: File | undefined) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast("Please use an image under 2 MB.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set("photo", String(reader.result));
    reader.readAsDataURL(file);
  }

  function submit() {
    if (!draft.name.trim()) return setError("Employee name is required.");
    if (!draft.code.trim()) return setError("Employee ID is required.");
    if (
      state.employees.some(
        (e) => e.id !== draft.id && e.code.trim().toLowerCase() === draft.code.trim().toLowerCase()
      )
    )
      return setError("That employee ID is already in use.");
    if (!draft.phone.trim()) return setError("Contact number is required.");
    if (!draft.joinDate) return setError("Joining date is required.");
    saveEmployee({
      ...draft,
      name: draft.name.trim(),
      code: draft.code.trim(),
      phone: draft.phone.trim(),
      salary: { ...draft.salary, monthly: Number(draft.salary.monthly) || 0 },
    });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={employee ? "Edit employee" : "Add employee"}
      subtitle="Management-only record. Salary fields are visible to authorised users only."
      width={720}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>
            {employee ? "Save changes" : "Add employee"}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" required className="sm:col-span-2">
          <TextInput value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Sneha Iyer" />
        </Field>

        <Field label="Employee ID" required>
          <TextInput value={draft.code} onChange={(e) => set("code", e.target.value)} />
        </Field>
        <Field label="Photograph" hint="JPG or PNG, under 2 MB.">
          <div className="flex items-center gap-2">
            <Avatar name={draft.name || "New"} photo={draft.photo} size={38} />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => onPhoto(e.target.files?.[0])}
              className="w-full text-[11px] text-muted file:mr-2 file:cursor-pointer file:rounded-md file:border file:border-line file:bg-white file:px-2 file:py-1 file:text-[11px] file:font-semibold file:text-ink-soft"
            />
            {draft.photo ? (
              <IconButton label="Remove photo" onClick={() => set("photo", null)}>
                ×
              </IconButton>
            ) : null}
          </div>
        </Field>

        <Field label="Contact number" required>
          <TextInput value={draft.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 …" />
        </Field>
        <Field label="Email">
          <TextInput type="email" value={draft.email ?? ""} onChange={(e) => set("email", e.target.value)} />
        </Field>

        <Field label="Joining date" required>
          <TextInput type="date" value={draft.joinDate} onChange={(e) => set("joinDate", e.target.value)} />
        </Field>
        <Field label="Employment type">
          <Select
            value={draft.employmentType}
            onChange={(e) => set("employmentType", e.target.value as Employee["employmentType"])}
          >
            {state.settings.employmentTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Designation">
          <Select value={draft.designation} onChange={(e) => set("designation", e.target.value)}>
            {Array.from(new Set([draft.designation, ...state.settings.designations].filter(Boolean))).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Department">
          <Select value={draft.department} onChange={(e) => set("department", e.target.value)}>
            {Array.from(new Set([draft.department, ...state.settings.departments].filter(Boolean))).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Employment status">
          <Select value={draft.status} onChange={(e) => set("status", e.target.value as Employee["status"])}>
            {["Active", "Inactive", "Terminated"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Weekly off" hint="Used as the default weekly off in the roster.">
          <Select
            value={String(draft.weeklyOffDay)}
            onChange={(e) =>
              set("weeklyOffDay", e.target.value === "rotating" ? "rotating" : Number(e.target.value))
            }
          >
            {DAY_NAMES.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
            <option value="rotating">Rotating weekly off</option>
          </Select>
        </Field>

        <Field label="Address" className="sm:col-span-2">
          <TextInput value={draft.address ?? ""} onChange={(e) => set("address", e.target.value)} />
        </Field>

        <div className="sm:col-span-2">
          <SectionLabel>Emergency contact</SectionLabel>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Name">
              <TextInput
                value={draft.emergency.name}
                onChange={(e) => set("emergency", { ...draft.emergency, name: e.target.value })}
              />
            </Field>
            <Field label="Phone">
              <TextInput
                value={draft.emergency.phone}
                onChange={(e) => set("emergency", { ...draft.emergency, phone: e.target.value })}
              />
            </Field>
            <Field label="Relation">
              <TextInput
                value={draft.emergency.relation}
                onChange={(e) => set("emergency", { ...draft.emergency, relation: e.target.value })}
              />
            </Field>
          </div>
        </div>

        {can("salary.view") ? (
          <div className="sm:col-span-2">
            <SectionLabel>Salary (restricted)</SectionLabel>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`Monthly salary (${state.settings.company.currency})`}>
                <TextInput
                  type="number"
                  value={draft.salary.monthly}
                  onChange={(e) => set("salary", { ...draft.salary, monthly: Number(e.target.value) })}
                />
              </Field>
              <Field label="Salary note">
                <TextInput
                  value={draft.salary.note ?? ""}
                  onChange={(e) => set("salary", { ...draft.salary, note: e.target.value })}
                  placeholder="e.g. Paid on the 7th"
                />
              </Field>
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-red/20 bg-red-soft px-3 py-2 text-[12px] text-red">{error}</p>
      ) : null}
    </Modal>
  );
}
