import {
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Thermometer,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { O2AgentMascot } from '../../components/O2Agent/O2AgentMascot';
import { useLocation } from '../../hooks/useLocation';
import { useO2Voice } from '../../hooks/useO2Voice';
import { useWeather } from '../../hooks/useWeather';
import {
  fetchO2AgentStatus,
  sendO2AgentMessage,
  type O2AgentAudience,
  type O2AgentChatTurn,
  type O2AgentMascotState,
  type O2AgentStatusResponse,
} from '../../services/o2AgentService';
import type { AQIResponseMeta } from '../../types/aqi';
import type { CitySummary, StationWithAQI } from '../../types/station';
import { getAQIMetaByValue } from '../../utils/aqi';

interface O2AgentPageProps {
  stations: readonly StationWithAQI[];
  cities: readonly CitySummary[];
  meta: AQIResponseMeta;
  isLoading: boolean;
}

interface ConversationMessage extends O2AgentChatTurn {
  id: string;
  provider?: string;
}

const SAMPLE_PROMPTS = [
  'Hey O2, aaj hawa kaisi hai?',
  'Kya main abhi running kar sakta hoon?',
  'Bachchon ko bahar khelne bhejna safe hai?',
  'Mere area mein pollution kyun badh raha hai?',
  'Aaj mujhe kya precautions lene chahiye?',
  'AQI improve karne ke liye main kya kar sakta hoon?',
] as const;

const AUDIENCE_OPTIONS: Array<{ id: O2AgentAudience; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'children', label: 'Children' },
  { id: 'seniors', label: 'Seniors' },
  { id: 'family', label: 'Family' },
];

export function O2AgentPage({
  stations,
  cities,
  meta,
  isLoading,
}: O2AgentPageProps) {
  const { status: locationStatus, nearest, detectLocation, resetLocation } = useLocation();
  const [selectedStationId, setSelectedStationId] = useState<string>('');
  const [audience, setAudience] = useState<O2AgentAudience>('general');
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentStatus, setAgentStatus] = useState<O2AgentStatusResponse | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Main O2 Agent hoon. Aap apne area ki hawa, outdoor exercise, ya bachchon aur seniors ki safety ke baare mein Hindi, Hinglish, ya English mein pooch sakte hain.',
    },
  ]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void fetchO2AgentStatus().then((st) => {
      if (st) setAgentStatus(st);
    });
  }, []);

  const defaultStation = useMemo(() => {
    if (stations.length === 0) return null;
    const pune = cities.find((c) => c.city.toLowerCase() === 'pune');
    if (pune?.primaryStation) return pune.primaryStation;
    return stations.find((s) => s.aqi !== null) ?? stations[0] ?? null;
  }, [cities, stations]);

  const activeStation = useMemo(() => {
    if (selectedStationId) {
      const explicit = stations.find((s) => s.stationId === selectedStationId);
      if (explicit) return explicit;
    }
    if (locationStatus === 'found' && nearest) {
      return nearest.station;
    }
    return defaultStation;
  }, [defaultStation, locationStatus, nearest, selectedStationId, stations]);

  const { weather } = useWeather(
    activeStation?.latitude ?? null,
    activeStation?.longitude ?? null,
    Boolean(activeStation)
  );

  const aqiMeta = getAQIMetaByValue(activeStation?.aqi ?? null);
  const sortedStations = useMemo(
    () =>
      [...stations]
        .filter((s) => s.aqi !== null)
        .sort((a, b) => a.city.localeCompare(b.city) || a.stationName.localeCompare(b.stationName)),
    [stations]
  );

  const submitQuestionRef = useRef<(q: string) => Promise<void>>(async () => {});

  const {
    isListening,
    isTranscribing,
    isSpeaking,
    isMuted,
    recognizedText,
    speechLevel,
    voiceError,
    setRecognizedText,
    startListening,
    stopListening,
    speakResponse,
    stopSpeaking,
    toggleMute,
  } = useO2Voice({
    wakeWordEnabled: false,
    onTranscriptReady: (transcript) => {
      void submitQuestionRef.current(transcript);
    },
  });

  const submitQuestion = useCallback(
    async (rawQuestion: string) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed || isThinking) return;

      setAgentError(null);
      setInputText('');
      setRecognizedText('');

      const userTurn: ConversationMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: trimmed,
      };
      const priorHistory = messages.map(({ role, text }) => ({ role, text }));
      setMessages((prev) => [...prev, userTurn]);
      setIsThinking(true);

      try {
        const res = await sendO2AgentMessage({
          question: trimmed,
          history: priorHistory,
          station: activeStation,
          weather,
          userAudience: audience,
        });

        const assistantTurn: ConversationMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          provider: res.provider,
        };
        setMessages((prev) => [...prev, assistantTurn]);
        void speakResponse(res.answer);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach O2 Agent right now.';
        setAgentError(msg);
      } finally {
        setIsThinking(false);
      }
    },
    [activeStation, audience, isThinking, messages, setRecognizedText, speakResponse, weather]
  );

  useEffect(() => {
    submitQuestionRef.current = submitQuestion;
  }, [submitQuestion]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isThinking]);

  const mascotState: O2AgentMascotState = useMemo(() => {
    if (isListening || isTranscribing) return 'listening';
    if (isThinking) return 'thinking';
    if (isSpeaking) return 'speaking';
    if (activeStation?.aqi !== null && activeStation?.aqi !== undefined) {
      if (activeStation.aqi > 200) return 'warning';
      if (activeStation.aqi <= 100) return 'happy';
    }
    return 'idle';
  }, [activeStation, isListening, isSpeaking, isThinking, isTranscribing]);

  const statusLabel = isListening
    ? 'Listening… Speak in Hindi, Hinglish, or English'
    : isTranscribing
      ? 'Processing your voice…'
      : isThinking
        ? 'O2 Agent is thinking…'
        : isSpeaking
          ? 'Speaking response…'
          : 'Ready · Tap mic to speak or type below';

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      void startListening();
    }
  };

  const handleLocate = () => {
    setSelectedStationId('');
    detectLocation(stations);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitQuestion(inputText);
  };

  return (
    <section
      aria-label="O2 Agent Voice AI Assistant"
      className="min-h-[calc(100vh-70px)] bg-gradient-to-b from-[#040c1a] via-[#07162d] to-[#040b18] text-white"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        {/* Top Context Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/20 bg-slate-900/65 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                  O2 Agent
                </h1>
                <span className="rounded-full border border-cyan-400/35 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-cyan-200 uppercase">
                  {agentStatus?.providers.geminiVertex
                    ? 'Vertex Gemini'
                    : agentStatus?.providers.geminiApi
                      ? 'Gemini AI'
                      : 'AI Voice'}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Real-time CPCB AQI & Weather Voice Assistant (Hindi · Hinglish · English)
              </p>
            </div>
          </div>

          {/* Station & Live Metrics */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/70 px-2.5 py-1.5">
              <MapPin className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <select
                aria-label="Select monitoring station"
                value={activeStation?.stationId ?? ''}
                onChange={(e) => {
                  resetLocation();
                  setSelectedStationId(e.target.value);
                }}
                className="max-w-48 bg-transparent text-xs font-medium text-slate-100 focus:outline-none sm:max-w-64"
              >
                {isLoading && sortedStations.length === 0 ? (
                  <option value="" className="bg-slate-900">
                    Loading stations...
                  </option>
                ) : (
                  sortedStations.map((st) => (
                    <option key={st.stationId} value={st.stationId} className="bg-slate-900 text-white">
                      {st.city} — {st.stationName}
                    </option>
                  ))
                )}
              </select>
            </div>

            <button
              type="button"
              onClick={handleLocate}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
            >
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locationStatus === 'locating' ? 'Locating…' : 'Locate'}</span>
            </button>

            <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs">
              <span className="font-mono font-bold" style={{ color: aqiMeta.colorHex }}>
                AQI {activeStation?.aqi ?? '—'}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-200">{aqiMeta.category}</span>
              {weather?.tempC !== null && weather?.tempC !== undefined && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="inline-flex items-center gap-1 text-cyan-200">
                    <Thermometer className="h-3 w-3" aria-hidden="true" />
                    {Math.round(weather.tempC)}°C
                  </span>
                </>
              )}
              {meta.dataStatus !== 'live' && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                  Delayed
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace: Mascot Stage + Conversation History */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left / Center Stage */}
          <div className="flex flex-col items-center justify-between rounded-3xl border border-cyan-500/20 bg-gradient-to-b from-slate-900/75 to-[#061327]/90 p-6 shadow-[0_20px_60px_-20px_rgba(34,211,238,0.22)] lg:col-span-7">
            {/* Audience Focus Pills */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {AUDIENCE_OPTIONS.map((opt) => {
                const active = audience === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAudience(opt.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                      active
                        ? 'border border-cyan-300/60 bg-cyan-400/20 text-cyan-100 shadow-xs'
                        : 'border border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-cyan-500/40 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Expressive Circular O2 Mascot */}
            <div className="my-4 flex flex-col items-center">
              <O2AgentMascot state={mascotState} speechLevel={speechLevel} />

              <div
                aria-live="polite"
                className={`mt-2 inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-medium ${
                  isListening
                    ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-100'
                    : isThinking
                      ? 'border-sky-400/50 bg-sky-400/15 text-sky-100'
                      : isSpeaking
                        ? 'border-teal-400/50 bg-teal-400/15 text-teal-100'
                        : 'border-slate-700 bg-slate-900/80 text-slate-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isListening
                      ? 'animate-ping bg-cyan-300'
                      : isThinking
                        ? 'animate-pulse bg-sky-300'
                        : isSpeaking
                          ? 'animate-pulse bg-teal-300'
                          : 'bg-cyan-400'
                  }`}
                />
                <span>{statusLabel}</span>
              </div>

              {recognizedText && (
                <p className="mt-2 max-w-md rounded-xl border border-cyan-500/25 bg-slate-950/75 px-3 py-1.5 text-center text-xs text-cyan-100">
                  Heard: &ldquo;{recognizedText}&rdquo;
                </p>
              )}

              {(voiceError || agentError) && (
                <p
                  role="alert"
                  className="mt-2 max-w-md rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-center text-xs text-amber-200"
                >
                  {voiceError || agentError}
                </p>
              )}
            </div>

            {/* Live Pollutant Strip */}
            <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1">
                <Wind className="h-3 w-3 text-cyan-400" aria-hidden="true" />
                PM2.5: {activeStation?.pollutants.pm25 ?? '—'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1">
                PM10: {activeStation?.pollutants.pm10 ?? '—'}
              </span>
              {weather?.humidity !== null && weather?.humidity !== undefined && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1">
                  Humidity: {weather.humidity}%
                </span>
              )}
            </div>

            {/* Push-to-Talk & Audio Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleMicToggle}
                disabled={isThinking || isTranscribing}
                aria-label={isListening ? 'Stop listening' : 'Push to talk'}
                className={`inline-flex min-h-12 items-center gap-2.5 rounded-full px-6 py-3 text-sm font-bold shadow-lg transition-all disabled:opacity-60 ${
                  isListening
                    ? 'border border-rose-300/60 bg-rose-500 text-white shadow-[0_0_25px_rgba(244,63,94,0.5)]'
                    : 'border border-cyan-300/60 bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_25px_rgba(34,211,238,0.4)] hover:brightness-110'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-5 w-5" aria-hidden="true" />
                    <span>Tap to Stop</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5" aria-hidden="true" />
                    <span>{isTranscribing ? 'Transcribing…' : 'Push to Talk'}</span>
                  </>
                )}
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-rose-400/50 bg-rose-500/20 px-4 py-2.5 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-500/30"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Stop Speaking</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute voice output' : 'Mute voice output'}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/40 hover:text-white"
              >
                {isMuted ? (
                  <>
                    <VolumeX className="h-4 w-4 text-rose-300" aria-hidden="true" />
                    <span>Muted</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <span>Voice On</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Panel: Conversation History + Input */}
          <div className="flex h-[540px] flex-col rounded-3xl border border-cyan-500/20 bg-slate-900/65 p-4 backdrop-blur-md lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-white">Conversation</h2>
              </div>
              <span className="text-[11px] text-slate-400">
                {messages.length} {messages.length === 1 ? 'message' : 'messages'}
              </span>
            </div>

            {/* Scrollable Messages */}
            <div className="my-3 flex-1 space-y-3 overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white'
                        : 'border border-slate-700/80 bg-slate-950/80 text-slate-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.provider && (
                    <span className="mt-1 px-1 text-[10px] text-slate-400">
                      Answered via {msg.provider}
                    </span>
                  )}
                </div>
              ))}
              {isThinking && (
                <div className="flex items-start">
                  <div className="rounded-2xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-xs text-cyan-200">
                    Analyzing live CPCB AQI & weather…
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Sample Queries */}
            <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => void submitQuestion(sample)}
                  disabled={isThinking}
                  className="shrink-0 rounded-full border border-slate-700/80 bg-slate-950/70 px-3 py-1 text-[11px] font-medium text-cyan-100 transition-colors hover:border-cyan-400/50 hover:bg-cyan-500/15 disabled:opacity-50"
                >
                  {sample}
                </button>
              ))}
            </div>

            {/* Text Input Alternative */}
            <form onSubmit={handleFormSubmit} className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Ask in Hindi, Hinglish, or English..."
                aria-label="Ask O2 Agent a question"
                className="min-h-11 flex-1 rounded-xl border border-slate-700 bg-slate-950/85 px-3.5 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isThinking || !inputText.trim()}
                aria-label="Send message"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 text-white transition-all hover:brightness-110 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
