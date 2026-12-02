import { ArrowRight, Info } from "lucide-react";
import { Button, Modal } from "./ui";
import type { RouteId } from "../routes";

const STEPS: { title: string; body: string; route: RouteId; go: string }[] = [
  {
    title: "Add your staff",
    body: "Open Staff and press “Add employee”. Fill in the name, phone number, joining date and job title. You do this once for each person.",
    route: "employees",
    go: "Open Staff",
  },
  {
    title: "See the month at a glance",
    body: "Open Calendar to see every date, public holiday, leave and weekly off in one grid. Tap a date for the detail.",
    route: "calendar",
    go: "Open Calendar",
  },
  {
    title: "Plan the week",
    body: "Open Shifts, pick the week, and choose a shift for each person. Press “Publish” when the week is ready.",
    route: "roster",
    go: "Open Shifts",
  },
  {
    title: "Record leave when someone asks",
    body: "Open Leave and press “Record leave request”. Choose the person and the dates, then approve or reject it.",
    route: "leave",
    go: "Open Leave",
  },
  {
    title: "Mark attendance every day",
    body: "Open Attendance and record who came in, who was late and who did not come.",
    route: "attendance",
    go: "Open Attendance",
  },
  {
    title: "Set everyone's weekly off",
    body: "Open Weekly offs to give each person their rest day, and check that no day is left short of staff.",
    route: "weeklyoffs",
    go: "Open Weekly offs",
  },
  {
    title: "Check reports at month end",
    body: "Open Reports, pick the report you need, then download it as Excel or PDF.",
    route: "reports",
    go: "Open Reports",
  },
];

export function HelpModal({
  open,
  onClose,
  navigate,
}: {
  open: boolean;
  onClose: () => void;
  navigate: (r: RouteId) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="How this works"
      subtitle="Six things you do here. Everything saves by itself."
      width={620}
      footer={<Button variant="primary" onClick={onClose}>Got it</Button>}
    >
      <ol className="space-y-2.5">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-3 rounded-xl border border-line bg-paper/40 p-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-bold text-paper">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-ink">{step.title}</p>
              <p className="mt-0.5 text-[12.5px] leading-snug text-ink-soft">{step.body}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(step.route);
                }}
                className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-brand hover:underline"
              >
                {step.go} <ArrowRight size={12} />
              </button>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-4 rounded-xl border border-blue/20 bg-blue-soft p-3">
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-blue">
          <Info size={14} /> Good to know
        </p>
        <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug text-ink-soft">
          <li>• Everything you type is saved on this computer automatically.</li>
          <li>• Green means fine, amber means have a look, red means fix it today.</li>
          <li>• Salaries are only shown to accounts allowed to see them.</li>
          <li>• Settings holds the rules — leave days, shift timings, holidays, access.</li>
        </ul>
      </div>
    </Modal>
  );
}
