import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import type { ToastPayload, ToastTone } from "../lib/toast";

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* Buttons                                                            */
/* ------------------------------------------------------------------ */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "brand" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: React.ReactNode;
};

export function Button({ variant = "secondary", size = "md", className, icon, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cn("btn", `btn-${variant}`, size === "sm" && "btn-sm", className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn("btn btn-icon", className)} {...rest}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Layout blocks                                                      */
/* ------------------------------------------------------------------ */

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("card", className)}>{children}</div>;
}

export function CardHead({
  title,
  subtitle,
  action,
  icon,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card-h">
      <div className="flex min-w-0 items-start gap-2.5">
        {icon ? <div className="mt-0.5 text-muted">{icon}</div> : null}
        <div className="min-w-0">
          <h3 className="text-[15px] leading-tight font-semibold text-ink">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-[13px] text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badges & status                                                    */
/* ------------------------------------------------------------------ */

export type Tone = "gray" | "green" | "amber" | "red" | "blue" | "violet" | "brand";

export const TONE_BADGE: Record<string, string> = {
  gray: "badge-gray",
  green: "badge-green",
  amber: "badge-amber",
  red: "badge-red",
  blue: "badge-blue",
  violet: "badge-violet",
  brand: "badge-brand",
};

export const TONE_SOFT: Record<string, string> = {
  brand: "border-brand/25 bg-brand-soft text-brand-deep",
  blue: "border-blue/20 bg-blue-soft text-blue",
  violet: "border-violet/20 bg-violet-soft text-violet",
  green: "border-green/20 bg-green-soft text-green",
  amber: "border-amber/25 bg-amber-soft text-amber",
  gray: "border-line bg-slate-soft text-ink-soft",
  red: "border-red/20 bg-red-soft text-red",
  slate: "border-line bg-slate-soft text-ink-soft",
};

export function Badge({
  tone = "gray",
  children,
  className,
  dot,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
  dot?: string;
}) {
  return (
    <span className={cn("badge", TONE_BADGE[tone], className)}>
      {dot ? <span className={cn("dot", dot)} /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, Tone> = {
    Active: "green",
    Inactive: "amber",
    Terminated: "red",
    Approved: "green",
    Pending: "amber",
    Rejected: "red",
    Cancelled: "gray",
    Present: "green",
    Absent: "red",
    "Half Day": "amber",
    Leave: "blue",
    "Weekly Off": "gray",
    Holiday: "violet",
    Positive: "green",
    Neutral: "gray",
    Serious: "red",
  };
  return <Badge tone={map[status] ?? "gray"}>{status}</Badge>;
}

/* ------------------------------------------------------------------ */
/* Form controls                                                      */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  hint,
  children,
  className,
  required,
}: {
  label?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={cn("block", className)}>
      {label ? (
        <span className="label">
          {label}
          {required ? <span className="text-brand"> *</span> : null}
        </span>
      ) : null}
      {children}
      {hint ? <span className="hint block">{hint}</span> : null}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn("input", props.className)} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn("textarea", props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn("select", props.className)} />;
}

/* ------------------------------------------------------------------ */
/* Avatar                                                             */
/* ------------------------------------------------------------------ */

export function Avatar({
  name,
  photo,
  size = 32,
  className,
}: {
  name: string;
  photo?: string | null;
  size?: number;
  className?: string;
}) {
  const label = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
  return (
    <span
      className={cn("avatar", className)}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }}
    >
      {photo ? (
        <img src={photo} alt={name} className="h-full w-full object-cover" />
      ) : (
        label
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Stat card                                                          */
/* ------------------------------------------------------------------ */

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "gray",
  onClick,
  emphasis,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: Tone;
  onClick?: () => void;
  emphasis?: boolean;
}) {
  const toneBg: Record<Tone, string> = {
    gray: "bg-slate-soft text-ink-soft",
    green: "bg-green-soft text-green",
    amber: "bg-amber-soft text-amber",
    red: "bg-red-soft text-red",
    blue: "bg-blue-soft text-blue",
    violet: "bg-violet-soft text-violet",
    brand: "bg-brand-soft text-brand-deep",
  };
  return (
    <div
      onClick={onClick}
      className={cn(
        "card flex flex-col gap-2 p-3.5 transition sm:p-4",
        onClick && "cursor-pointer hover:-translate-y-0.5 hover:border-ink/20",
        emphasis && "border-ink/15 bg-ink text-paper"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("text-[11.5px] font-semibold tracking-wide uppercase", emphasis ? "text-paper/55" : "text-muted")}>
          {label}
        </p>
        {icon ? (
          <span className={cn("flex h-6 w-6 items-center justify-center rounded-md", emphasis ? "bg-white/10 text-paper/80" : toneBg[tone])}>
            {icon}
          </span>
        ) : null}
      </div>
      <p className={cn("font-serif text-[30px] leading-none", emphasis ? "text-paper" : "text-ink")}>{value}</p>
      {hint ? <p className={cn("text-[11.5px] leading-snug", emphasis ? "text-paper/60" : "text-muted")}>{hint}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs / segmented control                                           */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("seg", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn("seg-btn", value === o.value && "seg-btn-active")}
        >
          {o.label}
          {o.count !== undefined ? <span className="ml-1 text-[10px] opacity-60">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="no-print flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            "-mb-px cursor-pointer border-b-2 px-3.5 py-2.5 text-[13.5px] font-semibold whitespace-nowrap transition",
            value === t.value
              ? "border-brand text-ink"
              : "border-transparent text-muted hover:border-line hover:text-ink-soft"
          )}
        >
          {t.label}
          {t.count !== undefined ? (
            <span className="ml-1.5 rounded-full bg-paper-deep px-1.5 py-0.5 text-[10px] text-ink-soft">{t.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                              */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 640,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2 className="font-serif text-[19px] leading-tight text-ink">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-[12px] text-muted">{subtitle}</p> : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X size={15} />
          </IconButton>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                        */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      {icon ? <div className="mb-1 text-muted/70">{icon}</div> : null}
      <p className="text-[13px] font-semibold text-ink">{title}</p>
      {body ? <p className="max-w-sm text-[12px] text-muted">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Progress                                                           */
/* ------------------------------------------------------------------ */

export function Bar({ value, max, tone = "brand" }: { value: number; max: number; tone?: Tone }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const colors: Record<Tone, string> = {
    gray: "bg-ink/25",
    green: "bg-green",
    amber: "bg-amber",
    red: "bg-red",
    blue: "bg-blue",
    violet: "bg-violet",
    brand: "bg-brand",
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-deep">
      <div className={cn("h-full rounded-full transition-all", colors[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toaster                                                            */
/* ------------------------------------------------------------------ */

const TOAST_TONE: Record<ToastTone, { cls: string; icon: React.ReactNode }> = {
  success: { cls: "border-green/25 bg-white text-ink", icon: <CheckCircle2 size={15} className="text-green" /> },
  error: { cls: "border-red/25 bg-white text-ink", icon: <AlertTriangle size={15} className="text-red" /> },
  info: { cls: "border-blue/25 bg-white text-ink", icon: <Info size={15} className="text-blue" /> },
};

export function Toaster() {
  const [items, setItems] = useState<ToastPayload[]>([]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<ToastPayload>).detail;
      setItems((prev) => [...prev.slice(-2), detail]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((i) => i.id !== detail.id));
      }, 3600);
    };
    window.addEventListener("5to7:toast", handler);
    return () => window.removeEventListener("5to7:toast", handler);
  }, []);

  return createPortal(
    <div className="no-print pointer-events-none fixed right-3 bottom-3 z-[80] flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 sm:right-5 sm:bottom-5">
      {items.map((item) => {
        const tone = TOAST_TONE[item.tone];
        return (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[12.5px] shadow-lg",
              tone.cls
            )}
            style={{ animation: "toastIn 0.18s ease-out" }}
          >
            <span className="mt-0.5">{tone.icon}</span>
            <span className="flex-1 leading-snug">{item.message}</span>
          </div>
        );
      })}
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* Confirm dialog                                                     */
/* ------------------------------------------------------------------ */

interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel?: string;
  tone?: "danger" | "brand";
}

const ConfirmContext = createContext<(opts: ConfirmOptions) => Promise<boolean>>(async () => false);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<{ opts: ConfirmOptions; resolve: (v: boolean) => void } | null>(null);

  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setPending({ opts, resolve });
      }),
    []
  );

  const close = (value: boolean) => {
    pending?.resolve(value);
    setPending(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!pending}
        onClose={() => close(false)}
        title={pending?.opts.title ?? ""}
        subtitle={pending?.opts.body}
        width={440}
        footer={
          <>
            <Button onClick={() => close(false)}>Cancel</Button>
            <Button
              variant={pending?.opts.tone === "danger" ? "danger" : "brand"}
              onClick={() => close(true)}
            >
              {pending?.opts.confirmLabel ?? "Confirm"}
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-ink-soft">
          This action is recorded in the audit log and can be reviewed later.
        </p>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmContext);
}

/* ------------------------------------------------------------------ */
/* Misc                                                               */
/* ------------------------------------------------------------------ */

export function formatMoney(value: number, currency = "₹"): string {
  return `${currency}${value.toLocaleString("en-IN")}`;
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow mb-2">{children}</p>;
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-line-soft", className)} />;
}
