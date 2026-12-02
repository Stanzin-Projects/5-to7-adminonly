import { useMemo, type CSSProperties } from "react";

/* ------------------------------------------------------------------ */
/* Snow                                                               */
/* ------------------------------------------------------------------ */

const FLAKE_COUNT = 32;

type Flake = {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  blur: number;
};

/** Deterministic flakes so they do not jump around on every render. */
export function Snowfall() {
  const flakes = useMemo<Flake[]>(() => {
    let seed = 2412;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    return Array.from({ length: FLAKE_COUNT }, (_, i) => ({
      id: i,
      left: rand() * 100,
      size: 2.5 + rand() * 4.5,
      duration: 11 + rand() * 14,
      delay: -rand() * 24,
      drift: (rand() - 0.5) * 160,
      opacity: 0.45 + rand() * 0.45,
      blur: rand() < 0.22 ? 1.2 : 0,
    }));
  }, []);

  return (
    <div className="christmas-snow no-print" aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.id}
          className={f.id % 3 === 0 ? "snowflake snowflake-hide-sm" : "snowflake"}
          style={
            {
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              filter: f.blur ? `blur(${f.blur}px)` : undefined,
              "--snow-drift": `${f.drift}px`,
              "--snow-opacity": f.opacity,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
