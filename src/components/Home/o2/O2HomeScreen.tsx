import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  Droplets,
  Home as HomeIcon,
  LocateFixed,
  MessageCircle,
  ShieldCheck,
  Thermometer,
  Users,
  Wind,
} from 'lucide-react';
import type { LocationStatus } from '../../../hooks/useLocation';
import type { AQICategory } from '../../../types/aqi';
import type { StationWithAQI } from '../../../types/station';
import type { CompactWeatherData } from '../../../types/weather';
import { formatRelativeTime } from '../../../utils/aqi';
import { O2RobotMascot } from '../O2RobotMascot';
import { getOrbAtmosphere, type O2Screen } from './o2Types';

function getHeroActionTag(category: AQICategory | 'Unavailable', isStale: boolean): string {
  if (isStale) return 'Check Latest Reading';
  switch (category) {
    case 'Good':
    case 'Satisfactory':
      return 'Enjoy Fresh Air';
    case 'Moderate':
      return 'Limit Outdoor Time';
    case 'Poor':
    case 'Very Poor':
    case 'Severe':
      return 'Stay Indoors';
    default:
      return 'Reading Unavailable';
  }
}

function getHonestAirCondition(
  aqi: number | null,
  conditionText: string | undefined,
  pm25: number | null | undefined
): string {
  if (conditionText && /(mist|fog|haze|smoke|smog)/i.test(conditionText)) {
    return conditionText;
  }
  if (aqi !== null) {
    if (aqi >= 151 || (typeof pm25 === 'number' && pm25 >= 90)) {
      return 'Smog / Haze Risk';
    }
    if (aqi >= 101) {
      return 'Moderate Haze';
    }
    return 'Air Clear';
  }
  return conditionText || 'Condition Unavailable';
}

interface O2HomeScreenProps {
  greeting: string;
  station: StationWithAQI | null;
  aqiValue: number | null;
  aqiMeta: { category: AQICategory; colorHex: string };
  updateTs: string | null;
  isStale: boolean;
  isLoading: boolean;
  locationStatus: LocationStatus;
  weather: CompactWeatherData | null;
  isWeatherLoading: boolean;
  friendlyO2Message: string;
  onUseMyLocation: () => void;
  onNavigate: (next: O2Screen) => void;
}

export function O2HomeScreen({
  greeting,
  station,
  aqiValue,
  aqiMeta,
  updateTs,
  isStale,
  isLoading,
  locationStatus,
  weather,
  isWeatherLoading,
  friendlyO2Message,
  onUseMyLocation,
  onNavigate,
}: O2HomeScreenProps) {
  const atmo = getOrbAtmosphere(aqiMeta.category);
  const gaugeRadius = 54;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeArcLength = gaugeCircumference * 0.72;
  const gaugeProgress =
    aqiValue !== null
      ? Math.min(1, Math.max(0.06, aqiValue / 500)) * gaugeArcLength
      : gaugeArcLength * 0.12;
  const actionTag = getHeroActionTag(aqiMeta.category, isStale);
  const airConditionLabel = getHonestAirCondition(
    aqiValue,
    weather?.conditionText,
    station?.pollutants.pm25
  );
  const isSevereOrPoor =
    aqiMeta.category === 'Poor' ||
    aqiMeta.category === 'Very Poor' ||
    aqiMeta.category === 'Severe';

  return (
    <div className="flex flex-col space-y-4">
      <div className="flex w-full items-center justify-between gap-3">
        <div>
          <p className="font-display text-base font-bold text-white sm:text-lg">
            {greeting}
          </p>
          <p className="text-[11px] text-cyan-200/75">
            {isLoading && !station
              ? 'Checking nearby station...'
              : 'Live family air-quality intelligence'}
          </p>
        </div>
        <button
          type="button"
          onClick={onUseMyLocation}
          disabled={locationStatus === 'locating'}
          aria-label="Detect my location"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-white/[0.06] px-3 text-xs font-semibold text-cyan-200 transition-colors hover:bg-white/15 disabled:opacity-60"
        >
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{locationStatus === 'locating' ? 'Locating...' : 'Update Location'}</span>
        </button>
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#061529] via-[#091e36] to-[#061426] p-4 sm:p-5">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 90"
          preserveAspectRatio="none"
          className="pointer-events-none absolute right-0 bottom-0 left-0 h-16 w-full opacity-25"
        >
          <path
            fill="#0EA5E9"
            fillOpacity="0.22"
            d="M0,90 L0,62 L24,62 L24,38 L46,38 L46,62 L68,62 L68,26 L94,26 L94,54 L120,54 L120,20 L146,20 L146,60 L176,60 L176,34 L208,34 L208,65 L240,65 L240,22 L272,22 L272,50 L306,50 L306,16 L342,16 L342,58 L378,58 L378,30 L414,30 L414,62 L448,62 L448,18 L484,18 L484,52 L520,52 L520,32 L556,32 L556,64 L600,64 L600,90 Z"
          />
        </svg>

        <div className="relative z-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <O2RobotMascot category={aqiMeta.category} />

          <div className="flex flex-1 flex-col items-center text-center sm:items-start sm:text-left">
            <p className="text-xs font-semibold tracking-wide text-cyan-200/80 uppercase">
              Air Quality is
            </p>
            <h3
              className="mt-0.5 font-display text-3xl font-extrabold tracking-tight sm:text-4xl"
              style={{ color: aqiValue !== null ? aqiMeta.colorHex : '#94A3B8' }}
            >
              {aqiValue !== null ? `${aqiMeta.category}!` : 'Unavailable'}
            </h3>

            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-[#041120]/85 px-3.5 py-1.5 text-xs font-bold text-cyan-100 shadow-inner">
              <HomeIcon className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>{actionTag}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-3xl border border-cyan-400/25 bg-white/[0.04] p-4 shadow-[0_12px_36px_rgba(34,211,238,0.08)] backdrop-blur-md sm:grid-cols-[170px_1fr] sm:items-center sm:p-5">
        <div className="relative mx-auto flex h-36 w-36 flex-col items-center justify-center">
          <svg viewBox="0 0 140 140" className="h-full w-full" aria-hidden="true">
            <defs>
              <linearGradient id="o2-aqi-arc" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="60%" stopColor={aqiMeta.colorHex} />
                <stop offset="100%" stopColor="#EF4444" />
              </linearGradient>
            </defs>
            <circle
              cx="70"
              cy="70"
              r={gaugeRadius}
              fill="none"
              stroke="rgba(148, 163, 184, 0.18)"
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={`${gaugeArcLength} ${gaugeCircumference}`}
              transform="rotate(140 70 70)"
            />
            <circle
              cx="70"
              cy="70"
              r={gaugeRadius}
              fill="none"
              stroke={isSevereOrPoor ? 'url(#o2-aqi-arc)' : aqiMeta.colorHex}
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={`${gaugeProgress} ${gaugeCircumference}`}
              transform="rotate(140 70 70)"
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-1 text-center">
            <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              AQI
            </span>
            <span className="font-mono text-3xl font-extrabold tracking-tight text-white tabular-nums">
              {aqiValue !== null ? aqiValue : '—'}
            </span>
            <span
              className="mt-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-slate-950"
              style={{ backgroundColor: aqiMeta.colorHex }}
            >
              {aqiMeta.category}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between space-y-3 border-t border-white/10 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300">
                <Wind className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">{airConditionLabel}</p>
                <p className="text-[10px] text-slate-400">
                  {updateTs ? `Updated ${formatRelativeTime(updateTs)}` : 'Update unavailable'}
                  {isStale ? ' · Delayed' : ''}
                </p>
              </div>
            </div>
            {isStale && (
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-amber-300"
                aria-label="Delayed station data"
              />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
            <div className="rounded-xl bg-white/[0.03] px-2 py-2">
              <Thermometer className="mx-auto h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <p className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                {isWeatherLoading && !weather
                  ? '—'
                  : weather
                    ? `${weather.tempC}°C`
                    : '—'}
              </p>
              <p className="text-[10px] text-slate-400">Temp</p>
            </div>

            <div className="rounded-xl bg-white/[0.03] px-2 py-2">
              <Droplets className="mx-auto h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <p className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                {isWeatherLoading && !weather
                  ? '—'
                  : weather
                    ? `${weather.humidity}%`
                    : '—'}
              </p>
              <p className="text-[10px] text-slate-400">Humidity</p>
            </div>

            <div className="rounded-xl bg-white/[0.03] px-2 py-2">
              <Wind className="mx-auto h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <p className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                {isWeatherLoading && !weather
                  ? '—'
                  : weather
                    ? `${weather.windKph}`
                    : '—'}
              </p>
              <p className="text-[10px] text-slate-400">km/h Wind</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => onNavigate('family')}
          className="group flex flex-col items-center justify-between rounded-2xl border border-cyan-400/20 bg-white/[0.04] p-3 text-center transition-all hover:-translate-y-0.5 hover:border-cyan-300/50 hover:bg-cyan-400/10 sm:p-4"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/20 to-cyan-400/20 text-cyan-300 shadow-inner">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="mt-2.5 inline-flex items-center gap-0.5 text-xs font-bold text-white sm:text-sm">
            <span>My Family</span>
            <ChevronRight className="h-3.5 w-3.5 text-cyan-300 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('plan')}
          className="group flex flex-col items-center justify-between rounded-2xl border border-cyan-400/20 bg-white/[0.04] p-3 text-center transition-all hover:-translate-y-0.5 hover:border-cyan-300/50 hover:bg-cyan-400/10 sm:p-4"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/20 to-sky-400/20 text-cyan-300 shadow-inner">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="mt-2.5 inline-flex items-center gap-0.5 text-xs font-bold text-white sm:text-sm">
            <span>Daily Plan</span>
            <ChevronRight className="h-3.5 w-3.5 text-cyan-300 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ask')}
          className="group flex flex-col items-center justify-between rounded-2xl border border-cyan-400/20 bg-white/[0.04] p-3 text-center transition-all hover:-translate-y-0.5 hover:border-cyan-300/50 hover:bg-cyan-400/10 sm:p-4"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400/20 to-cyan-400/20 text-cyan-300 shadow-inner">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="mt-2.5 inline-flex items-center gap-0.5 text-xs font-bold text-white sm:text-sm">
            <span>Ask O2</span>
            <ChevronRight className="h-3.5 w-3.5 text-cyan-300 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>
      </div>

      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${atmo.badge}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
          <p className="leading-relaxed">{friendlyO2Message}</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('plan')}
          className="inline-flex shrink-0 items-center gap-1 font-bold text-cyan-300 hover:underline"
        >
          <span>View Tips</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
