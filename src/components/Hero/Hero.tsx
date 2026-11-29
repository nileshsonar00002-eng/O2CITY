import { Sparkles } from 'lucide-react';
import type { LocationStatus } from '../../hooks/useLocation';
import type { AQIResponseMeta } from '../../types/aqi';
import type { StationWithAQI } from '../../types/station';
import { AQIMap } from '../AQIMap/AQIMap';
import { FloatingAQICard } from '../AQIStatus/FloatingAQICard';

interface HeroProps {
  stations: readonly StationWithAQI[];
  meta: AQIResponseMeta;
  isLoading: boolean;
  locationStatus: LocationStatus;
  selectedStation: StationWithAQI | null;
  distanceKm: number | null;
  onUseMyLocation: () => void;
  onSelectStation: (station: StationWithAQI) => void;
  onOpenO2?: () => void;
}

export function Hero({
  stations,
  meta,
  isLoading,
  locationStatus,
  selectedStation,
  distanceKm,
  onUseMyLocation,
  onSelectStation,
  onOpenO2,
}: HeroProps) {
  return (
    <section className="relative bg-transparent pb-12">
      {/* Top Hero Headline near Navbar with minimal atmospheric illustration */}
      <div className="relative mx-auto max-w-7xl overflow-hidden px-4 pt-6 pb-4 sm:px-6 lg:px-8">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 120"
          fill="none"
          className="pointer-events-none absolute top-0 right-2 h-28 w-[340px] opacity-65 sm:w-[460px]"
        >
          <path
            d="M40 72C140 36 250 96 365 54C440 26 520 44 585 24"
            stroke="#10B981"
            strokeOpacity="0.22"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M110 92C215 62 315 105 435 72C495 56 545 64 590 50"
            stroke="#06B6D4"
            strokeOpacity="0.2"
            strokeWidth="1.2"
            strokeDasharray="4 6"
            strokeLinecap="round"
          />
          <path
            d="M476 34C488 18 510 18 518 33C505 42 487 42 476 34Z"
            fill="#10B981"
            fillOpacity="0.14"
          />
          <circle cx="290" cy="48" r="2.2" fill="#10B981" fillOpacity="0.3" />
          <circle cx="402" cy="70" r="2" fill="#06B6D4" fillOpacity="0.28" />
          <circle cx="536" cy="48" r="2.5" fill="#14B8A6" fillOpacity="0.25" />
        </svg>

        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-slate-900 sm:text-[2.15rem] sm:leading-tight">
              How&apos;s the air{' '}
              <span className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 bg-clip-text text-transparent">
                around you?
              </span>
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              Search any Indian city or tap a monitoring station on the map to check live CPCB air quality.
            </p>
          </div>

          {onOpenO2 && (
            <button
              type="button"
              onClick={onOpenO2}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 self-start rounded-full border border-cyan-300/65 bg-gradient-to-r from-[#0b2920] via-[#0d352b] to-[#0a2f36] px-4 py-2 text-xs font-bold text-white shadow-[0_0_22px_rgba(34,211,238,0.45)] ring-1 ring-cyan-300/35 transition-all hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-[0_0_28px_rgba(34,211,238,0.7)] sm:self-auto"
            >
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-80 motion-reduce:hidden" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-300" />
              </span>
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>Meet O2 AI</span>
            </button>
          )}
        </div>
      </div>

      {/* Full-width Map with soft atmospheric glow */}
      <div className="relative mx-auto max-w-7xl px-0 sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 -z-10 rounded-[36px] bg-gradient-to-r from-emerald-200/35 via-teal-100/25 to-cyan-200/35 blur-2xl"
        />
        <AQIMap
          stations={stations}
          meta={meta}
          isLoading={isLoading}
          selectedStation={selectedStation}
          onSelectStation={onSelectStation}
          heightClass="h-[340px] sm:h-[420px]"
          showLegend={false}
          popupPosition="none"
        />
      </div>

      {/* Overlapping AQI Card (Half on map, half below map) */}
      <FloatingAQICard
        station={selectedStation}
        distanceKm={distanceKm}
        isLoading={isLoading}
        isLocating={locationStatus === 'locating'}
        onUseMyLocation={onUseMyLocation}
      />
    </section>
  );
}
