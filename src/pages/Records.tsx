import { useEffect, useMemo, useState, type ComponentType } from "react";
import {
  Award,
  BookUser,
  FileText,
  GraduationCap,
  Lock,
  MessageSquareWarning,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useApp } from "../lib/store";
import { fmtDate, todayISO } from "../lib/date";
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
  useConfirm,
} from "../components/ui";
import type { RecordKind, StaffRecord } from "../types";
import { uid } from "../lib/id";

const KINDS: RecordKind[] = [
  "Training",
  "Performance Review",
  "Appreciation",
  "Warning",
  "Disciplinary",
  "Attendance Issue",
  "Note",
  "Document",
];

const KIND_ICON: Record<RecordKind, ComponentType<{ size?: number | string }>> = {
  Training: GraduationCap,
  "Performance Review": TrendingUp,
  Appreciation: Award,
  Warning: ShieldAlert,
  Disciplinary: MessageSquareWarning,
  "Attendance Issue": ShieldAlert,
  Note: Star,
  Document: FileText,
};

export default function Records() {
  const { state, saveRecord, deleteRecord } = useApp();
  const confirm = useConfirm();
  const [emp, setEmp] = useState("all");
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StaffRecord | null>(null);

  const employees = state.employees.filter((e) => !e.archived);
  const list = useMemo(
    () =>
      state.records
        .filter((r) => (emp === "all" ? true : r.employeeId === emp))
        .filter((r) => (kind === "all" ? true : r.kind === kind))
        .filter((r) =>
          q.trim()
            ? `${r.title} ${r.detail} ${r.kind} ${state.employees.find((e) => e.id === r.employeeId)?.name ?? ""}`
                .toLowerCase()
                .includes(q.trim().toLowerCase())
            : true
        )
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [state.records, state.employees, emp, kind, q]
  );

  const warnings = state.records.filter((r) => r.severity === "Serious").length;
  const positive = state.records.filter((r) => r.severity === "Positive").length;

  return (
    <div>
      <PageHeader
        title="Staff notes"
        subtitle="Training, reviews, warnings and documents. Managers only."
        actions={
          <Button
            variant="primary"
            icon={<Plus size={14} />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Add record
          </Button>
        }
      />

      <div className="mb-3 flex items-start gap-2 rounded-xl border border-line bg-white px-3.5 py-2 text-[11.5px] text-muted">
        <Lock size={13} className="mt-0.5 shrink-0" />
        Confidential: this section is restricted to accounts with staff-history permission and every change is written
        to the audit log.
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Records on file" value={state.records.length} tone="gray" icon={<BookUser size={13} />} />
        <StatCard label="Appreciation & positive" value={positive} tone="green" icon={<Award size={13} />} />
        <StatCard label="Warnings & disciplinary" value={warnings} tone="red" icon={<ShieldAlert size={13} />} />
        <StatCard
          label="Documents recorded"
          value={state.records.filter((r) => r.kind === "Document").length}
          tone="blue"
          icon={<FileText size={13} />}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[180px] flex-1">
            <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
            <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search records…" className="pl-8" />
          </div>
          <Select value={emp} onChange={(e) => setEmp(e.target.value)} className="sm:w-auto">
            <option value="all">All employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
          <Select value={kind} onChange={(e) => setKind(e.target.value)} className="sm:w-auto">
            <option value="all">All record types</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
          <span className="text-[11.5px] text-muted">{list.length} records</span>
        </div>

        {list.length === 0 ? (
          <EmptyState
            icon={<BookUser size={22} />}
            title="No records yet"
            body="Log training progress, performance reviews, appreciation and warnings so the history stays in one place."
            action={
              <Button variant="primary" icon={<Plus size={14} />} onClick={() => setFormOpen(true)}>
                Add record
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-line-soft">
            {list.map((r) => {
              const employee = state.employees.find((e) => e.id === r.employeeId);
              const Icon = KIND_ICON[r.kind] ?? Star;
              return (
                <div key={r.id} className="flex gap-3 px-4 py-3">
                  <div
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                      r.severity === "Serious"
                        ? "border-red/20 bg-red-soft text-red"
                        : r.severity === "Positive"
                          ? "border-green/20 bg-green-soft text-green"
                          : "border-line bg-paper text-ink-soft"
                    )}
                  >
                    <Icon size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[12.5px] font-semibold text-ink">{r.title}</p>
                      <Badge tone="gray">{r.kind}</Badge>
                      <StatusBadge status={r.severity} />
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                      <Avatar name={employee?.name ?? "?"} photo={employee?.photo} size={16} />
                      <span className="font-medium text-ink-soft">{employee?.name ?? "Unknown"}</span>
                      <span>·</span>
                      <span>{fmtDate(r.date)}</span>
                      {r.documentName ? (
                        <>
                          <span>·</span>
                          <span className="flex items-center gap-1 text-blue">
                            <FileText size={11} /> {r.documentName}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">{r.detail}</p>
                    <p className="mt-1 text-[10px] text-muted">
                      Recorded by {r.createdBy} on {new Date(r.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-start gap-1">
                    <IconButton
                      label="Edit record"
                      onClick={() => {
                        setEditing(r);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil size={12} />
                    </IconButton>
                    <IconButton
                      label="Delete record"
                      onClick={async () => {
                        const ok = await confirm({
                          title: "Delete this record?",
                          body: `${r.title} will be removed from the staff history. The deletion itself stays in the audit log.`,
                          confirmLabel: "Delete",
                          tone: "danger",
                        });
                        if (ok) deleteRecord(r.id);
                      }}
                    >
                      <Trash2 size={12} />
                    </IconButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <RecordForm
        open={formOpen}
        record={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSave={saveRecord}
        employees={employees}
      />
    </div>
  );
}

function RecordForm({
  open,
  record,
  onClose,
  onSave,
  employees,
}: {
  open: boolean;
  record: StaffRecord | null;
  onClose: () => void;
  onSave: (r: StaffRecord) => void;
  employees: { id: string; name: string }[];
}) {
  const { user } = useApp();
  const [draft, setDraft] = useState<StaffRecord>({
    id: "",
    employeeId: "",
    kind: "Training",
    title: "",
    date: todayISO(),
    detail: "",
    severity: "Neutral",
    documentName: "",
    createdAt: "",
    createdBy: "",
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(
      record ?? {
        id: uid("sr"),
        employeeId: employees[0]?.id ?? "",
        kind: "Training",
        title: "",
        date: todayISO(),
        detail: "",
        severity: "Neutral",
        documentName: "",
        createdAt: new Date().toISOString(),
        createdBy: user?.name ?? "Management",
      }
    );
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record?.id]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={record ? "Edit staff record" : "Add staff record"}
      subtitle="Visible to authorised management only."
      width={620}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (!draft.employeeId) return setError("Select an employee.");
              if (draft.title.trim().length < 3) return setError("Give the record a short title.");
              if (draft.detail.trim().length < 3) return setError("Add the details of what happened.");
              onSave({ ...draft, title: draft.title.trim(), detail: draft.detail.trim() });
              onClose();
            }}
          >
            Save record
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Employee" required>
          <Select value={draft.employeeId} onChange={(e) => setDraft({ ...draft, employeeId: e.target.value })}>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Record type">
          <Select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as RecordKind })}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Title" required className="sm:col-span-2">
          <TextInput
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="e.g. Food safety refresher completed"
          />
        </Field>
        <Field label="Date">
          <TextInput type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </Field>
        <Field label="Tone">
          <Select
            value={draft.severity}
            onChange={(e) => setDraft({ ...draft, severity: e.target.value as StaffRecord["severity"] })}
          >
            <option value="Positive">Positive</option>
            <option value="Neutral">Neutral</option>
            <option value="Serious">Serious</option>
          </Select>
        </Field>
        <Field label="Details" required className="sm:col-span-2">
          <TextArea
            rows={4}
            value={draft.detail}
            onChange={(e) => setDraft({ ...draft, detail: e.target.value })}
            placeholder="What happened, what was discussed, and what the next step is."
          />
        </Field>
        <div className="sm:col-span-2">
          <SectionLabel>Document record</SectionLabel>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Document name" hint="Reference only — keep the signed file in the employee folder.">
              <TextInput
                value={draft.documentName ?? ""}
                onChange={(e) => setDraft({ ...draft, documentName: e.target.value })}
                placeholder="e.g. appointment-letter.pdf"
              />
            </Field>
            <Field label="Attach reference">
              <input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setDraft({ ...draft, documentName: file.name, kind: "Document" });
                }}
                className="w-full text-[11px] text-muted file:mr-2 file:cursor-pointer file:rounded-md file:border file:border-line file:bg-white file:px-2 file:py-1.5 file:text-[11px] file:font-semibold file:text-ink-soft"
              />
            </Field>
          </div>
        </div>
      </div>
      {error ? (
        <p className="mt-3 rounded-lg border border-red/20 bg-red-soft px-3 py-2 text-[12px] text-red">{error}</p>
      ) : null}
    </Modal>
  );
}
