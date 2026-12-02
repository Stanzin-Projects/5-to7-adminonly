import { useEffect, useState } from "react";
import { useApp } from "../lib/store";
import { balanceFor, leaveType } from "../lib/engine";
import { Button, Field, Modal, Select, TextInput, TextArea, Badge } from "./ui";
import type { Employee } from "../types";
import { fmtDays } from "../lib/date";

export function AdjustBalanceModal({
  open,
  onClose,
  employee,
  defaultType,
}: {
  open: boolean;
  onClose: () => void;
  employee: Employee | null;
  defaultType?: string;
}) {
  const { state, adjustBalance } = useApp();
  const [typeId, setTypeId] = useState(defaultType ?? "CL");
  const [days, setDays] = useState("1");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setTypeId(defaultType ?? "CL");
      setDays("1");
      setReason("");
    }
  }, [open, defaultType]);

  if (!employee) return null;
  const current = balanceFor(state, employee.id, typeId);
  const type = leaveType(state, typeId);
  const delta = Number(days);
  const valid = reason.trim().length > 2 && !Number.isNaN(delta) && delta !== 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adjust leave balance"
      subtitle={`${employee.name} · ${employee.code}`}
      width={520}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!valid}
            onClick={() => {
              adjustBalance({ employeeId: employee.id, typeId, days: delta, reason: reason.trim() });
              onClose();
            }}
          >
            Save adjustment
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Leave type">
          <Select value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {state.settings.leaveTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code} — {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Days" hint="Use a negative number to deduct.">
          <TextInput type="number" step="0.5" value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-paper/60 px-3 py-2 text-[12px]">
        <span className="text-muted">Current balance</span>
        <Badge tone={current.balance > 0 ? "green" : "amber"}>
          {fmtDays(current.balance)} {type?.code ?? ""}
        </Badge>
        <span className="text-muted">→ after adjustment</span>
        <Badge tone={current.balance + (Number.isNaN(delta) ? 0 : delta) >= 0 ? "green" : "red"}>
          {fmtDays(current.balance + (Number.isNaN(delta) ? 0 : delta))} {type?.code ?? ""}
        </Badge>
      </div>

      <Field label="Reason for adjustment" className="mt-3" required hint="Stored in the transaction history and audit log.">
        <TextArea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Carry-forward from last year, or correction for a mis-recorded leave"
        />
      </Field>
    </Modal>
  );
}
