import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Home as HomeIcon,
  LocateFixed,
  MessageCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LocationStatus } from '../../hooks/useLocation';
import { useWeather } from '../../hooks/useWeather';
import type { StationWithAQI } from '../../types/station';
import { getAQIMetaByValue, isDataDelayed } from '../../utils/aqi';
import {
  buildO2DailyPlan,
  buildO2ExposureSummary,
  getLocalTimeGreeting,
  getO2FriendlyMessage,
  summarizeFamilyMembers,
  type O2FamilyMember,
  type O2FamilyProfile,
  type O2PlanCard,
} from '../../utils/o2Planner';
import { ScrollReveal } from './ScrollReveal';
import { O2AskScreen } from './o2/O2AskScreen';
import { O2AtmosphericOrb } from './o2/O2AtmosphericOrb';
import { O2FamilyScreen } from './o2/O2FamilyScreen';
import { O2HomeScreen } from './o2/O2HomeScreen';
import { O2PlanScreen } from './o2/O2PlanScreen';
import type { ChatMessage, O2Screen } from './o2/o2Types';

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

const FAMILY_MEMBERS_STORAGE_KEY = 'o2city_family_members_v1';

const DEFAULT_MEMBERS: O2FamilyMember[] = [
  {
    id: 'm-default-1',
    name: 'Adult Member',
    ageGroup: 'adult',
    gender: 'prefer_not_to_say',
    sensitivity: 'none',
  },
];

const BOTTOM_TABS: Array<{
  id: Exclude<O2Screen, 'welcome'>;
  label: string;
  icon: typeof HomeIcon;
}> = [
  { id: 'home', label: 'Home', icon: HomeIcon },
  { id: 'family', label: 'My Family', icon: Users },
  { id: 'plan', label: 'My Plan', icon: CalendarDays },
  { id: 'ask', label: 'Ask O2', icon: MessageCircle },
];

export function MeetO2Section({
  station,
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

  const [savedMembers, setSavedMembers] = useState<O2FamilyMember[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_MEMBERS;
    try {
      const raw =
        window.localStorage.getItem(FAMILY_MEMBERS_STORAGE_KEY) ||
        window.sessionStorage.getItem(FAMILY_MEMBERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as O2FamilyMember[];
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return DEFAULT_MEMBERS;
  });

  const [draftMembers, setDraftMembers] = useState<O2FamilyMember[]>(savedMembers);
  const [familySavedNotice, setFamilySavedNotice] = useState(false);
  const [selectedPlanMemberId, setSelectedPlanMemberId] = useState<string | null>(null);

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

  const persistMembers = (membersToSave: O2FamilyMember[]) => {
    if (typeof window === 'undefined') return;
    const serialized = JSON.stringify(membersToSave);
    try {
      window.localStorage.setItem(FAMILY_MEMBERS_STORAGE_KEY, serialized);
      window.sessionStorage.setItem(FAMILY_MEMBERS_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  };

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
  const aqiMeta = useMemo(() => getAQIMetaByValue(aqiValue), [aqiValue]);
  const updateTs = station?.sourceTimestamp ?? station?.fetchedAt ?? null;
  const isStale = isDataDelayed(updateTs, 180);
  const friendlyO2Message = getO2FriendlyMessage(aqiMeta.category, isStale);

  const profile: O2FamilyProfile = useMemo(() => {
    const { ageGroup, familyMembers } = summarizeFamilyMembers(savedMembers);
    return {
      members: savedMembers,
      ageGroup,
      familyMembers,
    };
  }, [savedMembers]);

  const exposureSummary = useMemo(
    () => buildO2ExposureSummary(station, isStale, savedMembers, selectedPlanMemberId),
    [station, isStale, savedMembers, selectedPlanMemberId]
  );

  const baselinePlan = useMemo(
    () =>
      buildO2DailyPlan(
        station,
        weather?.tempC ?? null,
        isStale,
        profile,
        selectedPlanMemberId
      ),
    [station, weather?.tempC, isStale, profile, selectedPlanMemberId]
  );

  const planSignature = useMemo(
    () =>
      JSON.stringify({
        id: station?.stationId ?? null,
        aqi: aqiValue,
        temp: weather?.tempC ?? null,
        isStale,
        selectedMemberId: selectedPlanMemberId,
        members: savedMembers.map((m) => ({
          id: m.id,
          ageGroup: m.ageGroup,
          gender: m.gender ?? 'prefer_not_to_say',
          sensitivity: m.sensitivity ?? 'none',
        })),
      }),
    [station?.stationId, aqiValue, weather?.tempC, isStale, selectedPlanMemberId, savedMembers]
  );

  const activePlan =
    aiPlanCards && aiPlanSignature === planSignature ? aiPlanCards : baselinePlan;
  const isAiPlanActive = Boolean(aiPlanCards && aiPlanSignature === planSignature);

  const buildAiContextPayload = useCallback(() => {
    const activePlanMembers = selectedPlanMemberId
      ? savedMembers.filter((m) => m.id === selectedPlanMemberId)
      : savedMembers;
    const activeSummary = summarizeFamilyMembers(activePlanMembers);
    return {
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
        ageGroup: activeSummary.ageGroup,
        members: activePlanMembers.map((m) => ({
          ageGroup: m.ageGroup,
          gender: m.gender,
          sensitivity: m.sensitivity,
        })),
        familyMembers: activeSummary.familyMembers,
      },
    };
  }, [savedMembers, selectedPlanMemberId, station, aqiMeta.category, weather?.tempC, updateTs, isStale]);

  const fetchAiDailyPlan = useCallback(
    async (force = false) => {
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
          payload.plan.map((item) => {
            const fallbackMatch = baselinePlan.find((b) => b.period === item.period);
            return {
              ...item,
              status: item.status ?? fallbackMatch?.status ?? exposureSummary.statusTone,
              dataContext: dataNote,
            };
          })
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
    },
    [
      aiPlanCards,
      aiPlanSignature,
      aqiMeta.category,
      aqiValue,
      baselinePlan,
      buildAiContextPayload,
      exposureSummary.statusTone,
      onGroqStatusChange,
      planSignature,
      station,
      weather,
    ]
  );

  useEffect(() => {
    if (screen !== 'plan') return;
    const timer = window.setTimeout(() => {
      void fetchAiDailyPlan(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [screen, fetchAiDailyPlan]);

  const handleSaveFamily = () => {
    const valid = draftMembers.length > 0 ? draftMembers : DEFAULT_MEMBERS;
    setSavedMembers(valid);
    persistMembers(valid);
    if (selectedPlanMemberId && !valid.some((m) => m.id === selectedPlanMemberId)) {
      setSelectedPlanMemberId(null);
    }
    setFamilySavedNotice(true);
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
          <div
            ref={frameRef}
            className="relative flex min-h-[580px] w-full min-w-0 flex-col justify-between overflow-hidden rounded-[2rem] border border-cyan-400/20 bg-gradient-to-b from-[#040a16] via-[#071426] to-[#040b18] text-slate-100 shadow-2xl shadow-slate-950/35"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-20 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 bottom-12 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl"
            />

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

            <div className="relative z-10 min-w-0 flex-1 overflow-x-hidden p-5 sm:p-7">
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

              {screen === 'home' && (
                <O2HomeScreen
                  greeting={greeting}
                  station={station}
                  aqiValue={aqiValue}
                  aqiMeta={aqiMeta}
                  updateTs={updateTs}
                  isStale={isStale}
                  isLoading={isLoading}
                  locationStatus={locationStatus}
                  weather={weather}
                  isWeatherLoading={isWeatherLoading}
                  friendlyO2Message={friendlyO2Message}
                  onUseMyLocation={onUseMyLocation}
                  onNavigate={navigateTo}
                />
              )}

              {screen === 'family' && (
                <O2FamilyScreen
                  draftMembers={draftMembers}
                  familySavedNotice={familySavedNotice}
                  onChangeDraftMembers={setDraftMembers}
                  onClearSavedNotice={() => setFamilySavedNotice(false)}
                  onSaveFamily={handleSaveFamily}
                  onSaveAndViewPlan={() => {
                    handleSaveFamily();
                    navigateTo('plan');
                  }}
                />
              )}

              {screen === 'plan' && (
                <O2PlanScreen
                  savedMembers={savedMembers}
                  selectedMemberId={selectedPlanMemberId}
                  exposureSummary={exposureSummary}
                  activePlan={activePlan}
                  planLoading={planLoading}
                  isAiPlanActive={isAiPlanActive}
                  planError={planError}
                  onSelectMember={setSelectedPlanMemberId}
                  onRefreshAi={() => void fetchAiDailyPlan(true)}
                  onManageFamily={() => navigateTo('family')}
                  onAskO2={() => navigateTo('ask')}
                />
              )}

              {screen === 'ask' && (
                <O2AskScreen
                  station={station}
                  aqiValue={aqiValue}
                  category={aqiMeta.category}
                  groqActive={groqActive}
                  messages={messages}
                  chatInput={chatInput}
                  aiLoading={aiLoading}
                  aiError={aiError}
                  lastFailedQuestion={lastFailedQuestion}
                  onChatInputChange={setChatInput}
                  onSendMessage={(q, isRetry) => void sendChatMessage(q, isRetry)}
                  onClearChat={clearChat}
                />
              )}
            </div>

            {screen !== 'welcome' && (
              <nav
                aria-label="O2 assistant navigation"
                className="relative z-10 grid grid-cols-4 border-t border-white/10 bg-[#050d1c]/90 px-2 py-2 backdrop-blur-lg"
              >
                {BOTTOM_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = screen === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => navigateTo(tab.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition-all ${
                        active
                          ? 'bg-cyan-400/15 text-cyan-300 shadow-inner shadow-cyan-500/10'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{tab.label}</span>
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
