import type { AQICategory } from '../../../types/aqi';
import { getOrbAtmosphere } from './o2Types';

export function O2AtmosphericOrb({
  aqi,
  category,
  compact = false,
}: {
  aqi?: number | null;
  category: AQICategory;
  compact?: boolean;
}) {
  const atmo = getOrbAtmosphere(category);
  const progress =
    aqi !== null && aqi !== undefined && Number.isFinite(aqi)
      ? Math.min(1, Math.max(0.06, aqi / 500))
      : 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  if (compact) {
    return (
      <div aria-hidden="true" className="relative flex h-11 w-11 shrink-0 items-center justify-center">
        <div
          className={`absolute inset-0 rounded-full bg-gradient-to-tr ${atmo.glow} blur-md motion-safe:animate-pulse`}
        />
        <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/40 bg-[#08162b] shadow-inner shadow-cyan-400/20">
          <span className="font-display text-xs font-extrabold tracking-tight text-cyan-300">
            O<sub className="text-[9px]">2</sub>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-44 w-44 shrink-0 items-center justify-center sm:h-48 sm:w-48">
      <div
        aria-hidden="true"
        className={`absolute inset-2 rounded-full bg-gradient-to-tr ${atmo.glow} blur-2xl motion-safe:animate-pulse`}
      />

      <svg
        viewBox="0 0 140 140"
        fill="none"
        className="relative h-full w-full"
        role="img"
        aria-label={
          aqi !== null && aqi !== undefined
            ? `O2 atmospheric gauge showing AQI ${aqi}, ${category}`
            : 'O2 atmospheric orb'
        }
      >
        <circle
          cx="70"
          cy="70"
          r="64"
          stroke="rgba(34, 211, 238, 0.18)"
          strokeWidth="1"
          strokeDasharray="3 6"
        />
        <circle cx="116" cy="28" r="2.5" fill="#22d3ee" opacity="0.85" />
        <circle cx="24" cy="108" r="2" fill="#2dd4bf" opacity="0.75" />
        <circle cx="122" cy="96" r="1.5" fill="#e2e8f0" opacity="0.6" />

        <circle
          cx="70"
          cy="70"
          r={radius}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="6"
        />
        {aqi !== null && aqi !== undefined && (
          <circle
            cx="70"
            cy="70"
            r={radius}
            stroke={atmo.ring}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 70 70)"
            className="transition-all duration-700 ease-out"
          />
        )}

        <circle
          cx="70"
          cy="70"
          r="42"
          fill="rgba(8, 22, 43, 0.85)"
          stroke="rgba(34, 211, 238, 0.28)"
          strokeWidth="1.2"
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        {aqi !== undefined ? (
          <>
            <span className="text-[10px] font-bold tracking-widest text-cyan-300/80 uppercase">
              AQI
            </span>
            <span className="mt-0.5 font-mono text-4xl leading-none font-extrabold text-white tabular-nums">
              {aqi ?? '—'}
            </span>
            <span
              className={`mt-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${atmo.badge}`}
            >
              {category}
            </span>
          </>
        ) : (
          <span className="font-display text-3xl font-extrabold tracking-tight text-cyan-300">
            O<sub className="text-lg text-teal-200">2</sub>
          </span>
        )}
      </div>
    </div>
  );
}
