import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Check,
  Clock,
  Database,
  Download,
  KeyRound,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { hashPassword, useApp } from "../lib/store";
import { ALL_PERMISSIONS, PERMISSION_LABELS } from "../types";
import type { LeaveType, Permission, Settings as SettingsType, Shift, User } from "../types";
import { fmtDate, fmtStamp, todayISO, WEEKDAY_LONG } from "../lib/date";
import { exportJSON } from "../lib/export";
import { uid } from "../lib/id";
import { toast } from "../lib/toast";
import {
  Badge,
  Button,
  Card,
  CardHead,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  TextArea,
  TextInput,
  cn,
  useConfirm,
} from "../components/ui";

type TabId = "company" | "shifts" | "leave" | "week" | "staffing" | "holidays" | "directory" | "access" | "backups";

export default function Settings() {
  const {
    state,
    user,
    can,
    saveSettings,
    changePassword,
    saveUser,
    deleteUser,
    backups,
    createBackup,
    restoreBackup,
    deleteBackup,
    exportState,
    importState,
    resetDemoData,
    clearEmployees,
  } = useApp();
  const confirm = useConfirm();
  const [tab, setTab] = useState<TabId>("company");
  const [draft, setDraft] = useState<SettingsType>(() => structuredClone(state.settings));
  const [dirty, setDirty] = useState(false);
  const [userForm, setUserForm] = useState<{ open: boolean; user: User | null }>({ open: false, user: null });

  useEffect(() => {
    setDraft(structuredClone(state.settings));
    setDirty(false);
  }, [state.settings]);

  const update = (fn: (d: SettingsType) => void) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
    setDirty(true);
  };

  function save() {
    saveSettings({ ...draft, users: state.settings.users, backup: state.settings.backup });
    setDirty(false);
  }

  const usedShiftIds = new Set(state.roster.filter((r) => r.shiftId).map((r) => r.shiftId as string));

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="The rules this dashboard follows. Change anything here — no code needed."
        actions={
          <>
            {dirty ? <Badge tone="amber">Unsaved changes</Badge> : <Badge tone="green">All saved</Badge>}
            <Button variant="primary" icon={<Save size={14} />} onClick={save} disabled={!dirty}>
              Save settings
            </Button>
          </>
        }
      />

      <Card>
        <div className="px-3 pt-2">
          <Tabs
            tabs={[
              { value: "company", label: "Company" },
              { value: "shifts", label: "Shifts" },
              { value: "leave", label: "Leave policy" },
              { value: "week", label: "Week & offs" },
              { value: "staffing", label: "Staffing limits" },
              { value: "holidays", label: "Holidays", count: draft.holidays.length },
              { value: "directory", label: "Departments & roles" },
              { value: "access", label: "Access & security" },
              { value: "backups", label: "Backups" },
            ]}
            value={tab}
            onChange={(v) => setTab(v as TabId)}
          />
        </div>

        <div className="p-4 sm:p-5">
          {tab === "company" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Business name">
                <TextInput
                  value={draft.company.name}
                  onChange={(e) => update((d) => void (d.company.name = e.target.value))}
                />
              </Field>
              <Field label="Tagline">
                <TextInput
                  value={draft.company.tagline}
                  onChange={(e) => update((d) => void (d.company.tagline = e.target.value))}
                />
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <TextInput
                  value={draft.company.address}
                  onChange={(e) => update((d) => void (d.company.address = e.target.value))}
                />
              </Field>
              <Field label="Phone">
                <TextInput
                  value={draft.company.phone}
                  onChange={(e) => update((d) => void (d.company.phone = e.target.value))}
                />
              </Field>
              <Field label="Currency symbol" hint="Used across salary and payroll views.">
                <TextInput
                  value={draft.company.currency}
                  onChange={(e) => update((d) => void (d.company.currency = e.target.value))}
                />
              </Field>
              <Field label="Report footer" className="sm:col-span-2" hint="Printed on every exported PDF.">
                <TextInput
                  value={draft.reportFooter}
                  onChange={(e) => update((d) => void (d.reportFooter = e.target.value))}
                />
              </Field>
            </div>
          ) : null}

          {tab === "shifts" ? (
            <div>
              <div className="mb-3 flex items-start justify-between gap-3">
                <p className="max-w-xl text-[11.5px] text-muted">
                  Opening, mid and closing are just the starting set — rename them or add your own. Times are 24-hour
                  and an end time earlier than the start is treated as an overnight shift.
                </p>
                <Button
                  size="sm"
                  icon={<Plus size={13} />}
                  onClick={() =>
                    update((d) =>
                      void d.shifts.push({
                        id: uid("sh"),
                        name: "New shift",
                        start: "09:00",
                        end: "18:00",
                        breakMinutes: d.breaks.defaultMinutes,
                        tone: "green",
                        active: true,
                      })
                    )
                  }
                >
                  Add shift
                </Button>
              </div>
              <div className="space-y-2">
                {draft.shifts.map((s, i) => (
                  <div key={s.id} className="rounded-xl border border-line bg-paper/40 p-2.5">
                    <div className="grid gap-2 sm:grid-cols-[1.3fr_0.8fr_0.8fr_0.7fr_0.8fr_auto]">
                      <Field label="Shift name">
                        <TextInput
                          value={s.name}
                          onChange={(e) => update((d) => void (d.shifts[i].name = e.target.value))}
                        />
                      </Field>
                      <Field label="Start">
                        <TextInput
                          type="time"
                          value={s.start}
                          onChange={(e) => update((d) => void (d.shifts[i].start = e.target.value))}
                        />
                      </Field>
                      <Field label="End">
                        <TextInput
                          type="time"
                          value={s.end}
                          onChange={(e) => update((d) => void (d.shifts[i].end = e.target.value))}
                        />
                      </Field>
                      <Field label="Break (min)">
                        <TextInput
                          type="number"
                          value={s.breakMinutes}
                          onChange={(e) => update((d) => void (d.shifts[i].breakMinutes = Number(e.target.value)))}
                        />
                      </Field>
                      <Field label="Colour">
                        <Select
                          value={s.tone}
                          onChange={(e) => update((d) => void (d.shifts[i].tone = e.target.value as Shift["tone"]))}
                        >
                          {["brand", "blue", "violet", "green", "amber", "slate"].map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <div className="flex items-end gap-1 pb-1">
                        <label className="flex cursor-pointer items-center gap-1 text-[10.5px] text-muted">
                          <input
                            type="checkbox"
                            checked={s.active}
                            onChange={(e) => update((d) => void (d.shifts[i].active = e.target.checked))}
                            className="accent-brand"
                          />
                          Active
                        </label>
                        <IconButton
                          label="Remove shift"
                          onClick={async () => {
                            if (usedShiftIds.has(s.id)) {
                              const ok = await confirm({
                                title: "Deactivate this shift?",
                                body: "This shift is already used in the roster. It will be hidden from new assignments, and existing roster entries stay intact.",
                                confirmLabel: "Deactivate",
                              });
                              if (ok) update((d) => void (d.shifts[i].active = false));
                            } else {
                              update((d) => void (d.shifts.splice(i, 1)));
                            }
                          }}
                        >
                          <Trash2 size={12} />
                        </IconButton>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Field label="Default break duration (minutes)" className="mt-3 max-w-[220px]">
                <TextInput
                  type="number"
                  value={draft.breaks.defaultMinutes}
                  onChange={(e) => update((d) => void (d.breaks.defaultMinutes = Number(e.target.value)))}
                />
              </Field>
            </div>
          ) : null}

          {tab === "leave" ? (
            <div className="space-y-5">
              <div>
                <p className="eyebrow mb-2">Annual entitlements</p>
                <div className="scroll-x rounded-xl border border-line">
                  <table className="tbl min-w-[560px]">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Leave type</th>
                        <th className="w-24">Days / year</th>
                        <th className="w-20 text-center">Paid</th>
                        <th className="w-24 text-center">Balance</th>
                        <th className="w-20 text-center">Active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {draft.leaveTypes.map((t, i) => (
                        <tr key={t.id}>
                          <td className="font-mono text-[11px] font-semibold">{t.code}</td>
                          <td>
                            <TextInput
                              value={t.name}
                              onChange={(e) => update((d) => void (d.leaveTypes[i].name = e.target.value))}
                              className="border-transparent bg-transparent px-1 py-0.5 hover:border-line"
                            />
                          </td>
                          <td>
                            <TextInput
                              type="number"
                              step="0.5"
                              value={t.entitlement}
                              onChange={(e) => update((d) => void (d.leaveTypes[i].entitlement = Number(e.target.value)))}
                              className="w-20"
                            />
                          </td>
                          <td className="text-center">
                            <input
                              type="checkbox"
                              checked={t.paid}
                              onChange={(e) => update((d) => void (d.leaveTypes[i].paid = e.target.checked))}
                              className="accent-brand"
                            />
                          </td>
                          <td className="text-center">
                            <input
                              type="checkbox"
                              checked={t.deducts}
                              onChange={(e) => update((d) => void (d.leaveTypes[i].deducts = e.target.checked))}
                              className="accent-brand"
                            />
                          </td>
                          <td className="text-center">
                            <input
                              type="checkbox"
                              checked={t.active}
                              onChange={(e) => update((d) => void (d.leaveTypes[i].active = e.target.checked))}
                              className="accent-brand"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-1.5 text-[10.5px] text-muted">
                  “Balance” means the type consumes a balance. LWP, emergency leave, comp-off and weekly off do not.
                  Changing an entitlement updates every employee's balance immediately.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Accrual mode">
                  <Select
                    value={draft.accrual.mode}
                    onChange={(e) => update((d) => void (d.accrual.mode = e.target.value as SettingsType["accrual"]["mode"]))}
                  >
                    <option value="Annual">Annual — full entitlement each January</option>
                    <option value="Monthly">Monthly — credited through the year</option>
                  </Select>
                </Field>
                <Field label="Consecutive leave limit (days)">
                  <TextInput
                    type="number"
                    value={draft.approval.maxConsecutiveDays}
                    onChange={(e) => update((d) => void (d.approval.maxConsecutiveDays = Number(e.target.value)))}
                  />
                </Field>
                <Field label="Leave records allowed per month">
                  <TextInput
                    type="number"
                    value={draft.approval.maxLeavesPerMonth}
                    onChange={(e) => update((d) => void (d.approval.maxLeavesPerMonth = Number(e.target.value)))}
                  />
                </Field>
                <Field label="Accrual notes">
                  <TextArea
                    rows={2}
                    value={draft.accrual.note}
                    onChange={(e) => update((d) => void (d.accrual.note = e.target.value))}
                  />
                </Field>
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-paper/40 p-3">
                <label className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
                  <input
                    type="checkbox"
                    checked={draft.approval.autoApprove}
                    onChange={(e) => update((d) => void (d.approval.autoApprove = e.target.checked))}
                    className="accent-brand"
                  />
                  New requests default to <strong>Approved</strong> instead of Pending
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
                  <input
                    type="checkbox"
                    checked={draft.approval.allowNegative}
                    onChange={(e) => update((d) => void (d.approval.allowNegative = e.target.checked))}
                    className="accent-brand"
                  />
                  Allow balances to go negative (management override)
                </label>
                <p className="text-[10.5px] text-muted">
                  Approving a leave deducts the balance automatically. Cancelling an approved leave restores it.
                </p>
              </div>
            </div>
          ) : null}

          {tab === "week" ? (
            <div className="space-y-5">
              <div>
                <p className="eyebrow mb-2">Working days</p>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAY_LONG.map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        update((s) =>
                          void (s.workingDays = s.workingDays.includes(i)
                            ? s.workingDays.filter((x) => x !== i)
                            : [...s.workingDays, i])
                        )
                      }
                      className={cn(
                        "cursor-pointer rounded-lg border px-3 py-1.5 text-[11.5px] font-semibold transition",
                        draft.workingDays.includes(i)
                          ? "border-ink bg-ink text-paper"
                          : "border-line bg-white text-muted hover:border-ink/30"
                      )}
                    >
                      {d.slice(0, 3)}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[10.5px] text-muted">
                  Days the café operates. Leave falling on a weekly off or public holiday is never charged.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Maximum weekly offs per day" hint="A warning is raised above this number.">
                  <TextInput
                    type="number"
                    value={draft.weeklyOff.maxOffPerDay}
                    onChange={(e) => update((d) => void (d.weeklyOff.maxOffPerDay = Number(e.target.value)))}
                  />
                </Field>
                <Field label="Minimum staff on the floor per day">
                  <TextInput
                    type="number"
                    value={draft.staffing.minPerDay}
                    onChange={(e) => update((d) => void (d.staffing.minPerDay = Number(e.target.value)))}
                  />
                </Field>
              </div>
            </div>
          ) : null}

          {tab === "staffing" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Minimum staff per shift" hint="Each shift is flagged when it falls below this.">
                <TextInput
                  type="number"
                  value={draft.staffing.minPerShift}
                  onChange={(e) => update((d) => void (d.staffing.minPerShift = Number(e.target.value)))}
                />
              </Field>
              <Field label="Maximum hours per day">
                <TextInput
                  type="number"
                  step="0.5"
                  value={draft.staffing.maxDailyHours}
                  onChange={(e) => update((d) => void (d.staffing.maxDailyHours = Number(e.target.value)))}
                />
              </Field>
              <Field label="Maximum hours per week">
                <TextInput
                  type="number"
                  step="0.5"
                  value={draft.staffing.maxWeeklyHours}
                  onChange={(e) => update((d) => void (d.staffing.maxWeeklyHours = Number(e.target.value)))}
                />
              </Field>
              <Field label="Late grace period (minutes)">
                <TextInput
                  type="number"
                  value={draft.staffing.lateGraceMinutes}
                  onChange={(e) => update((d) => void (d.staffing.lateGraceMinutes = Number(e.target.value)))}
                />
              </Field>
              <p className="text-[10.5px] text-muted sm:col-span-2">
                These limits drive the roster checks and the late / overtime flags in attendance.
              </p>
            </div>
          ) : null}

          {tab === "holidays" ? (
            <HolidaysEditor draft={draft} update={update} />
          ) : null}

          {tab === "directory" ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <TagEditor
                label="Departments"
                values={draft.departments}
                onChange={(values) => update((d) => void (d.departments = values))}
              />
              <TagEditor
                label="Designations"
                values={draft.designations}
                onChange={(values) => update((d) => void (d.designations = values))}
              />
              <TagEditor
                label="Employment types"
                values={draft.employmentTypes as string[]}
                onChange={(values) => update((d) => void (d.employmentTypes = values as SettingsType["employmentTypes"]))}
              />
            </div>
          ) : null}

          {tab === "access" ? (
            <AccessPanel
              onAdd={() => setUserForm({ open: true, user: null })}
              onEdit={(u) => setUserForm({ open: true, user: u })}
              changePassword={changePassword}
              currentUserId={user?.id ?? ""}
              confirmDelete={async (u) => {
                const ok = await confirm({
                  title: `Remove ${u.name}'s access?`,
                  body: "The account is deleted and can no longer sign in. Employee records are not affected.",
                  confirmLabel: "Remove account",
                  tone: "danger",
                });
                if (ok) deleteUser(u.id);
              }}
            />
          ) : null}

          {tab === "backups" ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-xl border border-red/20 bg-red-soft/40 p-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="text-[12.5px] font-semibold text-ink">Staff list</p>
                  <p className="text-[11.5px] text-muted">
                    {state.employees.length} people in the directory. Removing them also clears their leave, roster,
                    attendance and staff notes. Settings, holidays and your login stay.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  icon={<Trash2 size={13} />}
                  disabled={state.employees.length === 0}
                  onClick={async () => {
                    const ok = await confirm({
                      title: "Remove every staff member?",
                      body: "The directory, leave, roster, attendance and staff notes are all cleared. Settings, holidays and your login stay. This cannot be undone — download a backup first if you are unsure.",
                      confirmLabel: "Remove all staff",
                      tone: "danger",
                    });
                    if (ok) clearEmployees();
                  }}
                >
                  Remove all staff
                </Button>
              </div>
              <div className="flex flex-col gap-3 rounded-xl border border-line bg-paper/40 p-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="text-[12.5px] font-semibold text-ink">Automatic daily backup</p>
                  <p className="text-[11px] text-muted">
                    A snapshot is saved on the first visit each day. The four most recent snapshots are kept on this
                    device. Download a JSON copy weekly for safekeeping.
                  </p>
                  {state.settings.backup.lastAt ? (
                    <p className="mt-1 text-[10.5px] text-muted">Last backup: {fmtStamp(state.settings.backup.lastAt)}</p>
                  ) : null}
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[12px]">
                  <input
                    type="checkbox"
                    checked={draft.backup.auto}
                    onChange={(e) => update((d) => void (d.backup.auto = e.target.checked))}
                    className="accent-brand"
                  />
                  Enabled
                </label>
                <Button size="sm" variant="primary" icon={<Database size={13} />} onClick={() => createBackup("Manual backup")}>
                  Back up now
                </Button>
              </div>

              <div>
                <p className="eyebrow mb-2">Saved snapshots</p>
                {backups.length === 0 ? (
                  <p className="rounded-lg border border-line bg-white px-3 py-3 text-[12px] text-muted">
                    No snapshots yet.
                  </p>
                ) : (
                  <div className="divide-y divide-line-soft rounded-xl border border-line bg-white">
                    {backups.map((b) => (
                      <div key={b.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-medium text-ink">{b.label}</p>
                          <p className="text-[10.5px] text-muted">
                            {fmtStamp(b.at)} · {(b.bytes / 1024).toFixed(0)} KB
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={async () => {
                            const ok = await confirm({
                              title: "Restore this snapshot?",
                              body: "All current data is replaced with the snapshot. Create a backup first if you are unsure.",
                              confirmLabel: "Restore",
                              tone: "danger",
                            });
                            if (ok) restoreBackup(b.id);
                          }}
                        >
                          Restore
                        </Button>
                        <IconButton label="Download snapshot" onClick={() => exportJSON(`5to7-backup-${b.at.slice(0, 10)}`, b.data)}>
                          <Download size={13} />
                        </IconButton>
                        <IconButton label="Delete snapshot" onClick={() => deleteBackup(b.id)}>
                          <Trash2 size={13} />
                        </IconButton>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  icon={<Download size={14} />}
                  onClick={() => exportJSON(`5to7-workforce-${todayISO()}`, exportState())}
                >
                  Download all data
                </Button>
                <label className="btn btn-secondary cursor-pointer">
                  <Upload size={14} />
                  Import a backup
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const err = importState(String(reader.result));
                        if (err) toast(err, "error");
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>
                <Button
                  variant="danger"
                  icon={<RotateCcw size={14} />}
                  onClick={async () => {
                    const ok = await confirm({
                      title: "Reset to sample data?",
                      body: "All employees, leave, roster and attendance records in this console will be replaced by the demo dataset.",
                      confirmLabel: "Reset everything",
                      tone: "danger",
                    });
                    if (ok) resetDemoData();
                  }}
                >
                  Reset to sample data
                </Button>
              </div>
              <p className="flex items-start gap-2 rounded-lg border border-line bg-paper/60 px-3 py-2 text-[10.5px] text-muted">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                This console keeps its database in this browser on this device. Clearing browser data or using another
                computer will not show these records — always keep a downloaded backup.
              </p>
            </div>
          ) : null}
        </div>
      </Card>

      <UserFormModal
        open={userForm.open}
        existing={userForm.user}
        onClose={() => setUserForm({ open: false, user: null })}
        saveUser={saveUser}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function HolidaysEditor({
  draft,
  update,
}: {
  draft: SettingsType;
  update: (fn: (d: SettingsType) => void) => void;
}) {
  const [date, setDate] = useState(todayISO());
  const [name, setName] = useState("");
  const sorted = [...draft.holidays].sort((a, b) => (a.date < b.date ? -1 : 1));

  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 rounded-xl border border-line bg-paper/40 p-2.5 sm:flex-row sm:items-end">
        <Field label="Date" className="sm:w-[170px]">
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Holiday name" className="flex-1">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Diwali" />
        </Field>
        <Button
          variant="primary"
          icon={<Plus size={13} />}
          onClick={() => {
            if (!name.trim()) return;
            update((d) => {
              d.holidays.push({ id: uid("h"), date, name: name.trim(), paid: true });
            });
            setName("");
          }}
        >
          Add
        </Button>
      </div>

      <div className="max-h-[420px] overflow-y-auto rounded-xl border border-line">
        <table className="tbl">
          <thead>
            <tr>
              <th>Date</th>
              <th>Holiday</th>
              <th className="text-center">Paid</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sorted.map((h) => {
              const idx = draft.holidays.findIndex((x) => x.id === h.id);
              return (
                <tr key={h.id}>
                  <td className="whitespace-nowrap text-[11.5px]">{fmtDate(h.date)}</td>
                  <td>
                    <TextInput
                      value={h.name}
                      onChange={(e) => update((d) => void (d.holidays[idx].name = e.target.value))}
                      className="border-transparent bg-transparent px-1 py-0.5 hover:border-line"
                    />
                  </td>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      checked={h.paid}
                      onChange={(e) => update((d) => void (d.holidays[idx].paid = e.target.checked))}
                      className="accent-brand"
                    />
                  </td>
                  <td className="text-right">
                    <IconButton label="Remove holiday" onClick={() => update((d) => void d.holidays.splice(idx, 1))}>
                      <Trash2 size={12} />
                    </IconButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[10.5px] text-muted">
        Working on a paid public holiday earns a compensatory off. Add your 2027 dates as soon as the calendar is
        published.
      </p>
    </div>
  );
}

function TagEditor({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <div>
      <p className="eyebrow mb-2">{label}</p>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {values.map((v) => (
          <span key={v} className="chip">
            {v}
            <button
              type="button"
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="cursor-pointer text-muted hover:text-red"
              aria-label={`Remove ${v}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-1.5">
        <TextInput
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={`Add ${label.toLowerCase().slice(0, -1)}`}
          onKeyDown={(e) => {
            if (e.key === "Enter" && value.trim()) {
              onChange([...values, value.trim()]);
              setValue("");
            }
          }}
        />
        <Button
          size="sm"
          onClick={() => {
            if (value.trim() && !values.includes(value.trim())) {
              onChange([...values, value.trim()]);
              setValue("");
            }
          }}
        >
          Add
        </Button>
      </div>
    </div>
  );
}

function AccessPanel({
  onAdd,
  onEdit,
  changePassword,
  confirmDelete,
  currentUserId,
}: {
  onAdd: () => void;
  onEdit: (u: User) => void;
  changePassword: (current: string, next: string) => Promise<string | null>;
  currentUserId: string;
  confirmDelete: (u: User) => void;
}) {
  const { state, user } = useApp();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="eyebrow">Management accounts</p>
          <Button size="sm" icon={<Plus size={13} />} onClick={onAdd}>
            Add supervisor
          </Button>
        </div>
        <div className="scroll-x rounded-xl border border-line">
          <table className="tbl min-w-[640px]">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
                <th>Role</th>
                <th>Permissions</th>
                <th>Last sign-in</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.settings.users.map((u) => (
                <tr key={u.id}>
                  <td className="text-[12px] font-medium text-ink">
                    {u.name}
                    {u.id === currentUserId ? <Badge tone="brand" className="ml-1.5">You</Badge> : null}
                  </td>
                  <td className="font-mono text-[11px] text-muted">{u.username}</td>
                  <td>
                    <Badge tone={u.role === "Admin" ? "brand" : "blue"}>{u.role}</Badge>
                    {!u.active ? <Badge tone="gray" className="ml-1">Disabled</Badge> : null}
                  </td>
                  <td className="text-[10.5px] text-muted">
                    {u.role === "Admin" ? "Full access" : `${u.permissions.length} modules`}
                  </td>
                  <td className="text-[10.5px] text-muted">{u.lastLogin ? fmtStamp(u.lastLogin) : "—"}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" onClick={() => onEdit(u)}>
                        Manage
                      </Button>
                      {u.id !== currentUserId ? (
                        <IconButton label="Remove account" onClick={() => confirmDelete(u)}>
                          <Trash2 size={12} />
                        </IconButton>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-paper/40 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
          <KeyRound size={13} /> Change your password
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          <Field label="Current password">
            <TextInput type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
          <Field label="New password">
            <TextInput type="password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="Confirm new password">
            <TextInput type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
        </div>
        {msg ? (
          <p className={cn("mt-2 text-[11.5px]", msg.tone === "ok" ? "text-green" : "text-red")}>{msg.text}</p>
        ) : null}
        <Button
          size="sm"
          variant="primary"
          className="mt-2"
          onClick={async () => {
            if (next !== confirm) return setMsg({ tone: "err", text: "The new passwords do not match." });
            const err = await changePassword(current, next);
            if (err) setMsg({ tone: "err", text: err });
            else {
              setMsg({ tone: "ok", text: "Password updated." });
              setCurrent("");
              setNext("");
              setConfirm("");
            }
          }}
        >
          Update password
        </Button>
        <p className="mt-2 text-[10.5px] text-muted">
          Signed in as {user?.name} · {user?.role}. Sessions expire automatically after 12 hours.
        </p>
      </div>

      <div className="rounded-xl border border-line bg-white p-3">
        <p className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-ink">
          <ShieldCheck size={13} /> Security model
        </p>
        <ul className="ml-4 list-disc space-y-0.5 text-[11px] text-muted">
          <li>Management-only console. There is no employee login or self-service portal.</li>
          <li>Passwords are stored as salted SHA-256 hashes, never in plain text.</li>
          <li>Salary and staff-history sections are hidden without explicit permission.</li>
          <li>Every change is recorded in the audit log with the signed-in user's name.</li>
          <li>Sessions end after 12 hours of inactivity and can be ended from the top bar.</li>
        </ul>
      </div>
    </div>
  );
}

function UserFormModal({
  open,
  existing,
  onClose,
  saveUser,
}: {
  open: boolean;
  existing: User | null;
  onClose: () => void;
  saveUser: (u: User) => void;
}) {
  const { state } = useApp();
  const [draft, setDraft] = useState<User>({
    id: "",
    name: "",
    username: "",
    role: "Supervisor",
    passwordHash: "",
    permissions: ["employees.view", "leave.view", "leave.manage", "roster.manage", "attendance.manage", "reports.view"],
    active: true,
    createdAt: "",
  });
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(
      existing ?? {
        id: uid("u"),
        name: "",
        username: "",
        role: "Supervisor",
        passwordHash: "",
        permissions: ["employees.view", "leave.view", "leave.manage", "roster.manage", "attendance.manage", "reports.view"],
        active: true,
        createdAt: new Date().toISOString(),
      }
    );
    setPassword("");
    setError(null);
  }, [open, existing]);

  const isAdmin = draft.role === "Admin";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? "Manage access" : "Add supervisor"}
      subtitle="Supervisors see only the modules you tick."
      width={600}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={async () => {
              if (!draft.name.trim()) return setError("Enter a name.");
              if (!draft.username.trim()) return setError("Enter a username.");
              if (
                state.settings.users.some(
                  (u) => u.id !== draft.id && u.username.toLowerCase() === draft.username.trim().toLowerCase()
                )
              )
                return setError("That username is already taken.");
              if (!existing && password.length < 6) return setError("Set a password of at least 6 characters.");
              if (existing && password && password.length < 6) return setError("Passwords must be at least 6 characters.");
              const username = draft.username.trim().toLowerCase();
              const passwordHash = password ? await hashPassword(username, password) : draft.passwordHash;
              saveUser({
                ...draft,
                name: draft.name.trim(),
                username,
                passwordHash,
                permissions: isAdmin ? ALL_PERMISSIONS : draft.permissions,
              });
              onClose();
            }}
          >
            Save account
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" required>
          <TextInput value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </Field>
        <Field label="Username" required>
          <TextInput
            value={draft.username}
            onChange={(e) => setDraft({ ...draft, username: e.target.value })}
            autoComplete="off"
          />
        </Field>
        <Field label="Role">
          <Select value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as User["role"] })}>
            <option value="Supervisor">Supervisor (restricted)</option>
            <option value="Admin">Administrator (full access)</option>
          </Select>
        </Field>
        <Field label={existing ? "Reset password (optional)" : "Password"} hint="At least 6 characters.">
          <TextInput
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </Field>
      </div>

      <div className="mt-3">
        <p className="eyebrow mb-2">Permissions</p>
        {isAdmin ? (
          <p className="rounded-lg border border-line bg-paper px-3 py-2 text-[11.5px] text-muted">
            Administrators always have full access to every module, including salary and staff history.
          </p>
        ) : (
          <div className="grid gap-1 sm:grid-cols-2">
            {ALL_PERMISSIONS.map((p) => (
              <label
                key={p}
                className="flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-[11.5px] hover:bg-paper"
              >
                <input
                  type="checkbox"
                  className="mt-0.5 accent-brand"
                  checked={draft.permissions.includes(p as Permission)}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      permissions: e.target.checked
                        ? [...draft.permissions, p as Permission]
                        : draft.permissions.filter((x) => x !== p),
                    })
                  }
                />
                {PERMISSION_LABELS[p]}
              </label>
            ))}
          </div>
        )}
      </div>

      <label className="mt-3 flex cursor-pointer items-center gap-2 text-[12px]">
        <input
          type="checkbox"
          checked={draft.active}
          onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
          className="accent-brand"
        />
        Account enabled
      </label>

      {error ? (
        <p className="mt-3 rounded-lg border border-red/20 bg-red-soft px-3 py-2 text-[12px] text-red">{error}</p>
      ) : null}
    </Modal>
  );
}
