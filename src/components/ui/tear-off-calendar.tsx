"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ChevronsDown, Coffee } from "lucide-react";
import { useApp } from "../../lib/store";
import { activeEmployees, dayInfo } from "../../lib/engine";
import { MONTHS, WEEKDAY_LONG, WEEKDAY_SHORT, addMonths, monthKey, parseISO, todayISO } from "../../lib/date";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/* ------------------------------------------ types ------------------------------------------ */

export interface CalendarDayRow {
  date: string;
  leaves: { id: string; name: string }[];
  offs: { id: string; name: string }[];
  working: number;
}

export interface TearOffCalendarProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onSelect"> {
  /** Month shown on the top sheet, "YYYY-MM" */
  month: string;
  onMonthChange: (month: string) => void;
  /** Selected date, "YYYY-MM-DD" */
  selected?: string | null;
  onSelect?: (date: string) => void;
  /** Colour of the binding strip and the side panel */
  accent?: string;
}

interface DayCell {
  key: string;
  day: number;
  weekday: number;
  inMonth: boolean;
}

interface HolidayRow {
  id: string;
  name: string;
  paid: boolean;
  date: string;
}

/* ----------------------------------------- constants --------------------------------------- */

const STRIP = 30; // height of the binding strip
const TEAR_Y = STRIP + 6; // the perforation: the paper rips along this line
const STUB_H = TEAR_Y - STRIP + 8;

const pad2 = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const dayOfKey = (key: string) => Number(key.slice(8, 10));

function buildMonth(year: number, month: number): DayCell[] {
  const lead = (new Date(year, month, 1).getDay() - 1 + 7) % 7; // Monday first
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(year, month, 1 - lead + i);
    return {
      key: keyOf(date.getFullYear(), date.getMonth(), date.getDate()),
      day: date.getDate(),
      weekday: date.getDay(),
      inMonth: date.getMonth() === month,
    };
  });
}

/* ------------------------------------------- styles ---------------------------------------- */

const STYLES = `
.toc-root{-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
.toc-paper::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .05 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.toc-zone{position:absolute;z-index:8;cursor:grab;touch-action:none}
.toc-perf{position:absolute;left:5px;right:5px;height:2px;z-index:7;pointer-events:none;background-image:radial-gradient(circle,color-mix(in srgb,currentColor 38%,transparent) 0,color-mix(in srgb,currentColor 38%,transparent) .8px,transparent 1.1px);background-size:6px 2px}
.toc-crumb{position:absolute;left:0;top:0;width:var(--s);height:var(--s);border-radius:1px;pointer-events:none;box-shadow:0 1px 1.5px rgba(0,0,0,.4);animation:toc-crumb var(--d) cubic-bezier(.3,.1,.7,1) forwards}
@keyframes toc-crumb{from{transform:translate(var(--x0),var(--y0))}to{transform:translate(var(--x1),var(--y1)) rotate(var(--r));opacity:0}}
.toc-pull svg{animation:toc-bob 1.6s ease-in-out infinite}
@keyframes toc-bob{0%,100%{transform:translateY(-1.5px)}50%{transform:translateY(2px)}}
.toc-enter{animation:toc-sheet-in .4s cubic-bezier(.2,.9,.25,1) both}
@keyframes toc-sheet-in{from{transform:translateY(-12px) scale(1.045) rotate(-1deg);opacity:0}60%{opacity:1}to{transform:none;opacity:1}}

.toc-cell{position:relative;overflow:hidden}
.toc-hit{position:absolute;inset:2px;border:0;padding:0;background:transparent;border-radius:10px;outline:none;cursor:pointer;transition:background-color .2s ease}
.toc-hit:hover{background:color-mix(in srgb,currentColor 7%,transparent)}
.toc-hit:focus-visible{box-shadow:0 0 0 2px var(--toc-accent)}
.toc-day{position:absolute;inset:3px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;pointer-events:none;text-align:center}
.toc-num{font-size:15px;font-weight:500;line-height:1;font-variant-numeric:tabular-nums;letter-spacing:-.01em}

.toc-big{font-weight:700;line-height:.84;letter-spacing:-.055em;font-variant-numeric:tabular-nums;animation:toc-roll .5s cubic-bezier(.2,.9,.3,1) both}
@keyframes toc-roll{from{transform:translateY(22%);opacity:0;filter:blur(6px)}to{transform:none;opacity:1;filter:none}}
.toc-strip-btn{display:grid;place-items:center;width:22px;height:22px;border:0;padding:0;border-radius:999px;background:rgba(255,255,255,.2);color:#fff;font-size:12px;cursor:pointer;outline:none;transition:background-color .2s ease,transform .15s ease}
.toc-strip-btn:hover{background:rgba(255,255,255,.36)}
.toc-strip-btn:active{transform:scale(.9)}
.toc-strip-btn:focus-visible{box-shadow:0 0 0 2px #fff}
.toc-strip-btn:disabled{opacity:.4;cursor:default}
.toc-tick{border:0;padding:3px 0;background:transparent;color:inherit;font:inherit;border-radius:999px;cursor:pointer;outline:none;opacity:.42;transition:opacity .2s ease,background-color .2s ease,color .2s ease}
.toc-tick:hover{opacity:1}
.toc-tick:focus-visible{box-shadow:0 0 0 2px var(--toc-accent);opacity:1}
.toc-tick[aria-current="true"]{opacity:1;font-weight:700;color:var(--toc-accent)}
.toc-tick:disabled{cursor:default}
.toc-side-btn{transition:background-color .2s ease,transform .15s ease;outline:none}
.toc-side-btn:hover{background:rgba(255,255,255,.26)}
.toc-side-btn:active{transform:scale(.96)}
.toc-side-btn:focus-visible{box-shadow:0 0 0 2px #fff}
@media (prefers-reduced-motion: reduce){
  .toc-enter,.toc-pull svg,.toc-big{animation:none !important}
}
`;

/* ------------------------------------------ tearing ---------------------------------------- */

type Side = "r" | "l";
type Pt = [number, number];
type Role = "top" | "under" | "falling";

/** Outline of one sheet: a ragged top edge (where it was ripped off) and straight sides */
function sheetOutline(w: number, h: number, seed: number) {
  let r = Math.abs(seed * 9301 + 49297) % 233280;
  const rand = () => {
    r = (r * 9301 + 49297) % 233280;
    return r / 233280;
  };
  const pts: Pt[] = [];
  for (let x = 0; x < w; x += 3 + rand() * 5) pts.push([x, TEAR_Y + rand() * 4.6]);
  pts.push([w, TEAR_Y + rand() * 4], [w, h], [0, h]);
  return pts;
}

/** The part of an outline to the right (or left) of a vertical line, as a clip-path */
function slab(outline: Pt[], x: number, right: boolean) {
  const out: Pt[] = [];
  const inside = (p: Pt) => (right ? p[0] >= x : p[0] <= x);
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) out.push([x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]);
  }
  return out.length > 2 ? `polygon(${out.map((p) => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(",")})` : "polygon(0 0,0 0,0 0)";
}

interface LayerHandle {
  /** Rips the sheet off by itself */
  tear: (fast?: boolean) => void;
}

interface LayerProps {
  idx: number;
  role: Role;
  /** Drop back onto the pad (the sheet was put back) */
  enter: boolean;
  /** Tug the sheet once to show it can be torn */
  hint: boolean;
  /** A still copy of the sheet: it becomes the part that hangs loose and falls */
  loose: React.ReactNode;
  /** Shape of the paper that stays under the strip when this sheet goes */
  stubShape: string;
  onTorn: (idx: number) => void;
  onFallen: (idx: number) => void;
  children: React.ReactNode;
}

const SheetLayer = React.forwardRef<LayerHandle, LayerProps>(function SheetLayer(
  { idx, role, enter, hint, loose, stubShape, onTorn, onFallen, children },
  ref,
) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const sheet = React.useRef<HTMLDivElement>(null);
  const flapWrap = React.useRef<HTMLDivElement>(null);
  const flap = React.useRef<HTMLDivElement>(null);
  const crease = React.useRef<HTMLSpanElement>(null);
  const tint = React.useRef<HTMLSpanElement>(null);
  const stub = React.useRef<HTMLDivElement>(null);
  const stubPaper = React.useRef<HTMLSpanElement>(null);
  const bits = React.useRef<HTMLDivElement>(null);

  const live = React.useRef({ role, stubShape, onTorn, onFallen });
  live.current = { role, stubShape, onTorn, onFallen };

  const engine = React.useMemo(() => {
    const s = {
      w: 0,
      h: 0,
      mode: "idle" as "idle" | "drag" | "back" | "finish" | "script" | "nudge" | "fall",
      side: "r" as Side,
      t: 0, // how much of the top edge is ripped, 0..1
      th: 0, // swing of the sheet in degrees
      tt: 0,
      hover: 0, // -1 left, 1 right
      hv: 0,
      gx: 0,
      gy: 0,
      px: 0,
      py: 0,
      decided: false,
      crumbAt: 0,
      raf: 0,
      last: 0,
      t0: 0,
      dur: 0,
      calm: false,
      outline: [] as Pt[],
      t0g: 0,
      d1: 30,
      track: [] as Array<[number, number, number]>,
      downX: 0,
      downY: 0,
      fx: 0,
      fy: 0,
      fvx: 0,
      fvy: 0,
      fth: 0,
      fom: 0,
      ft: 0,
    };
    const sign = () => (s.side === "r" ? 1 : -1);
    const pivotX = (t: number) => (s.side === "r" ? s.w * (1 - t) : s.w * t);
    const reach = () => Math.max(150, Math.min(260, Math.hypot(s.w, s.h) * 0.36));

    const begin = (side: Side) => {
      s.side = side;
      s.crumbAt = pivotX(0);
      if (stubPaper.current) stubPaper.current.style.clipPath = live.current.stubShape;
    };
    const crumbs = () => {
      const x = pivotX(s.t);
      const host = bits.current;
      if (Math.abs(x - s.crumbAt) < 24 || !host || s.calm) return;
      s.crumbAt = x;
      for (let i = 0; i < 2; i++) {
        const bit = document.createElement("span");
        bit.className = "toc-crumb bg-white";
        bit.style.cssText = `--s:${(1.6 + Math.random() * 2.8).toFixed(1)}px;--x0:${x.toFixed(1)}px;--y0:${TEAR_Y + 1}px;--x1:${(x + (Math.random() - 0.5) * 54).toFixed(1)}px;--y1:${(TEAR_Y + 34 + Math.random() * 70).toFixed(1)}px;--r:${((Math.random() - 0.5) * 620).toFixed(0)}deg;--d:${(0.5 + Math.random() * 0.5).toFixed(2)}s`;
        bit.addEventListener("animationend", () => bit.remove());
        host.appendChild(bit);
      }
    };
    const apply = () => {
      const fixed = sheet.current;
      const fw = flapWrap.current;
      const fl = flap.current;
      const cr = crease.current;
      const st = stub.current;
      if (!fixed || !fw || !fl || !cr || !st || !s.w || s.mode === "fall") return;
      const ripped = s.t > 0.0005;
      const side: Side = ripped ? s.side : s.hv >= 0 ? "r" : "l";
      const t = Math.max(s.t, Math.abs(s.hv) * 0.05);
      if (t < 0.0005) {
        fixed.style.clipPath = "";
        fw.style.visibility = "hidden";
        st.style.display = "none";
        return;
      }
      const right = side === "r";
      const x = right ? s.w * (1 - t) : s.w * t;
      const angle = ripped ? s.th : s.hv * 3.2;
      const lift = Math.min(1, 0.25 + t * 1.2);
      // the part that is still attached stays where it is
      fixed.style.clipPath = right ? `inset(0 ${(s.w - x).toFixed(1)}px 0 0)` : `inset(0 0 0 ${x.toFixed(1)}px)`;
      // the loose part hangs from the point where the tear has got to
      fw.style.visibility = "visible";
      fw.style.filter = `drop-shadow(${(right ? -5 : 5) * lift}px ${(4 + 9 * lift).toFixed(1)}px ${(5 + 15 * lift).toFixed(1)}px rgba(0,0,0,${(0.14 + 0.2 * lift).toFixed(2)}))`;
      fl.style.clipPath = slab(s.outline, x, right);
      fl.style.transformOrigin = `${x.toFixed(1)}px ${TEAR_Y}px`;
      fl.style.transform = `perspective(1500px) rotate(${angle.toFixed(3)}deg) rotateY(${((right ? -1 : 1) * 9 * lift).toFixed(2)}deg)`;
      if (tint.current) tint.current.style.opacity = (0.05 * lift).toFixed(3);
      cr.style.left = `${(right ? x : x - 54).toFixed(1)}px`;
      cr.style.background = `linear-gradient(to ${right ? "right" : "left"}, rgba(0,0,0,${(0.2 * lift).toFixed(2)}), rgba(0,0,0,0))`;
      if (ripped) {
        st.style.display = "block";
        st.style.clipPath = right ? `inset(-2px 0 -8px ${x.toFixed(1)}px)` : `inset(-2px ${(s.w - x).toFixed(1)}px -8px 0)`;
      } else {
        st.style.display = "none";
      }
    };
    const detach = () => {
      s.t = 1;
      apply();
      // same pose, now turning around the middle of the sheet
      const a = (s.th * Math.PI) / 180;
      const dx = pivotX(1) - s.w / 2;
      const dy = TEAR_Y - s.h / 2;
      s.fx = dx - (dx * Math.cos(a) - dy * Math.sin(a));
      s.fy = dy - (dx * Math.sin(a) + dy * Math.cos(a));
      s.fth = s.th;
      const first = s.track[0];
      const lastSample = s.track[s.track.length - 1];
      const span = first && lastSample ? Math.max(16, lastSample[0] - first[0]) : 0;
      const vx = span ? ((lastSample[1] - first[1]) / span) * 1000 : 0;
      const vy = span ? ((lastSample[2] - first[2]) / span) * 1000 : 0;
      s.fvx = -sign() * 80 + Math.max(-280, Math.min(280, vx * 0.3));
      s.fvy = 30 + Math.max(-120, Math.min(320, vy * 0.3));
      s.fom = sign() * 55;
      s.ft = 0;
      s.mode = "fall";
      if (sheet.current) sheet.current.style.visibility = "hidden";
      if (flap.current) flap.current.style.transformOrigin = "50% 50%";
      if (crease.current) crease.current.style.background = "none";
      live.current.onTorn(idx);
    };
    const frame = (now: number) => {
      const dt = Math.min(0.034, Math.max(0.001, (now - s.last) / 1000));
      s.last = now;
      let again = true;
      if (s.mode === "drag") {
        const d = Math.hypot(s.px - s.gx, s.py - s.gy);
        if (!s.decided && d > 8) {
          s.decided = true;
          begin(s.gx > s.w / 2 ? "r" : "l");
          // the tear first runs up to the hand, then follows it
          const share = Math.min(0.62, (s.side === "r" ? s.w - s.gx : s.gx) / s.w);
          s.t0g = share + 0.06;
          s.d1 = 26 + 70 * share;
        }
        const pull = Math.max(0, d - 8);
        s.tt = s.decided ? Math.min(1, s.t0g * Math.min(1, pull / s.d1) + Math.max(0, pull - s.d1) / reach()) : 0;
        const ox = pivotX(s.tt);
        let dir = ((Math.atan2(s.py - TEAR_Y, s.px - ox) - Math.atan2(s.gy - TEAR_Y, s.gx - ox)) * 180) / Math.PI;
        if (dir > 180) dir -= 360;
        if (dir < -180) dir += 360;
        const want = sign() * Math.min(38, Math.max(4 + 10 * s.tt, sign() * dir * 0.9 + 9 * s.tt));
        const k = Math.min(1, dt * 24);
        s.t += (s.tt - s.t) * k;
        s.th += (want - s.th) * k;
        s.hv += (0 - s.hv) * k;
        crumbs();
        if (s.t > 0.985) detach();
      } else if (s.mode === "back") {
        const k = Math.min(1, dt * 13);
        s.t += (0 - s.t) * k;
        s.th += (0 - s.th) * k;
        s.hv += (s.hover - s.hv) * Math.min(1, dt * 10);
        if (s.t < 0.002 && Math.abs(s.th) < 0.05) {
          s.t = 0;
          s.th = 0;
          s.mode = "idle";
        }
      } else if (s.mode === "finish") {
        s.t = Math.min(1, s.t + dt * (2 + 5.5 * s.t));
        s.th += (sign() * (14 + 12 * s.t) - s.th) * Math.min(1, dt * 12);
        s.hv += (0 - s.hv) * Math.min(1, dt * 20);
        crumbs();
        if (s.t >= 1) detach();
      } else if (s.mode === "script") {
        const p = Math.min(1, (now - s.t0) / s.dur);
        const e = p * p * (3 - 2 * p);
        s.t = e;
        s.th = sign() * (6 + 18 * e) * Math.min(1, p * 4);
        s.hv = 0;
        crumbs();
        if (p >= 1) detach();
      } else if (s.mode === "nudge") {
        const p = Math.min(1, (now - s.t0) / s.dur);
        const e = Math.pow(Math.sin(p * Math.PI), 2);
        s.t = 0.2 * e;
        s.th = sign() * 9 * e;
        if (p >= 1) {
          s.t = 0;
          s.th = 0;
          s.mode = "idle";
        }
      } else if (s.mode === "idle") {
        s.hv += (s.hover - s.hv) * Math.min(1, dt * 10);
        if (Math.abs(s.hover - s.hv) < 0.004) {
          s.hv = s.hover;
          again = false;
        }
      }
      if (s.mode === "fall") {
        s.ft += dt;
        s.fvy += 2500 * dt;
        s.fx += s.fvx * dt;
        s.fy += s.fvy * dt;
        s.fth += s.fom * dt;
        const flutter = Math.sin(s.ft * 11) * 14 * Math.min(1, s.ft * 2.4);
        const el = flap.current;
        if (el) {
          el.style.transform = `perspective(1100px) translate(${s.fx.toFixed(1)}px,${s.fy.toFixed(1)}px) rotate(${s.fth.toFixed(2)}deg) rotateX(${flutter.toFixed(2)}deg)`;
          el.style.opacity = s.ft < 0.44 ? "1" : String(Math.max(0, 1 - (s.ft - 0.44) / 0.4));
        }
        if (s.ft > 0.86) {
          s.raf = 0;
          live.current.onFallen(idx);
          return;
        }
      } else {
        apply();
      }
      s.raf = again ? requestAnimationFrame(frame) : 0;
    };
    const run = () => {
      if (s.raf) return;
      s.last = performance.now();
      s.raf = requestAnimationFrame(frame);
    };
    const reset = () => {
      s.mode = "idle";
      s.t = 0;
      s.th = 0;
      s.hv = 0;
      s.hover = 0;
      if (sheet.current) {
        sheet.current.style.visibility = "";
        sheet.current.style.clipPath = "";
      }
      if (flap.current) {
        flap.current.style.opacity = "";
        flap.current.style.transform = "";
      }
      if (flapWrap.current) flapWrap.current.style.visibility = "hidden";
      if (stub.current) stub.current.style.display = "none";
    };
    return { s, begin, apply, run, reset, reach };
  }, [idx]);

  // size
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const { s } = engine;
    s.calm = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const measure = () => {
      s.w = el.clientWidth;
      s.h = el.clientHeight;
      s.outline = sheetOutline(s.w, s.h, idx);
      engine.apply();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [engine, idx]);

  // role changes
  React.useEffect(() => {
    const { s } = engine;
    if (role === "falling") {
      // the engine starts the fall itself; this only covers a tear without animation
      if (s.mode !== "fall") onFallen(idx);
      return;
    }
    if (s.mode === "fall") engine.reset();
    if (role === "under") {
      s.hover = 0;
      if (s.mode === "drag" || s.mode === "nudge") s.mode = "back";
      engine.run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, engine]);

  // one-time hint
  React.useEffect(() => {
    if (!hint) return;
    const { s } = engine;
    const id = window.setTimeout(() => {
      if (live.current.role !== "top" || s.mode !== "idle" || s.calm || !s.w) return;
      engine.begin("r");
      s.t0 = performance.now();
      s.dur = 1150;
      s.mode = "nudge";
      engine.run();
    }, 1100);
    return () => window.clearTimeout(id);
  }, [hint, engine]);

  React.useImperativeHandle(
    ref,
    () => ({
      tear(fast) {
        const { s } = engine;
        if (live.current.role !== "top" || s.mode === "finish" || s.mode === "script" || s.mode === "fall") return;
        if (s.calm || !s.w) {
          live.current.onTorn(idx);
          return;
        }
        if (s.t < 0.01) engine.begin("r");
        s.track = [];
        s.t0 = performance.now() - (fast ? 0 : s.t * 560);
        s.dur = fast ? 170 : 560;
        s.mode = "script";
        engine.run();
      },
    }),
    [engine, idx],
  );

  const local = (e: React.PointerEvent): [number, number] => {
    const r = wrap.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const press = React.useRef({ id: -1, x: 0, y: 0, lx: 0, ly: 0, dragged: false });
  const onHover = (e: React.PointerEvent<HTMLDivElement>) => {
    const { s } = engine;
    if (s.mode !== "idle" || press.current.id !== -1 || e.pointerType === "touch") return;
    s.hover = local(e)[0] > s.w / 2 ? 1 : -1;
    engine.run();
  };
  const onLeave = () => {
    engine.s.hover = 0;
    engine.run();
  };
  // the sheet can be grabbed anywhere; a plain click still reaches the day under it
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const mode = engine.s.mode;
    press.current.dragged = false;
    if (role !== "top" || mode === "finish" || mode === "script" || mode === "fall" || e.button > 0) return;
    const [lx, ly] = local(e);
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lx, ly, dragged: false };
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { s } = engine;
    const p = press.current;
    if (p.id !== e.pointerId) return;
    if (s.mode !== "drag") {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6 || s.mode === "finish" || s.mode === "script" || s.mode === "fall") return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // scripted pointers cannot be captured; the drag still works
      }
      e.currentTarget.style.cursor = "grabbing";
      p.dragged = true;
      s.gx = p.lx;
      s.gy = p.ly;
      s.track = [[performance.now(), p.lx, p.ly]];
      s.decided = false;
      s.hover = 0;
      s.tt = 0;
      s.mode = "drag";
    }
    [s.px, s.py] = local(e);
    s.track.push([performance.now(), s.px, s.py]);
    if (s.track.length > 6) s.track.shift();
    engine.run();
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const { s } = engine;
    const p = press.current;
    if (p.id !== e.pointerId) return;
    p.id = -1;
    e.currentTarget.style.cursor = "";
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (s.mode !== "drag") {
      // a plain click on a grab zone: hand it to the day underneath
      const target = e.target as HTMLElement;
      if (e.type === "pointerup" && target.classList.contains("toc-zone")) {
        const below = document
          .elementsFromPoint(e.clientX, e.clientY)
          .find((n) => n instanceof HTMLElement && n.dataset.tocDay && wrap.current?.contains(n));
        if (below instanceof HTMLElement) below.click();
      }
      return;
    }
    const first = s.track[0];
    const lastSample = s.track[s.track.length - 1];
    const speed =
      first && lastSample && lastSample[0] > first[0]
        ? Math.hypot(lastSample[1] - first[1], lastSample[2] - first[2]) / (lastSample[0] - first[0])
        : 0;
    const pulled = Math.hypot(s.px - s.gx, s.py - s.gy);
    const enough = s.decided && e.type === "pointerup" && (pulled > Math.min(74, s.d1 + 34) || (speed > 0.7 && pulled > 34));
    s.mode = enough ? "finish" : "back";
    engine.run();
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (!press.current.dragged) return;
    press.current.dragged = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const zone = (className: string, style: React.CSSProperties) => (
    <div className={cn("toc-zone", className)} style={style} onPointerEnter={onHover} onPointerMove={onHover} onPointerLeave={onLeave} />
  );

  return (
    <div
      ref={wrap}
      className="absolute inset-0"
      style={{
        zIndex: role === "falling" ? 40 : role === "top" ? 20 : 10,
        pointerEvents: role === "top" ? undefined : "none",
        touchAction: "pan-y",
      }}
      aria-hidden={role !== "top"}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onClickCapture={onClickCapture}
    >
      <div ref={sheet} className={cn("toc-paper absolute inset-0 bg-white text-ink", enter && "toc-enter")}>
        {children}
        <span aria-hidden className="toc-perf" style={{ top: TEAR_Y - 1 }} />
      </div>
      <div ref={flapWrap} aria-hidden className="pointer-events-none absolute inset-0" style={{ visibility: "hidden" }}>
        <div ref={flap} className="toc-paper absolute inset-0 bg-white text-ink">
          {loose}
          <span className="toc-perf" style={{ top: TEAR_Y - 1 }} />
          <span ref={tint} className="pointer-events-none absolute inset-0" style={{ background: "currentColor", opacity: 0, zIndex: 9 }} />
          <span ref={crease} className="pointer-events-none absolute inset-y-0" style={{ width: 54, zIndex: 9 }} />
        </div>
      </div>
      <div
        ref={stub}
        aria-hidden
        className="pointer-events-none absolute inset-x-0"
        style={{ top: STRIP - 2, height: STUB_H, display: "none", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.3))" }}
      >
        <span ref={stubPaper} className="absolute inset-0 bg-white" />
      </div>
      <div ref={bits} aria-hidden className="pointer-events-none absolute inset-0" />
      {role === "top" && (
        <>
          {zone("inset-x-0 bottom-0", { height: 62 })}
          {zone("left-0", { width: 30, top: TEAR_Y + 44, bottom: 62 })}
          {zone("right-0", { width: 30, top: TEAR_Y + 44, bottom: 62 })}
        </>
      )}
    </div>
  );
});

/* ----------------------------------------- sheet face -------------------------------------- */

interface FaceProps {
  year: number;
  month: number;
  cells: DayCell[];
  rows: Record<string, CalendarDayRow>;
  holidays: Record<string, HolidayRow>;
  todayKey: string;
  selectedKey: string;
  interactive: boolean;
  onDay: (key: string) => void;
  onJump: (month: number) => void;
}

const TONE_CELL: Record<string, string> = {
  red: "bg-cal-red-soft shadow-[inset_0_2px_0_var(--color-cal-red)]",
  green: "bg-cal-green-soft shadow-[inset_0_2px_0_var(--color-cal-green)]",
  blue: "bg-cal-blue-soft shadow-[inset_0_2px_0_var(--color-cal-blue)]",
  yellow: "bg-cal-yellow-soft shadow-[inset_0_2px_0_var(--color-cal-yellow)]",
};

const TONE_NUM: Record<string, string> = {
  red: "text-cal-red font-semibold",
  green: "text-cal-green font-semibold",
  blue: "text-cal-blue font-semibold",
  yellow: "text-cal-yellow font-semibold",
};

const SheetFace = React.memo(function SheetFace({
  year,
  month,
  cells,
  rows,
  holidays,
  todayKey,
  selectedKey,
  interactive,
  onDay,
  onJump,
}: FaceProps) {
  const weekdays = Array.from({ length: 7 }, (_, i) => WEEKDAY_SHORT[(i + 1) % 7]);

  const onGridKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" ? 7 : e.key === "ArrowUp" ? -7 : 0;
    const target = e.target as HTMLElement;
    if (!step || !target.dataset.tocDay) return;
    const days = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-toc-day]"));
    const next = days[days.indexOf(target as HTMLButtonElement) + step];
    if (!next) return;
    e.preventDefault();
    next.focus();
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 flex flex-col px-4 pb-2 min-[760px]:px-5" style={{ paddingTop: TEAR_Y + 12 }}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-serif text-[24px] leading-none tracking-[-0.02em] min-[760px]:text-[27px]">
            {MONTHS[month]} <span className="font-sans text-[19px] font-normal text-muted">{year}</span>
          </h3>
          <span className="hidden text-[10px] font-semibold tracking-[.14em] text-muted uppercase min-[420px]:block">
            Sheet {pad2(month + 1)}/12
          </span>
        </div>

        <div className="mt-2 grid grid-cols-12 text-center text-[10.5px] font-semibold">
          {MONTHS.map((label, i) => (
            <button
              key={label}
              type="button"
              className="toc-tick"
              aria-current={i === month}
              aria-label={`Go to ${label}`}
              disabled={!interactive}
              tabIndex={interactive ? 0 : -1}
              onClick={() => onJump(i)}
            >
              <span className="hidden min-[520px]:inline">{label.slice(0, 3)}</span>
              <span className="min-[520px]:hidden">{label.slice(0, 1)}</span>
            </button>
          ))}
        </div>

        <div className="mt-1.5 grid grid-cols-7 border-t border-line pt-1.5 text-center text-[9.5px] font-bold tracking-[.12em] text-muted uppercase">
          {weekdays.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div
          role="grid"
          aria-label={`${MONTHS[month]} ${year}`}
          className="mt-0.5 grid min-h-0 flex-1 grid-cols-7 grid-rows-6 border-t border-l border-line-soft"
          onKeyDown={onGridKey}
        >
          {cells.map((cell) => {
            const row = cell.inMonth ? rows[cell.key] : undefined;
            const holiday = cell.inMonth ? holidays[cell.key] : undefined;
            const isToday = cell.inMonth && cell.key === todayKey;
            const tone = holiday ? "red" : isToday ? "green" : row?.leaves.length ? "blue" : row?.offs.length ? "yellow" : "";
            const active = cell.inMonth && cell.key === selectedKey;
            const label = [
              `${WEEKDAY_LONG[cell.weekday]}, ${MONTHS[month]} ${cell.day}`,
              holiday ? holiday.name : "",
              row?.leaves.length ? `${row.leaves.length} on leave` : "",
              row?.offs.length ? `${row.offs.length} weekly off` : "",
              row?.working ? `${row.working} on shift` : "",
            ]
              .filter(Boolean)
              .join(". ");
            return (
              <div key={cell.key} className={cn("toc-cell border-r border-b border-line-soft", tone && TONE_CELL[tone])}>
                {cell.inMonth ? (
                  <button
                    type="button"
                    className="toc-hit"
                    data-toc-day={cell.key}
                    disabled={!interactive}
                    tabIndex={interactive ? (active ? 0 : -1) : -1}
                    aria-label={label}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => onDay(cell.key)}
                  />
                ) : null}
                <div className={cn("toc-day", !cell.inMonth && "opacity-25")}>
                  <span className={cn("toc-num", tone ? TONE_NUM[tone] : cell.inMonth ? "text-ink" : "text-muted")}>{cell.day}</span>
                  {holiday ? (
                    <span className="line-clamp-2 max-w-full px-0.5 text-[8px] leading-[1.15] font-semibold text-cal-red sm:text-[9px]">
                      {holiday.name}
                    </span>
                  ) : null}
                  {row && (row.leaves.length || row.offs.length) ? (
                    <span className="flex items-center gap-1 text-[8px] leading-none font-semibold sm:text-[9px]">
                      {row.leaves.length ? <span className="text-cal-blue">{row.leaves.length} leave</span> : null}
                      {row.offs.length ? <span className="text-cal-yellow">{row.offs.length} off</span> : null}
                    </span>
                  ) : null}
                </div>
                {active ? <span className="pointer-events-none absolute inset-1 rounded-[6px] ring-[1.5px] ring-ink/30" /> : null}
              </div>
            );
          })}
        </div>

        <p className="toc-pull pointer-events-none flex h-4 shrink-0 items-end justify-center gap-1.5 text-[9px] font-semibold tracking-[.2em] text-muted uppercase">
          <ChevronsDown size={11} strokeWidth={2.6} /> Pull to tear off
        </p>
      </div>
    </div>
  );
});

/* ------------------------------------------ component -------------------------------------- */

const STUB_SHAPES = [
  "polygon(0 0,100% 0,100% 62%,96% 38%,91% 78%,86% 44%,80% 92%,74% 50%,69% 70%,63% 36%,57% 88%,50% 46%,44% 76%,38% 40%,31% 96%,25% 52%,19% 72%,12% 38%,6% 84%,0 48%)",
  "polygon(4% 0,100% 0,100% 44%,93% 86%,88% 40%,81% 66%,75% 34%,68% 94%,61% 48%,55% 72%,47% 38%,40% 90%,33% 46%,27% 70%,20% 36%,13% 82%,8% 44%,4% 66%)",
  "polygon(0 0,93% 0,93% 58%,87% 36%,82% 82%,76% 46%,70% 68%,64% 34%,58% 92%,52% 44%,45% 74%,39% 38%,32% 86%,26% 48%,20% 70%,14% 36%,7% 88%,0 52%)",
];

export function TearOffCalendar({ month, onMonthChange, selected, onSelect, accent = "#c2562b", className, style, ...props }: TearOffCalendarProps) {
  const { state } = useApp();
  const todayKey = todayISO();

  const [base] = React.useState(() => {
    const d = parseISO(`${month}-01`);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const view = parseISO(`${month}-01`);
  const vy = view.getFullYear();
  const vm = view.getMonth();
  const index = (vy - base.getFullYear()) * 12 + (vm - base.getMonth());

  const [fallers, setFallers] = React.useState<number[]>([]);
  const [entering, setEntering] = React.useState<number | null>(null);
  const handles = React.useRef(new Map<number, LayerHandle>());

  /* the month's real data: holidays, leave and weekly offs per day */
  const data = React.useMemo(() => {
    const cells = buildMonth(vy, vm);
    const emps = activeEmployees(state);
    const rows: Record<string, CalendarDayRow> = {};
    for (const cell of cells) {
      const leaves: CalendarDayRow["leaves"] = [];
      const offs: CalendarDayRow["offs"] = [];
      let working = 0;
      for (const emp of emps) {
        const info = dayInfo(state, emp.id, cell.key);
        if (info.leaves.length) leaves.push({ id: emp.id, name: emp.name });
        else if (info.kind === "Weekly Off") offs.push({ id: emp.id, name: emp.name });
        else if (info.shiftIds.length) working++;
      }
      rows[cell.key] = { date: cell.key, leaves, offs, working };
    }
    const holidays: Record<string, HolidayRow> = {};
    const prefix = `${vy}-${pad2(vm + 1)}`;
    for (const h of state.settings.holidays) {
      if (h.date.startsWith(prefix)) holidays[h.date] = { id: h.id, name: h.name, paid: h.paid, date: h.date };
    }
    return { cells, rows, holidays };
  }, [state, vy, vm]);

  const prefix = `${vy}-${pad2(vm + 1)}`;
  const shownKey = selected && selected.startsWith(prefix) ? selected : todayKey.startsWith(prefix) ? todayKey : `${prefix}-01`;
  const shownDay = dayOfKey(shownKey);
  const shownWeekday = new Date(vy, vm, shownDay).getDay();
  const shownRow = data.rows[shownKey];
  const shownHoliday = data.holidays[shownKey];
  const monthHolidays = Object.values(data.holidays).sort((a, b) => (a.date < b.date ? -1 : 1));

  const goToMonth = (m: number) => {
    const next = new Date(vy, m, 1);
    onMonthChange(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}`);
  };

  const tearOff = React.useCallback(() => {
    handles.current.get(index)?.tear();
  }, [index]);

  const handleTorn = React.useCallback(
    () => {
      setFallers((list) => (list.includes(index) ? list : [...list, index]));
      const next = new Date(vy, vm + 1, 1);
      onMonthChange(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}`);
    },
    [index, vy, vm, onMonthChange],
  );
  const handleFallen = React.useCallback((idx: number) => setFallers((list) => list.filter((i) => i !== idx)), []);

  const putBack = () => {
    const target = index - 1;
    const prev = new Date(vy, vm - 1, 1);
    setFallers((list) => list.filter((i) => i !== target));
    setEntering(target);
    onMonthChange(`${prev.getFullYear()}-${pad2(prev.getMonth() + 1)}`);
    window.setTimeout(() => setEntering(null), 600);
  };

  const layers = Array.from(new Set([...fallers.filter((i) => i < index), index, index + 1]));
  const stubs = Math.min(Math.max(0, index), STUB_SHAPES.length);
  const onTodayView = todayKey.startsWith(prefix);
  const emptyRows: Record<string, CalendarDayRow> = {};

  return (
    <div
      {...props}
      className={cn(
        "toc-root relative mx-auto w-full max-w-[880px] rounded-[30px] border border-line bg-paper-deep p-2.5 text-ink shadow-[0_30px_60px_-40px_rgba(74,42,23,.55)] select-none min-[760px]:p-3",
        className,
      )}
      style={{ "--toc-accent": accent, ...style } as React.CSSProperties}
    >
      <style>{STYLES}</style>
      <div className="grid gap-2.5 min-[760px]:grid-cols-[minmax(0,272px)_minmax(0,1fr)] min-[760px]:gap-3">
        {/* side panel */}
        <aside
          className="relative flex flex-col overflow-hidden rounded-[22px] p-4 text-white min-[760px]:p-5"
          style={{
            background: `linear-gradient(162deg, color-mix(in srgb, ${accent} 78%, #fff) 0%, ${accent} 46%, color-mix(in srgb, ${accent} 74%, #000) 100%)`,
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.28), inset 0 0 0 1px rgba(255,255,255,.08)",
          }}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute -top-24 -right-16 h-60 w-60 rounded-full"
            style={{ background: "radial-gradient(closest-side, rgba(255,255,255,.3), rgba(255,255,255,0))" }}
          />
          <div className="relative flex h-6 items-center justify-between text-[11px] font-semibold tracking-[.16em] text-white/[0.85] uppercase">
            <span>
              {MONTHS[vm].slice(0, 3)} {vy}
            </span>
            {!onTodayView ? (
              <button
                type="button"
                onClick={() => onMonthChange(monthKey(todayKey))}
                className="toc-side-btn rounded-full bg-white/[0.16] px-3 py-1 text-[11px] font-semibold tracking-normal text-white normal-case"
              >
                Today
              </button>
            ) : null}
          </div>

          <div className="relative mt-2 flex items-center gap-4 min-[760px]:mt-3 min-[760px]:flex-col min-[760px]:items-center min-[760px]:gap-0">
            <div key={shownKey} className="toc-big text-[66px] min-[760px]:text-[112px]">
              {shownDay}
            </div>
            <div className="min-w-0 min-[760px]:mt-2 min-[760px]:text-center">
              <p className="truncate text-[15px] font-medium tracking-[.18em] uppercase min-[760px]:text-[16px]">
                {WEEKDAY_LONG[shownWeekday]}
              </p>
              <p className="mt-0.5 text-[11.5px] text-white/75">
                {shownKey === todayKey ? "Today · " : ""}
                {MONTHS[vm]} {vy}
              </p>
            </div>
          </div>

          <div className="relative mt-3 space-y-2 text-[12px] leading-snug min-[760px]:mt-4">
            {shownHoliday ? (
              <div className="flex items-start gap-2 rounded-lg bg-white/[0.16] px-2.5 py-2">
                <Coffee size={13} className="mt-0.5 shrink-0" />
                <span>
                  <strong className="font-semibold">{shownHoliday.name}</strong>
                  <span className="block text-white/75">{shownHoliday.paid ? "Paid public holiday" : "Public holiday"}</span>
                </span>
              </div>
            ) : null}

            <div>
              <p className="text-[10px] font-semibold tracking-[.14em] text-white/60 uppercase">On leave ({shownRow?.leaves.length ?? 0})</p>
              <p className="mt-0.5 text-white/90">
                {shownRow?.leaves.length ? shownRow.leaves.map((l) => l.name).join(", ") : "Nobody on leave"}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-semibold tracking-[.14em] text-white/60 uppercase">Weekly off ({shownRow?.offs.length ?? 0})</p>
              <p className="mt-0.5 text-white/90">
                {shownRow?.offs.length ? shownRow.offs.map((o) => o.name).join(", ") : "Nobody off"}
              </p>
            </div>

            <p className="text-[12px] text-white/85">
              <strong className="text-[13px] font-semibold text-white">{shownRow?.working ?? 0}</strong> staff on shift
            </p>
          </div>

          <div className="relative mt-auto hidden pt-3 min-[760px]:block">
            <p className="text-[12.5px] font-semibold">Holidays this month</p>
            {monthHolidays.length ? (
              <ul className="mt-1 space-y-0.5">
                {monthHolidays.slice(0, 3).map((h) => (
                  <li key={h.id} className="flex items-center gap-2 text-[11.5px] text-white/90">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.25)]" />
                    <span className="w-5 shrink-0 font-semibold tabular-nums">{pad2(dayOfKey(h.date))}</span>
                    <span className="truncate">{h.name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[12px] text-white/70 italic">No public holiday this month.</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect?.(shownKey)}
            className="toc-side-btn relative mt-3 flex w-full items-center justify-between border-b border-white/60 pb-1.5 pt-1 text-left text-[12.5px] font-medium text-white min-[760px]:mt-3"
          >
            See everyone on the {shownDay}
            <ChevronRight size={14} />
          </button>
        </aside>

        {/* pad */}
        <div className="relative pr-1.5 pb-2 min-[760px]:pr-2.5">
          <div className="relative isolate h-[452px] min-[760px]:h-[500px]">
            {[4, 3, 2, 1].map((i) => (
              <span
                key={i}
                aria-hidden
                className="absolute inset-x-0 top-3 bottom-0 rounded-[3px] border border-line bg-white"
                style={{
                  transform: `translate(${i * 1.9}px, ${i * 3}px) rotate(${i % 2 ? 0.22 : -0.16}deg)`,
                  boxShadow: i === 4 ? "0 14px 22px -12px rgba(0,0,0,.4)" : undefined,
                }}
              />
            ))}

            {layers.map((idx) => {
              const m = new Date(base.getFullYear(), base.getMonth() + idx, 1);
              const my = m.getFullYear();
              const mm = m.getMonth();
              const isTop = idx === index;
              const role: Role = idx < index ? "falling" : isTop ? "top" : "under";
              return (
                <SheetLayer
                  key={idx}
                  ref={(h) => {
                    if (h) handles.current.set(idx, h);
                    else handles.current.delete(idx);
                  }}
                  idx={idx}
                  role={role}
                  enter={entering === idx}
                  hint={idx === 0 && isTop}
                  stubShape={STUB_SHAPES[Math.abs(idx) % STUB_SHAPES.length]}
                  loose={
                    <SheetFace
                      year={my}
                      month={mm}
                      cells={buildMonth(my, mm)}
                      rows={emptyRows}
                      holidays={{}}
                      todayKey={todayKey}
                      selectedKey=""
                      interactive={false}
                      onDay={() => undefined}
                      onJump={() => undefined}
                    />
                  }
                  onTorn={handleTorn}
                  onFallen={handleFallen}
                >
                  <SheetFace
                    year={my}
                    month={mm}
                    cells={isTop ? data.cells : buildMonth(my, mm)}
                    rows={isTop ? data.rows : emptyRows}
                    holidays={isTop ? data.holidays : {}}
                    todayKey={todayKey}
                    selectedKey={isTop ? shownKey : ""}
                    interactive={isTop}
                    onDay={(key) => onSelect?.(key)}
                    onJump={goToMonth}
                  />
                </SheetLayer>
              );
            })}

            {/* what is left of the sheets that were torn off */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0"
              style={{ top: STRIP - 2, height: STUB_H, zIndex: 22, filter: "drop-shadow(0 1px 1px rgba(0,0,0,.3))" }}
            >
              {Array.from({ length: stubs }, (_, i) => (
                <span key={i} className="absolute inset-0 bg-white" style={{ clipPath: STUB_SHAPES[i], opacity: 1 - i * 0.12 }} />
              ))}
            </div>

            {/* binding */}
            <div
              className="absolute inset-x-0 top-0 flex items-center justify-between rounded-t-[10px] px-2"
              style={{
                height: STRIP,
                zIndex: 25,
                background: `linear-gradient(180deg, color-mix(in srgb, ${accent} 78%, #fff), ${accent} 55%, color-mix(in srgb, ${accent} 76%, #000))`,
                boxShadow: "inset 0 1px 0 rgba(255,255,255,.4), 0 2px 4px rgba(0,0,0,.22)",
              }}
            >
              <button type="button" className="toc-strip-btn" aria-label="Previous month" title="Previous month" onClick={putBack}>
                <ChevronLeft size={13} strokeWidth={2.8} />
              </button>
              <span aria-hidden className="flex items-center gap-10 min-[760px]:gap-16">
                {[0, 1].map((i) => (
                  <span
                    key={i}
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: "radial-gradient(circle at 35% 30%, #fff, #c9ccd3 45%, #7d818a)", boxShadow: "0 1px 1.5px rgba(0,0,0,.4)" }}
                  />
                ))}
              </span>
              <button type="button" className="toc-strip-btn" aria-label="Tear off this month" title="Tear off this month" onClick={tearOff}>
                <ChevronRight size={13} strokeWidth={2.8} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


export default TearOffCalendar;
