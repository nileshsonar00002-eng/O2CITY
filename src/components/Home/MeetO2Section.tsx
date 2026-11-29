import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Baby,
  Bike,
  Briefcase,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  Footprints,
  GraduationCap,
  HeartHandshake,
  Home as HomeIcon,
  LocateFixed,
  MapPin,
  MessageCircle,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
  Thermometer,
  Trees,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { LocationStatus } from '../../hooks/useLocation';
import { useWeather } from '../../hooks/useWeather';
import type { AQICategory } from '../../types/aqi';
import type { StationWithAQI } from '../../types/station';
import {
  formatRelativeTime,
  getAQIMetaByValue,
  isDataDelayed,
} from '../../utils/aqi';
import {
  buildO2DailyPlan,
  getLocalTimeGreeting,
  getO2FriendlyMessage,
  type O2Activity,
  type O2AgeGroup,
  type O2FamilyProfile,
  type O2Gender,
  type O2PlanCard,
  type O2Routine,
} from '../../utils/o2Planner';
import { ScrollReveal } from './ScrollReveal';

interface MeetO2SectionProps {
  station: StationWithAQI | null;
  distanceKm?: number | null;
  isLoading: boolean;
  locationStatus: LocationStatus;
  onUseMyLocation: () => void;
  requestedScreen?: { screen: O2Screen; nonce: number } | null;
  groqActive?: boolean;
  onGroqStatusChange?: (active: boolean) => void;
}

type O2Screen = 'welcome' | 'home' | 'family' | 'plan' | 'ask';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  dataNote?: string;
}

const SESSION_PROFILE_KEY = 'o2city_session_family_profile_v1';

const DEFAULT_PROFILE: O2FamilyProfile = {
  ageGroup: 'adult',
  exactAge: '',
  gender: 'prefer_not_to_say',
  routine: 'office',
  activities: ['morning_walk', 'commuting'],
  familyMembers: {
    children: 0,
    adults: 1,
    seniors: 0,
  },
};

const AGE_CARDS: Array<{
  id: O2AgeGroup;
  label: string;
  range: string;
  icon: typeof Baby;
}> = [
  { id: 'child', label: 'Children', range: 'Below 18', icon: Baby },
  { id: 'adult', label: 'Adults', range: '18–59', icon: UserCheck },
  { id: 'senior', label: 'Seniors', range: '60+', icon: HeartHandshake },
];

const ROUTINE_CARDS: Array<{
  id: O2Routine;
  label: string;
  icon: typeof GraduationCap;
}> = [
  { id: 'school', label: 'School', icon: GraduationCap },
  { id: 'office', label: 'Office', icon: Briefcase },
  { id: 'outdoors', label: 'Outdoor Work', icon: Trees },
  { id: 'home', label: 'At Home', icon: HomeIcon },
];

const ACTIVITY_CARDS: Array<{
  id: O2Activity;
  label: string;
  icon: typeof Footprints;
}> = [
  { id: 'morning_walk', label: 'Walking', icon: Footprints },
  { id: 'exercise_gym', label: 'Exercise', icon: Activity },
  { id: 'outdoor_sports', label: 'Sports', icon: Bike },
  { id: 'children_play', label: 'Kids Play', icon: Baby },
  { id: 'commuting', label: 'Commute', icon: Briefcase },
];

const GENDER_OPTIONS: Array<{ id: O2Gender; label: string }> = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
  { id: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const ASK_O2_CHIPS: Array<{ text: string; icon: typeof Baby }> = [
  { text: 'Can my child play outside today?', icon: Baby },
  { text: 'Is it a good time for my morning walk?', icon: Footprints },
  { text: 'How can I protect my parents from polluted air?', icon: HeartHandshake },
  { text: 'What can I do to improve indoor air?', icon: HomeIcon },
  { text: "Plan my day according to today's AQI.", icon: Sparkles },
];

const BOTTOM_NAV_ITEMS: Array<{
  id: Exclude<O2Screen, 'welcome'>;
  label: string;
  icon: typeof HomeIcon;
}> = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'family', label: 'My Family', icon: Users },
  { id: 'plan', label: 'My Plan', icon: CalendarDays },
  { id: 'ask', label: 'Ask O2', icon: MessageCircle },
];

function getOrbAtmosphere(category: AQICategory) {
  switch (category) {
    case 'Good':
    case 'Satisfactory':
      return {
        glow: 'from-cyan-400/35 via-teal-400/25 to-emerald-400/30',
        ring: '#2dd4bf',
        badge: 'border-teal-400/40 bg-teal-400/15 text-teal-200',
      };
    case 'Moderate':
    case 'Poor':
      return {
        glow: 'from-amber-400/30 via-cyan-400/20 to-orange-400/25',
        ring: '#fbbf24',
        badge: 'border-amber-400/40 bg-amber-400/15 text-amber-200',
      };
    case 'Very Poor':
    case 'Severe':
      return {
        glow: 'from-rose-500/35 via-amber-500/20 to-cyan-400/20',
        ring: '#f87171',
        badge: 'border-rose-400/40 bg-rose-500/20 text-rose-200',
      };
    default:
      return {
        glow: 'from-cyan-400/30 via-sky-400/20 to-teal-400/25',
        ring: '#22d3ee',
        badge: 'border-cyan-400/35 bg-cyan-400/15 text-cyan-200',
      };
  }
}

function O2AtmosphericOrb({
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
      {/* Ambient Atmospheric Glow */}
      <div
        aria-hidden="true"
        className={`absolute inset-2 rounded-full bg-gradient-to-tr ${atmo.glow} blur-2xl motion-safe:animate-pulse`}
      />

      {/* Orbital Particles */}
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

        {/* Track Ring */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="6"
        />
        {/* Animated AQI Gauge Arc */}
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

        {/* Inner Glass Core */}
        <circle
          cx="70"
          cy="70"
          r="42"
          fill="rgba(8, 22, 43, 0.85)"
          stroke="rgba(34, 211, 238, 0.28)"
          strokeWidth="1.2"
        />
      </svg>

      {/* Center Readout */}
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

function getPeriodIcon(period: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'AT HOME') {
  switch (period) {
    case 'MORNING':
      return Sunrise;
    case 'AFTERNOON':
      return Sun;
    case 'EVENING':
      return Moon;
    default:
      return HomeIcon;
  }
}

export function MeetO2Section({
  station,
  distanceKm,
  isLoading,
  locationStatus,
  onUseMyLocation,
  requestedScreen,
  groqActive = false,
  onGroqStatusChange,
}: MeetO2SectionProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<O2Screen>('welcome');
  const [historyStack, setHistoryStack] = useState<O2Screen[]>([]);
  const [expandedTimeline, setExpandedTimeline] = useState<string | null>(null);
  const [expandedChatIds, setExpandedChatIds] = useState<Record<string, boolean>>({});

  const [profile, setProfile] = useState<O2FamilyProfile>(() => {
    if (typeof window === 'undefined') return DEFAULT_PROFILE;
    try {
      const saved = window.sessionStorage.getItem(SESSION_PROFILE_KEY);
      if (saved) {
        return { ...DEFAULT_PROFILE, ...(JSON.parse(saved) as Partial<O2FamilyProfile>) };
      }
    } catch {
      // Ignore storage read errors
    }
    return DEFAULT_PROFILE;
  });

  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const chatInFlightRef = useRef(false);

  const [aiPlanCards, setAiPlanCards] = useState<O2PlanCard[] | null>(null);
  const [aiPlanSignature, setAiPlanSignature] = useState<string | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const planInFlightRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(SESSION_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile]);

  useEffect(() => {
    if (!requestedScreen) return;
    const timer = window.setTimeout(() => {
      setScreen(requestedScreen.screen);
      frameRef.current?.scrollTo({ left: 0 });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [requestedScreen]);

  const { weather, isLoading: isWeatherLoading } = useWeather(
    station?.latitude ?? null,
    station?.longitude ?? null,
    station !== null
  );

  const navigateTo = (next: O2Screen) => {
    if (next === screen) return;
    setHistoryStack((prev) => [...prev, screen]);
    setScreen(next);
    frameRef.current?.scrollTo({ left: 0 });
  };

  const navigateBack = () => {
    frameRef.current?.scrollTo({ left: 0 });
    if (historyStack.length === 0) {
      setScreen('welcome');
      return;
    }
    const prevScreen = historyStack[historyStack.length - 1]!;
    setHistoryStack((prev) => prev.slice(0, -1));
    setScreen(prevScreen);
  };

  const greeting = getLocalTimeGreeting();
  const aqiValue = station?.aqi ?? null;
  const aqiMeta = getAQIMetaByValue(aqiValue);
  const updateTs = station?.sourceTimestamp ?? station?.fetchedAt ?? null;
  const isStale = isDataDelayed(updateTs, 180);
  const friendlyO2Message = getO2FriendlyMessage(aqiMeta.category, isStale);
  const baselinePlan = buildO2DailyPlan(station, weather?.tempC ?? null, isStale, profile);
  const atmo = getOrbAtmosphere(aqiMeta.category);

  const planSignature = JSON.stringify({
    id: station?.stationId ?? null,
    aqi: aqiValue,
    temp: weather?.tempC ?? null,
    isStale,
    ageGroup: profile.ageGroup,
    exactAge: profile.exactAge ?? '',
    routine: profile.routine,
    activities: profile.activities,
    familyMembers: profile.familyMembers,
  });

  const activePlan =
    aiPlanCards && aiPlanSignature === planSignature ? aiPlanCards : baselinePlan;
  const isAiPlanActive = Boolean(aiPlanCards && aiPlanSignature === planSignature);

  const buildAiContextPayload = () => ({
    stationId: station?.stationId,
    stationContext: {
      stationId: station?.stationId,
      stationName: station?.stationName ?? 'Unavailable',
      city: station?.city ?? 'India',
      state: station?.state ?? '',
      aqi: station?.aqi ?? null,
      aqiCategory: aqiMeta.category,
      tempC: weather?.tempC ?? null,
      sourceTimestamp: updateTs,
      fetchedAt: station?.fetchedAt ?? null,
      isDelayed: isStale,
      pollutants: {
        pm25: station?.pollutants.pm25 ?? null,
        pm10: station?.pollutants.pm10 ?? null,
        no2: station?.pollutants.no2 ?? null,
        so2: station?.pollutants.so2 ?? null,
        co: station?.pollutants.co ?? null,
        o3: station?.pollutants.o3 ?? null,
        nh3: station?.pollutants.nh3 ?? null,
      },
    },
    familyProfile: {
      ageGroup: profile.ageGroup,
      exactAge: profile.exactAge,
      gender: profile.gender,
      routine: profile.routine,
      activities: profile.activities,
      familyMembers: profile.familyMembers,
    },
  });

  const fetchAiDailyPlan = async (force = false) => {
    if (planInFlightRef.current) return;
    if (!force && aiPlanCards && aiPlanSignature === planSignature) return;

    planInFlightRef.current = true;
    setPlanLoading(true);
    setPlanError(null);

    const dataNote = `${station ? `${station.city} (${station.stationName})` : 'Station unavailable'} · ${aqiValue !== null ? `${aqiValue} AQI (${aqiMeta.category})` : 'AQI unavailable'}${weather ? ` · ${weather.tempC}°C` : ''}`;

    try {
      const response = await fetch('/api/airwatch-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          mode: 'family_plan',
          ...buildAiContextPayload(),
        }),
      });

      const rawText = await response.text();
      let payload: {
        plan?: Array<Omit<O2PlanCard, 'dataContext'>>;
        error?: string;
      } = {};
      if (rawText) {
        try {
          payload = JSON.parse(rawText) as {
            plan?: Array<Omit<O2PlanCard, 'dataContext'>>;
            error?: string;
          };
        } catch {
          // Non-JSON response
        }
      }

      if (!response.ok || !Array.isArray(payload.plan) || payload.plan.length !== 4) {
        throw new Error(
          payload.error || 'O2 AI plan is unavailable right now. Showing measured baseline plan.'
        );
      }

      setAiPlanCards(
        payload.plan.map((item) => ({
          ...item,
          dataContext: dataNote,
        }))
      );
      setAiPlanSignature(planSignature);
      onGroqStatusChange?.(true);
    } catch (err) {
      onGroqStatusChange?.(false);
      setPlanError(
        err instanceof Error
          ? err.message
          : 'Unable to reach O2 AI right now. Showing measured baseline plan.'
      );
    } finally {
      planInFlightRef.current = false;
      setPlanLoading(false);
    }
  };

  useEffect(() => {
    if (screen !== 'plan') return;
    const timer = window.setTimeout(() => {
      void fetchAiDailyPlan(false);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, planSignature]);

  const toggleActivity = (activity: O2Activity) => {
    setProfile((prev) => {
      const exists = prev.activities.includes(activity);
      const next = exists
        ? prev.activities.filter((a) => a !== activity)
        : [...prev.activities, activity];
      return { ...prev, activities: next };
    });
  };

  const adjustFamilyMember = (
    key: 'children' | 'adults' | 'seniors',
    delta: number
  ) => {
    setProfile((prev) => ({
      ...prev,
      familyMembers: {
        ...prev.familyMembers,
        [key]: Math.min(10, Math.max(0, prev.familyMembers[key] + delta)),
      },
    }));
  };

  const sendChatMessage = async (rawQuestion: string, isRetry = false) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || chatInFlightRef.current) return;

    chatInFlightRef.current = true;
    const recentHistory = (isRetry ? messages.slice(0, -1) : messages)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    if (!isRetry) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: trimmed },
      ]);
      setChatInput('');
    }
    setLastFailedQuestion(trimmed);
    setAiLoading(true);
    setAiError(null);

    const dataNote = `${station ? `${station.city} (${station.stationName})` : 'Station unavailable'} · ${aqiValue !== null ? `${aqiValue} AQI (${aqiMeta.category})` : 'AQI unavailable'}${weather ? ` · ${weather.tempC}°C` : ''}`;

    try {
      const response = await fetch('/api/airwatch-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          mode: 'family_chat',
          question: trimmed,
          history: recentHistory,
          ...buildAiContextPayload(),
        }),
      });

      const rawText = await response.text();
      let payload: { answer?: string; error?: string } = {};
      if (rawText) {
        try {
          payload = JSON.parse(rawText) as { answer?: string; error?: string };
        } catch {
          // Non-JSON response
        }
      }
      if (!response.ok || !payload.answer) {
        throw new Error(
          payload.error || 'O2 AI assistant is currently unavailable. Please try again.'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: payload.answer!,
          dataNote,
        },
      ]);
      setLastFailedQuestion(null);
      onGroqStatusChange?.(true);
    } catch (err) {
      onGroqStatusChange?.(false);
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to reach O2 right now. Please try again.'
      );
    } finally {
      chatInFlightRef.current = false;
      setAiLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setAiError(null);
    setLastFailedQuestion(null);
  };

  const screenTitle =
    screen === 'home'
      ? 'Air Status'
      : screen === 'family'
        ? 'My Family'
        : screen === 'plan'
          ? 'Daily Plan'
          : 'Ask O2';

  return (
    <section
      id="o2-assistant"
      aria-labelledby="o2-app-heading"
      className="relative scroll-mt-20 py-12 sm:py-16"
    >
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <ScrollReveal>
          {/* Midnight Navy Signature App Frame */}
          <div
            ref={frameRef}
            className="relative flex min-h-[580px] w-full min-w-0 flex-col justify-between overflow-hidden rounded-[2rem] border border-cyan-400/20 bg-gradient-to-b from-[#040a16] via-[#071426] to-[#040b18] text-slate-100 shadow-2xl shadow-slate-950/35"
          >
            {/* Subtle Atmospheric Radial Lighting */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-20 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 bottom-12 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl"
            />

            {/* Top Glass Bar (Screens 2–5) */}
            {screen !== 'welcome' && (
              <header className="relative z-10 flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-5 py-3.5 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={navigateBack}
                    aria-label="Go back"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/15"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div>
                    <h2
                      id="o2-app-heading"
                      className="font-display text-sm font-bold tracking-tight text-white"
                    >
                      {screenTitle}
                    </h2>
                    <p className="text-[11px] text-cyan-200/70">
                      {station ? `${station.city} · ${station.stationName}` : 'O2 Air Intelligence'}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-cyan-300 uppercase">
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  O2
                </span>
              </header>
            )}

            {/* Screen Body */}
            <div className="relative z-10 min-w-0 flex-1 overflow-x-hidden p-5 sm:p-7">
              {/* ============================================================ */}
              {/* SCREEN 1 — WELCOME TO O2                                     */}
              {/* ============================================================ */}
              {screen === 'welcome' && (
                <div className="flex h-full min-h-[500px] flex-col items-center justify-between py-4 text-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-1 text-[10px] font-bold tracking-widest text-cyan-300 uppercase">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    O2 — Personal Family Air Intelligence
                  </span>

                  <div className="my-4 flex flex-col items-center">
                    <O2AtmosphericOrb category={aqiMeta.category} />
                    <h2
                      id="o2-app-heading"
                      className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
                    >
                      Meet <span className="text-cyan-300">O2</span>
                    </h2>
                    <p className="mt-1.5 text-sm font-medium text-teal-200/90">
                      Calm, intelligent air guidance for your family
                    </p>
                  </div>

                  <div className="flex w-full max-w-xs flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('home')}
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-105"
                    >
                      <span>Get Started</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onUseMyLocation();
                        navigateTo('home');
                      }}
                      disabled={locationStatus === 'locating'}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-5 py-2.5 text-xs font-semibold text-slate-200 backdrop-blur-md transition-colors hover:border-cyan-400/40 hover:bg-white/10 disabled:opacity-60"
                    >
                      <LocateFixed className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                      <span>Use My Location &amp; Start</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ============================================================ */}
              {/* SCREEN 2 — HOME SCREEN (VISUAL FIRST)                        */}
              {/* ============================================================ */}
              {screen === 'home' && (
                <div className="flex flex-col items-center space-y-5 text-center">
                  <div className="flex w-full items-center justify-between text-left">
                    <div>
                      <p className="font-display text-xl font-bold text-white">{greeting}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                        <MapPin className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                        <span>
                          {station
                            ? `${station.city}, ${station.state}${typeof distanceKm === 'number' ? ` · ${distanceKm.toFixed(1)} km` : ''}`
                            : isLoading
                              ? 'Loading station...'
                              : 'No station selected'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onUseMyLocation}
                      disabled={locationStatus === 'locating'}
                      aria-label="Detect my location"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-cyan-200 hover:bg-white/10"
                    >
                      <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{locationStatus === 'locating' ? 'Locating' : 'Locate'}</span>
                    </button>
                  </div>

                  {/* Hero Atmospheric O2 Orb with Live AQI */}
                  <O2AtmosphericOrb aqi={aqiValue} category={aqiMeta.category} />

                  {/* Second Prominent Reading: ONLY Temperature + Freshness */}
                  <div className="grid w-full grid-cols-2 gap-3 text-left">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 backdrop-blur-md">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-cyan-300/80 uppercase">
                        <Thermometer className="h-3.5 w-3.5" aria-hidden="true" />
                        Temperature
                      </span>
                      <p className="mt-1 truncate font-mono text-lg font-extrabold text-white tabular-nums sm:text-2xl">
                        {isWeatherLoading && !weather
                          ? '—'
                          : weather
                            ? `${weather.tempC}°C`
                            : 'Unavailable'}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 backdrop-blur-md">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-cyan-300/80 uppercase">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Data Freshness
                      </span>
                      <p className="mt-1 text-xs font-semibold text-slate-200">
                        {updateTs ? formatRelativeTime(updateTs) : 'Unavailable'}
                      </p>
                      {isStale && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Delayed
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Short O2 Explanation */}
                  <div className={`w-full rounded-2xl border px-4 py-3 text-left text-xs leading-relaxed ${atmo.badge}`}>
                    {friendlyO2Message}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateTo('family')}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-105"
                  >
                    <span>Personalize Family Plan</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* ============================================================ */}
              {/* SCREEN 3 — MY FAMILY (VISUAL SELECTION CARDS)                */}
              {/* ============================================================ */}
              {screen === 'family' && (
                <div className="space-y-5">
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                      Who are you planning for?
                    </p>
                    <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                      {AGE_CARDS.map((card) => {
                        const Icon = card.icon;
                        const active = profile.ageGroup === card.id;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setProfile((p) => ({ ...p, ageGroup: card.id }))}
                            className={`flex flex-col items-center rounded-2xl border p-3.5 text-center transition-all ${
                              active
                                ? 'border-cyan-400 bg-cyan-400/15 text-white shadow-md shadow-cyan-500/10'
                                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                            }`}
                          >
                            <Icon
                              className={`h-6 w-6 ${active ? 'text-cyan-300' : 'text-slate-400'}`}
                              aria-hidden="true"
                            />
                            <span className="mt-2 text-xs font-bold">{card.label}</span>
                            <span className="text-[10px] text-slate-400">{card.range}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Daily Routine */}
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                      Daily routine
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {ROUTINE_CARDS.map((card) => {
                        const Icon = card.icon;
                        const active = profile.routine === card.id;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setProfile((p) => ({ ...p, routine: card.id }))}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                              active
                                ? 'border-cyan-400 bg-cyan-400/15 text-white'
                                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-slate-400'}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{card.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Activities */}
                  <div>
                    <p className="text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                      Activities
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {ACTIVITY_CARDS.map((card) => {
                        const Icon = card.icon;
                        const active = profile.activities.includes(card.id);
                        return (
                          <button
                            key={card.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleActivity(card.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                              active
                                ? 'border-teal-300 bg-teal-400/20 text-teal-200'
                                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{card.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Household Members + Optional Gender */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { key: 'children' as const, label: 'Kids' },
                      { key: 'adults' as const, label: 'Adults' },
                      { key: 'seniors' as const, label: 'Seniors' },
                    ].map((g) => (
                      <div
                        key={g.key}
                        className="flex flex-col items-center rounded-xl border border-white/10 bg-white/[0.04] px-2 py-2"
                      >
                        <span className="text-[10px] font-medium text-slate-400">{g.label}</span>
                        <div className="mt-1 flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease ${g.label}`}
                            onClick={() => adjustFamilyMember(g.key, -1)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white/10 text-slate-200 hover:bg-white/20"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <span className="font-mono text-xs font-bold text-white">
                            {profile.familyMembers[g.key]}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${g.label}`}
                            onClick={() => adjustFamilyMember(g.key, 1)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white/10 text-slate-200 hover:bg-white/20"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>Gender (optional):</span>
                    <div className="flex gap-1.5">
                      {GENDER_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setProfile((p) => ({ ...p, gender: opt.id }))}
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                            profile.gender === opt.id
                              ? 'bg-white/15 text-cyan-200'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateTo('plan')}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-105"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Save &amp; View My Plan</span>
                  </button>
                </div>
              )}

              {/* ============================================================ */}
              {/* SCREEN 4 — DAILY AIR PLAN (VISUAL TIMELINE)                  */}
              {/* ============================================================ */}
              {screen === 'plan' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles
                        className={`h-3.5 w-3.5 ${
                          planLoading
                            ? 'animate-pulse text-cyan-300'
                            : isAiPlanActive
                              ? 'text-cyan-300'
                              : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      {planLoading
                        ? 'Personalizing with O2 AI...'
                        : isAiPlanActive
                          ? 'Personalized by O2 AI · measured conditions'
                          : 'Measured conditions baseline'}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={planLoading}
                        onClick={() => void fetchAiDailyPlan(true)}
                        className="font-semibold text-cyan-300 hover:underline disabled:opacity-50"
                      >
                        {planLoading ? 'Updating...' : 'Refresh AI'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateTo('family')}
                        className="font-semibold text-cyan-300 hover:underline"
                      >
                        Edit Family
                      </button>
                    </div>
                  </div>

                  {planError && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-[11px] text-amber-200">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {planError}
                      </span>
                      <button
                        type="button"
                        disabled={planLoading}
                        onClick={() => void fetchAiDailyPlan(true)}
                        className="rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {/* Visual Day Timeline */}
                  <div className="relative space-y-3 pl-5 before:absolute before:top-3 before:bottom-3 before:left-2 before:w-px before:bg-cyan-400/25">
                    {activePlan.map((item) => {
                      const Icon = getPeriodIcon(item.period);
                      const isExpanded = expandedTimeline === item.period;
                      return (
                        <div
                          key={item.period}
                          className="relative rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-md"
                        >
                          {/* Timeline Node */}
                          <span
                            aria-hidden="true"
                            className="absolute top-4 -left-[19px] flex h-4 w-4 items-center justify-center rounded-full border border-cyan-300 bg-[#071426]"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
                          </span>

                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300">
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </div>
                              <div>
                                <span className="text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                                  {item.period}
                                </span>
                                <p className="mt-0.5 text-xs font-semibold text-white">
                                  {item.recommendation}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedTimeline(isExpanded ? null : item.period)
                              }
                              aria-expanded={isExpanded}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-white/10"
                            >
                              <span>Why?</span>
                              <ChevronDown
                                className={`h-3 w-3 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          </div>

                          {/* Visual Do / Avoid Cues */}
                          <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-teal-400/10 px-2 py-1 text-teal-200">
                              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {item.whatToDo}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-1 text-rose-200">
                              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {item.whatToAvoid}
                            </span>
                          </div>

                          {isExpanded && (
                            <div className="mt-2.5 border-t border-white/10 pt-2 text-[11px] text-slate-300">
                              <p>{item.why}</p>
                              <p className="mt-1 text-[10px] text-slate-400">
                                {item.dataContext}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateTo('ask')}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Ask O2 a Question</span>
                  </button>
                </div>
              )}

              {/* ============================================================ */}
              {/* SCREEN 5 — ASK O2 (PREMIUM AI EXPERIENCE)                    */}
              {/* ============================================================ */}
              {screen === 'ask' && (
                <div className="flex h-full min-h-[440px] flex-col justify-between gap-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <O2AtmosphericOrb category={aqiMeta.category} compact />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-sm font-bold text-white">
                            O2 Intelligence
                          </p>
                          {groqActive && (
                            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2 py-0.5 text-[9px] font-semibold text-cyan-200">
                              Powered by Groq AI
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-cyan-200/75">
                          {station ? `${station.city} · ${aqiValue ?? '—'} AQI` : 'Live station context'}
                        </p>
                      </div>
                    </div>

                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={clearChat}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Clear
                      </button>
                    )}
                  </div>

                  {/* Glass Conversation Area */}
                  <div
                    aria-live="polite"
                    className="flex-1 space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 backdrop-blur-md"
                  >
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-cyan-400/25 bg-white/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-slate-100">
                      Hi! I&apos;m O2. Ask me about today&apos;s outdoor timing, your family&apos;s activities, or indoor air steps.
                    </div>

                    {messages.map((m) => {
                      const isExpanded = Boolean(expandedChatIds[m.id]);
                      return (
                        <div
                          key={m.id}
                          className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                              m.role === 'user'
                                ? 'rounded-tr-sm bg-gradient-to-r from-cyan-400 to-teal-400 font-semibold text-slate-950'
                                : 'rounded-tl-sm border border-cyan-400/25 bg-white/[0.07] text-slate-100'
                            }`}
                          >
                            <p>{m.text}</p>
                            {m.role === 'assistant' && m.dataNote && (
                              <div className="mt-2 border-t border-white/10 pt-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedChatIds((prev) => ({
                                      ...prev,
                                      [m.id]: !prev[m.id],
                                    }))
                                  }
                                  className="text-[10px] font-semibold text-cyan-300 hover:underline"
                                >
                                  {isExpanded ? 'Hide data context' : 'View data context'}
                                </button>
                                {isExpanded && (
                                  <p className="mt-1 text-[10px] text-slate-400">
                                    Measured context: {m.dataNote}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {aiLoading && (
                      <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-cyan-400/25 bg-white/[0.07] px-3.5 py-2 text-xs text-cyan-200">
                        <Sparkles className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                        O2 is analyzing live readings...
                      </div>
                    )}

                    {aiError && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-200">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {aiError}
                        </span>
                        {lastFailedQuestion && (
                          <button
                            type="button"
                            onClick={() => void sendChatMessage(lastFailedQuestion, true)}
                            className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                          >
                            Retry
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Question Chips with Icons */}
                  <div className="flex flex-wrap gap-1.5">
                    {ASK_O2_CHIPS.map((chip) => {
                      const Icon = chip.icon;
                      return (
                        <button
                          key={chip.text}
                          type="button"
                          disabled={aiLoading}
                          onClick={() => void sendChatMessage(chip.text)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-cyan-400/40 hover:bg-cyan-400/15 hover:text-cyan-200 disabled:opacity-60"
                        >
                          <Icon className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                          <span>{chip.text}</span>
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void sendChatMessage(chatInput);
                    }}
                    className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] p-1.5 focus-within:border-cyan-400/60"
                  >
                    <label htmlFor="o2-chat-input" className="visually-hidden">
                      Message O2
                    </label>
                    <input
                      id="o2-chat-input"
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask O2 about your air..."
                      className="min-h-10 min-w-0 flex-1 bg-transparent px-3 text-sm text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={aiLoading || !chatInput.trim()}
                      aria-label="Send message to O2"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 transition-all hover:brightness-105 disabled:opacity-40"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Bottom App Navigation Bar (Screens 2–5) */}
            {screen !== 'welcome' && (
              <nav
                aria-label="O2 Assistant Navigation"
                className="relative z-10 grid grid-cols-4 border-t border-white/10 bg-[#050e1d]/90 px-2 py-2 backdrop-blur-xl"
              >
                {BOTTOM_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = screen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-all ${
                        active
                          ? 'bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/30'
                          : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
