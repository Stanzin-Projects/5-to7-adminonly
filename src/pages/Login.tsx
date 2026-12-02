import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Lock, Loader2, ShieldCheck } from "lucide-react";
import { useApp } from "../lib/store";
import { Button, TextInput, cn } from "../components/ui";

const SEED_ADMIN_HASH = "343b2c1f20ca25417b558c1ab4bfad58e1ff7a5ea512c94da412464cfb41b4ff";

export default function Login() {
  const { state, login } = useApp();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const admin = state.settings.users.find((u) => u.username === "admin");
  const usingDefaultPassword = admin?.passwordHash === SEED_ADMIN_HASH;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await login(username, password);
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1.05fr_0.95fr]">
      <div className="brand-hero relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-amber/10 blur-3xl" />

        <div className="relative">
          <div className="inline-flex items-center gap-3 rounded-xl bg-white p-2 pr-4">
            <img src="/brand/logo.webp" alt="5to7" className="h-12 w-12 rounded-lg object-cover" />
            <div>
              <p className="font-serif text-[19px] leading-none text-ink">5to7</p>
              <p className="mt-0.5 text-[10px] tracking-[0.14em] text-muted uppercase">Time to be free</p>
            </div>
          </div>
        </div>

        <div className="relative max-w-md">
          <p className="eyebrow text-paper/40">Workforce management console</p>
          <h1 className="mt-3 font-serif text-[38px] leading-[1.1] text-paper xl:text-[44px]">
            Every shift,
            <br />
            every leave,
            <br />
            <span className="text-brand">one place.</span>
          </h1>
          <p className="mt-4 text-[13px] leading-relaxed text-paper/55">
            Roster the floor, approve leave, track attendance and keep every staff record — built for the
            5to7 India team and managed entirely from here.
          </p>
          <div className="mt-7 grid grid-cols-2 gap-2.5 text-[12px] text-paper/60">
            {[
              "Daily roster & shifts",
              "Leave balances & approvals",
              "Attendance with audit trail",
              "Weekly offs without gaps",
              "Staff history & documents",
              "Excel & PDF reporting",
            ].map((f) => (
              <div key={f} className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-brand" />
                {f}
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-[11px] text-paper/35">
          <ShieldCheck size={13} />
          Management access only · No employee-facing portal
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[380px]">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <img src="/brand/logo.webp" alt="5to7" className="h-12 w-12 rounded-lg border border-line object-cover" />
            <div>
              <p className="font-serif text-[19px] leading-none">5to7</p>
              <p className="mt-0.5 text-[10px] tracking-[0.14em] text-muted uppercase">Time to be free</p>
            </div>
          </div>

          <p className="eyebrow">Workforce console</p>
          <h2 className="mt-1 font-serif text-[28px] leading-tight">Management sign in</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Sign in with the administrator account to manage the 5to7 team.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-3.5">
            <label className="block">
              <span className="label">Username</span>
              <TextInput
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                placeholder="admin"
                required
              />
            </label>

            <label className="block">
              <span className="label">Password</span>
              <div className="relative">
                <TextInput
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-muted hover:text-ink"
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {error ? (
              <div className="rounded-lg border border-red/20 bg-red-soft px-3 py-2 text-[12px] text-red">{error}</div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              className={cn("w-full py-2.5", busy && "opacity-70")}
              disabled={busy}
              icon={busy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={14} />}
            >
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          {usingDefaultPassword ? (
            <div className="mt-5 rounded-xl border border-line bg-white p-3">
              <p className="text-[11px] font-semibold text-ink-soft">First time here?</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                Sign in with <span className="font-mono text-ink">admin</span> /{" "}
                <span className="font-mono text-ink">5to7admin</span>, then change the password in
                Settings → Access &amp; security.
              </p>
            </div>
          ) : null}

          <p className="mt-6 text-[10.5px] leading-relaxed text-muted">
            This console stores workforce data on this device. Keep a backup from Settings before moving to
            another computer.
          </p>
        </div>
      </div>
    </div>
  );
}
