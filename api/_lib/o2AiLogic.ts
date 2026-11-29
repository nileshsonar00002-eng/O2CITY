export interface AnalyticsAIContext {
  nationalAvgAqi: number | null;
  nationalCategory: string;
  activeStations: number;
  monitoredCities: number;
  veryPoorPlusCount: number;
  veryPoorPlusPct: number;
  changePct12h: number | null;
  dominantPollutant: string | null;
  worstStates: Array<{ state: string; averageAqi: number; changePct?: number | null }>;
  cleanestStates: Array<{ state: string; averageAqi: number; changePct?: number | null }>;
  forecastDirection: string;
}

export interface FamilyStationContext {
  stationId?: string;
  stationName: string;
  city: string;
  state: string;
  aqi: number | null;
  aqiCategory: string;
  tempC: number | null;
  sourceTimestamp: string | null;
  fetchedAt?: string | null;
  isDelayed: boolean;
  pollutants: {
    pm25: number | null;
    pm10: number | null;
    no2: number | null;
    so2: number | null;
    co: number | null;
    o3: number | null;
    nh3?: number | null;
  };
}

export interface FamilyMemberSummary {
  ageGroup: string;
  gender?: string;
  sensitivity?: string;
}

export interface FamilyProfileContext {
  ageGroup: string;
  exactAge?: string;
  gender?: string;
  routine?: string;
  activities?: string[];
  members?: FamilyMemberSummary[];
  familyMembers: {
    children: number;
    adults: number;
    seniors: number;
  };
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface O2AIPlanCard {
  period: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'AT HOME';
  recommendation: string;
  whatToDo: string;
  whatToAvoid: string;
  why: string;
}

export interface AirwatchRequestBody {
  mode?: 'story' | 'ask' | 'family_chat' | 'family_plan';
  question?: string;
  history?: ChatHistoryTurn[];
  context?: AnalyticsAIContext;
  stationId?: string;
  stationContext?: FamilyStationContext;
  familyProfile?: FamilyProfileContext;
}

export interface AIHandlerResult {
  status: number;
  body: Record<string, unknown>;
}

export const GROQ_CHAT_COMPLETIONS_URL =
  'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
const PREFERRED_GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3-32b',
  'meta-llama/llama-4-scout-17b-16e-instruct',
] as const;
const NON_CHAT_MODEL_PATTERN = /(whisper|tts|guard|safeguard|embed|orpheus)/i;
const MAX_HISTORY_TURNS = 6;
const MAX_MESSAGE_CHARS = 350;
const STALE_MINUTES_THRESHOLD = 180;

let cachedDiscoveredGroqModel: string | null = null;

export function computeCategoryFromAqi(aqi: number | null): string {
  if (aqi === null || !Number.isFinite(aqi)) return 'Unavailable';
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

export function computeIsDelayed(
  sourceTimestamp: string | null | undefined,
  fetchedAt?: string | null,
  thresholdMinutes = STALE_MINUTES_THRESHOLD
): boolean {
  const ts = sourceTimestamp || fetchedAt;
  if (!ts) return true;
  const ms = Date.parse(ts);
  if (!Number.isFinite(ms)) return true;
  return Date.now() - ms > thresholdMinutes * 60_000;
}

function toFiniteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function sanitizeStationContext(
  raw?: Partial<FamilyStationContext> | null
): FamilyStationContext {
  const aqi = toFiniteOrNull(raw?.aqi);
  const sourceTimestamp = typeof raw?.sourceTimestamp === 'string' ? raw.sourceTimestamp : null;
  const fetchedAt = typeof raw?.fetchedAt === 'string' ? raw.fetchedAt : null;

  return {
    stationId: typeof raw?.stationId === 'string' ? raw.stationId.slice(0, 120) : undefined,
    stationName:
      typeof raw?.stationName === 'string' && raw.stationName.trim()
        ? raw.stationName.trim().slice(0, 120)
        : 'Unavailable',
    city:
      typeof raw?.city === 'string' && raw.city.trim() ? raw.city.trim().slice(0, 80) : 'India',
    state: typeof raw?.state === 'string' ? raw.state.trim().slice(0, 80) : '',
    aqi,
    aqiCategory: computeCategoryFromAqi(aqi),
    tempC: toFiniteOrNull(raw?.tempC),
    sourceTimestamp,
    fetchedAt,
    isDelayed:
      typeof raw?.isDelayed === 'boolean' && !sourceTimestamp && !fetchedAt
        ? raw.isDelayed
        : computeIsDelayed(sourceTimestamp, fetchedAt),
    pollutants: {
      pm25: toFiniteOrNull(raw?.pollutants?.pm25),
      pm10: toFiniteOrNull(raw?.pollutants?.pm10),
      no2: toFiniteOrNull(raw?.pollutants?.no2),
      so2: toFiniteOrNull(raw?.pollutants?.so2),
      co: toFiniteOrNull(raw?.pollutants?.co),
      o3: toFiniteOrNull(raw?.pollutants?.o3),
      nh3: toFiniteOrNull(raw?.pollutants?.nh3),
    },
  };
}

export function sanitizeFamilyProfile(
  raw?: Partial<FamilyProfileContext> | null
): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;

  const exactAge =
    typeof raw.exactAge === 'string' && raw.exactAge.trim()
      ? raw.exactAge.trim().slice(0, 12)
      : undefined;
  const gender =
    typeof raw.gender === 'string' && raw.gender.trim()
      ? raw.gender.trim().slice(0, 24)
      : undefined;

  const sanitizedMembers = Array.isArray(raw.members)
    ? raw.members
        .filter((m): m is FamilyMemberSummary => Boolean(m) && typeof m === 'object')
        .slice(0, 10)
        .map((m) => ({
          ageGroup: typeof m.ageGroup === 'string' ? m.ageGroup.trim().slice(0, 24) : 'adult',
          ...(typeof m.gender === 'string' && m.gender.trim()
            ? { gender: m.gender.trim().slice(0, 24) }
            : {}),
          ...(typeof m.sensitivity === 'string' && m.sensitivity.trim() && m.sensitivity !== 'none'
            ? { sensitivity: m.sensitivity.trim().slice(0, 32) }
            : {}),
        }))
    : undefined;

  return {
    ageGroup: typeof raw.ageGroup === 'string' ? raw.ageGroup.trim().slice(0, 40) : 'Adults',
    ...(exactAge ? { exactAge } : {}),
    ...(gender ? { gender } : {}),
    ...(typeof raw.routine === 'string' && raw.routine.trim()
      ? { routine: raw.routine.trim().slice(0, 40) }
      : {}),
    ...(Array.isArray(raw.activities) && raw.activities.length > 0
      ? {
          activities: raw.activities
            .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
            .slice(0, 8)
            .map((a) => a.trim().slice(0, 40)),
        }
      : {}),
    ...(sanitizedMembers && sanitizedMembers.length > 0 ? { members: sanitizedMembers } : {}),
    familyMembers: {
      children: Math.min(10, Math.max(0, Number(raw.familyMembers?.children ?? 0) || 0)),
      adults: Math.min(10, Math.max(0, Number(raw.familyMembers?.adults ?? 1) || 0)),
      seniors: Math.min(10, Math.max(0, Number(raw.familyMembers?.seniors ?? 0) || 0)),
    },
  };
}

export function sanitizeChatHistory(history: unknown): ChatHistoryTurn[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      (item): item is ChatHistoryTurn =>
        Boolean(item) &&
        typeof item === 'object' &&
        ((item as ChatHistoryTurn).role === 'user' ||
          (item as ChatHistoryTurn).role === 'assistant') &&
        typeof (item as ChatHistoryTurn).text === 'string' &&
        (item as ChatHistoryTurn).text.trim().length > 0
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, MAX_MESSAGE_CHARS),
    }));
}

export function buildDeterministicExplanation(
  ctx: AnalyticsAIContext,
  question?: string
): string {
  const aqiPart =
    ctx.nationalAvgAqi !== null
      ? `India's national average AQI is ${ctx.nationalAvgAqi} (${ctx.nationalCategory}) across ${ctx.activeStations} monitoring stations in ${ctx.monitoredCities} cities, with ${ctx.veryPoorPlusCount} stations (${ctx.veryPoorPlusPct}%) in Very Poor or Severe levels.`
      : `O2CITY is tracking ${ctx.activeStations} stations across ${ctx.monitoredCities} cities.`;

  const trendPart =
    ctx.changePct12h !== null
      ? `Over the available historical window, national AQI shifted by ${ctx.changePct12h > 0 ? `+${ctx.changePct12h}` : ctx.changePct12h}%${ctx.dominantPollutant ? `, driven primarily by ${ctx.dominantPollutant}` : ''}.`
      : ctx.dominantPollutant
        ? `${ctx.dominantPollutant} is currently the leading pollutant across reporting stations.`
        : '';

  const worst = ctx.worstStates[0];
  const clean = ctx.cleanestStates[0];
  const geoPart =
    worst && clean
      ? `${worst.state} (${worst.averageAqi} AQI) is among the most polluted states, while ${clean.state} (${clean.averageAqi} AQI) remains comparatively cleaner.`
      : '';

  const outlookPart =
    ctx.forecastDirection && ctx.forecastDirection !== 'unavailable'
      ? `Near-term statistical outlook points toward ${ctx.forecastDirection} conditions.`
      : '';

  if (question && question.toLowerCase().includes('state') && ctx.worstStates.length > 0) {
    const topList = ctx.worstStates
      .slice(0, 3)
      .map(
        (s) =>
          `${s.state} (${s.averageAqi}${typeof s.changePct === 'number' ? `, ${s.changePct > 0 ? `+${s.changePct}` : s.changePct}%` : ''})`
      )
      .join(', ');
    return `Highest state-level averages right now are ${topList}. ${trendPart} ${outlookPart}`.trim();
  }

  return [aqiPart, trendPart, geoPart, outlookPart].filter(Boolean).join(' ');
}

export interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface CallGroqOptions {
  apiKey: string | undefined;
  model?: string;
  messages: GroqMessage[];
  temperature: number;
  maxTokens: number;
  jsonMode?: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

type CallGroqOutcome =
  | { ok: true; text: string; model: string }
  | { ok: false; status: number; code: string; error: string };

export function resolveGroqModel(override?: string): string {
  const trimmedOverride = override?.trim();
  if (trimmedOverride) return trimmedOverride;
  const envModel = process.env.GROQ_MODEL?.trim();
  return envModel || DEFAULT_GROQ_MODEL;
}

function mapGroqHttpError(status: number): {
  status: number;
  code: string;
  error: string;
} {
  if (status === 401) {
    return {
      status: 502,
      code: 'GROQ_UNAUTHORIZED',
      error: 'O2 AI authentication is invalid or missing on the server.',
    };
  }
  if (status === 403) {
    return {
      status: 502,
      code: 'GROQ_FORBIDDEN',
      error: 'O2 AI access is currently restricted on the server.',
    };
  }
  if (status === 429) {
    return {
      status: 429,
      code: 'GROQ_RATE_LIMITED',
      error: 'O2 is receiving too many requests right now. Please wait a moment and try again.',
    };
  }
  if (status === 400) {
    return {
      status: 400,
      code: 'GROQ_BAD_REQUEST',
      error: 'O2 could not process this AI request. Please check your input or model configuration.',
    };
  }
  if (status === 404) {
    return {
      status: 502,
      code: 'GROQ_NOT_FOUND',
      error: 'Configured O2 AI model or endpoint was not found.',
    };
  }
  if (status === 500 || status === 502 || status === 503) {
    return {
      status: 502,
      code: 'GROQ_UPSTREAM_ERROR',
      error: 'O2 AI upstream service is temporarily unavailable. Please try again.',
    };
  }
  return {
    status: 502,
    code: `GROQ_HTTP_${status}`,
    error: 'O2 could not reach the AI service right now. Please try again.',
  };
}

async function discoverActiveGroqModel(
  apiKey: string,
  excludeModel: string,
  fetchFn: typeof fetch
): Promise<string | null> {
  try {
    const res = await fetchFn(GROQ_MODELS_URL, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      data?: Array<{ id?: string; active?: boolean }>;
    };
    const candidates = (payload.data ?? [])
      .filter(
        (m): m is { id: string; active?: boolean } =>
          typeof m.id === 'string' &&
          m.id.trim().length > 0 &&
          m.active !== false &&
          m.id !== excludeModel &&
          !NON_CHAT_MODEL_PATTERN.test(m.id)
      )
      .map((m) => m.id.trim());

    if (candidates.length === 0) return null;

    for (const preferred of PREFERRED_GROQ_MODELS) {
      if (candidates.includes(preferred)) {
        return preferred;
      }
    }
    return candidates[0] ?? null;
  } catch {
    return null;
  }
}

async function postGroqCompletion(
  apiKey: string,
  model: string,
  opts: CallGroqOptions,
  fetchFn: typeof fetch
): Promise<Response> {
  return fetchFn(GROQ_CHAT_COMPLETIONS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 8_500),
    body: JSON.stringify({
      model,
      messages: opts.messages,
      temperature: opts.temperature,
      max_tokens: opts.maxTokens,
      ...(opts.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
}

async function callGroq(opts: CallGroqOptions): Promise<CallGroqOutcome> {
  const apiKey = opts.apiKey?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      code: 'GROQ_ENV_MISSING',
      error: 'O2 AI assistant is not configured on this server yet.',
    };
  }

  let model = !opts.model && cachedDiscoveredGroqModel
    ? cachedDiscoveredGroqModel
    : resolveGroqModel(opts.model);
  const fetchFn = opts.fetchImpl ?? fetch;

  try {
    let groqRes = await postGroqCompletion(apiKey, model, opts, fetchFn);

    if (groqRes.status === 404) {
      const discovered = await discoverActiveGroqModel(apiKey, model, fetchFn);
      if (discovered) {
        model = discovered;
        if (!opts.model) {
          cachedDiscoveredGroqModel = discovered;
        }
        groqRes = await postGroqCompletion(apiKey, model, opts, fetchFn);
      }
    }

    if (!groqRes.ok) {
      const mapped = mapGroqHttpError(groqRes.status);
      return { ok: false, ...mapped };
    }

    const data = (await groqRes.json()) as {
      choices?: Array<{
        message?: { content?: string | null };
      }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return {
        ok: false,
        status: 502,
        code: 'GROQ_EMPTY_RESPONSE',
        error: 'O2 received an empty response. Please try again.',
      };
    }

    return { ok: true, text, model };
  } catch {
    return {
      ok: false,
      status: 502,
      code: 'GROQ_NETWORK_ERROR',
      error: 'O2 timed out while thinking. Please try again.',
    };
  }
}

export async function executeFamilyChat(params: {
  question: string;
  history?: unknown;
  stationContext: FamilyStationContext;
  familyProfile?: Partial<FamilyProfileContext> | null;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}): Promise<AIHandlerResult> {
  const question = params.question.trim().slice(0, MAX_MESSAGE_CHARS);
  if (!question) {
    return { status: 400, body: { error: 'Please enter a question for O2.' } };
  }

  const systemInstruction = [
    'You are O2, "Your Personal Family Air Assistant" inside O2CITY.',
    'Tone: friendly, calm, intelligent, practical, trustworthy, using simple everyday English (or simple Hindi/English if the user writes in Hindi/Hinglish).',
    'Rules you MUST follow:',
    '1. Give a short, direct answer first (3 to 5 sentences total). Avoid sounding like a technical AQI report.',
    '2. Refer to the actual measured AQI, category, station name, and available temperature.',
    '3. Consider the family profile (age group, optional age, routine, activities, children/adults/seniors counts) and give extra caution for children and senior citizens without unsupported medical claims.',
    '4. When outdoor activity should be limited, suggest a practical indoor or lower-exposure alternative.',
    '5. You are NOT a medical diagnosis tool. Never guarantee outdoor activity is safe and never make gender-based medical assumptions.',
    '6. Use ONLY the provided measured station readings and WeatherAPI temperature. Never invent AQI values, temperatures, pollutant values, or hourly forecasts.',
    '7. If isDelayed is true or AQI is null/unavailable, clearly warn the user that station readings are delayed/stale or unavailable.',
    '8. If tempC is null, state temperature is unavailable or omit temperature—never guess it.',
  ].join(' ');

  const sanitizedProfile = sanitizeFamilyProfile(params.familyProfile);
  const priorTurns: GroqMessage[] = sanitizeChatHistory(params.history).map((turn) => ({
    role: turn.role,
    content: turn.text,
  }));

  const currentPrompt = `User question: ${question}

Measured Station Context:
${JSON.stringify(params.stationContext)}

Household Profile:
${JSON.stringify(sanitizedProfile ?? {})}`;

  const result = await callGroq({
    apiKey: params.apiKey ?? process.env.GROQ_API_KEY,
    model: params.model,
    messages: [
      { role: 'system', content: systemInstruction },
      ...priorTurns,
      { role: 'user', content: currentPrompt },
    ],
    temperature: 0.25,
    maxTokens: 450,
    fetchImpl: params.fetchImpl,
  });

  if (!result.ok) {
    return {
      status: result.status,
      body: { error: result.error, code: result.code },
    };
  }

  return {
    status: 200,
    body: {
      answer: result.text,
      source: 'groq',
      stationContext: params.stationContext,
    },
  };
}

const PLAN_PERIODS: Array<'MORNING' | 'AFTERNOON' | 'EVENING' | 'AT HOME'> = [
  'MORNING',
  'AFTERNOON',
  'EVENING',
  'AT HOME',
];

function parsePlanJson(rawText: string): O2AIPlanCard[] | null {
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as {
      plan?: Array<Partial<O2AIPlanCard>>;
    };
    if (!parsed || !Array.isArray(parsed.plan)) return null;

    const byPeriod = new Map<string, Partial<O2AIPlanCard>>();
    for (const item of parsed.plan) {
      if (item && typeof item.period === 'string') {
        byPeriod.set(item.period.toUpperCase().trim(), item);
      }
    }

    const normalized: O2AIPlanCard[] = [];
    for (const period of PLAN_PERIODS) {
      const entry = byPeriod.get(period);
      if (
        !entry ||
        typeof entry.recommendation !== 'string' ||
        typeof entry.whatToDo !== 'string' ||
        typeof entry.whatToAvoid !== 'string' ||
        typeof entry.why !== 'string'
      ) {
        return null;
      }
      normalized.push({
        period,
        recommendation: entry.recommendation.trim().slice(0, 160),
        whatToDo: entry.whatToDo.trim().slice(0, 120),
        whatToAvoid: entry.whatToAvoid.trim().slice(0, 120),
        why: entry.why.trim().slice(0, 260),
      });
    }

    return normalized;
  } catch {
    return null;
  }
}

export async function executeFamilyPlan(params: {
  stationContext: FamilyStationContext;
  familyProfile?: Partial<FamilyProfileContext> | null;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}): Promise<AIHandlerResult> {
  const systemInstruction = [
    'You are O2, Your Personal Family Air Assistant inside O2CITY.',
    'Generate a concise, practical daily air-awareness plan organized into exactly 4 periods: MORNING, AFTERNOON, EVENING, AT HOME.',
    'Return ONLY valid JSON matching: {"plan":[{"period":"MORNING","recommendation":"...","whatToDo":"...","whatToAvoid":"...","why":"..."},...]}.',
    'Rules:',
    '1. Base advice strictly on the provided measured AQI, pollutants, temperature (if non-null), freshness (isDelayed), and family profile.',
    '2. Keep each field ultra-crisp, punchy, and scannable (recommendation <= 10 words; whatToDo <= 6 words; whatToAvoid <= 6 words; why <= 22 words). Avoid long paragraphs.',
    '3. Do NOT fabricate an AQI forecast or claim a future hour will have cleaner air without forecast data.',
    '4. Clearly distinguish measured data from general guidance in "why". If isDelayed is true, mention that station data is delayed/stale. If tempC is null, do not mention a temperature number.',
    '5. Give extra caution if children or seniors are present. Never give medical diagnoses or make gender-based medical assumptions.',
  ].join(' ');

  const sanitizedProfile = sanitizeFamilyProfile(params.familyProfile);
  const prompt = `Measured Station Context:
${JSON.stringify(params.stationContext)}

Household Profile:
${JSON.stringify(sanitizedProfile ?? {})}`;

  const result = await callGroq({
    apiKey: params.apiKey ?? process.env.GROQ_API_KEY,
    model: params.model,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: prompt },
    ],
    temperature: 0.25,
    maxTokens: 700,
    jsonMode: true,
    fetchImpl: params.fetchImpl,
  });

  if (!result.ok) {
    return {
      status: result.status,
      body: { error: result.error, code: result.code },
    };
  }

  const plan = parsePlanJson(result.text);
  if (!plan) {
    return {
      status: 502,
      body: {
        error: 'O2 received an invalid daily plan format. Showing measured baseline plan.',
        code: 'GROQ_INVALID_PLAN',
      },
    };
  }

  return {
    status: 200,
    body: {
      plan,
      source: 'groq',
      stationContext: params.stationContext,
    },
  };
}

export async function executeAnalyticsAI(params: {
  question?: string;
  context?: AnalyticsAIContext;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}): Promise<AIHandlerResult> {
  const ctx = params.context;
  if (!ctx || typeof ctx !== 'object') {
    return { status: 400, body: { error: 'Structured analytics context is required.' } };
  }

  const question = typeof params.question === 'string' ? params.question.trim().slice(0, 350) : '';
  const fallbackAnswer = buildDeterministicExplanation(ctx, question);

  const systemInstruction =
    'You are O2CITY Air Quality Intelligence. Explain air quality concisely in 2 to 4 plain sentences using ONLY the structured JSON metrics provided. NEVER invent numbers, percentages, forecasts, or locations not present in the JSON.';

  const userPrompt = question
    ? `Question: ${question}\n\nVerified O2CITY Analytics JSON:\n${JSON.stringify(ctx)}`
    : `Summarize what changed, what is driving today's air quality, which areas are most affected, and what users should understand.\n\nVerified O2CITY Analytics JSON:\n${JSON.stringify(ctx)}`;

  const result = await callGroq({
    apiKey: params.apiKey ?? process.env.GROQ_API_KEY,
    model: params.model,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.2,
    maxTokens: 280,
    timeoutMs: 8_500,
    fetchImpl: params.fetchImpl,
  });

  if (!result.ok) {
    return {
      status: 200,
      body: { answer: fallbackAnswer, source: 'deterministic' },
    };
  }

  return {
    status: 200,
    body: { answer: result.text, source: 'groq' },
  };
}
