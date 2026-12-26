import type { ChatHistoryTurn, FamilyStationContext } from './o2AiLogic.js';

export type O2AgentProviderName = 'gemini-vertex' | 'gemini-api' | 'groq';
export type O2AgentEmotion = 'happy' | 'idle' | 'warning';
export type O2AgentAudience = 'general' | 'children' | 'seniors' | 'family';

export interface O2AgentTrendPoint {
  aqi: number | null;
  bucketAt: string;
}

export interface O2AgentStationContext extends FamilyStationContext {
  weatherCondition?: string | null;
  humidity?: number | null;
  windKph?: number | null;
  trendPoints?: O2AgentTrendPoint[];
}

export interface O2AgentRequestBody {
  mode?: 'chat' | 'stt' | 'tts';
  question?: string;
  history?: ChatHistoryTurn[];
  stationId?: string;
  stationContext?: Partial<O2AgentStationContext>;
  userAudience?: O2AgentAudience;
  audioBase64?: string;
  audioMimeType?: string;
  text?: string;
  languageHint?: string;
}

export interface GeminiConfig {
  mode: 'vertex' | 'api-key' | 'none';
  model: string;
  project?: string;
  location?: string;
  apiKey?: string;
  credentials?: {
    client_email: string;
    private_key: string;
  };
}

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_VERTEX_LOCATION = 'us-central1';
const MAX_QUESTION_CHARS = 450;
const MAX_HISTORY_TURNS = 6;

export function parseGoogleServiceAccountCredentials(env: {
  serviceAccountJson?: string;
  clientEmail?: string;
  privateKey?: string;
}): { client_email: string; private_key: string } | undefined {
  const rawJson = env.serviceAccountJson?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        client_email?: unknown;
        private_key?: unknown;
      };
      if (
        typeof parsed.client_email === 'string' &&
        parsed.client_email.trim() &&
        typeof parsed.private_key === 'string' &&
        parsed.private_key.trim()
      ) {
        return {
          client_email: parsed.client_email.trim(),
          private_key: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    } catch {
      // Ignore malformed JSON; caller will handle missing credentials safely
    }
  }

  const email = env.clientEmail?.trim();
  const key = env.privateKey?.trim();
  if (email && key) {
    return {
      client_email: email,
      private_key: key.replace(/\\n/g, '\n'),
    };
  }

  return undefined;
}

export function resolveGeminiConfig(
  env: Record<string, string | undefined> = process.env
): GeminiConfig {
  const model = env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const project = env.GOOGLE_CLOUD_PROJECT?.trim() || env.GCP_PROJECT_ID?.trim();
  const location =
    env.GOOGLE_CLOUD_LOCATION?.trim() ||
    env.VERTEX_AI_LOCATION?.trim() ||
    DEFAULT_VERTEX_LOCATION;

  const credentials = parseGoogleServiceAccountCredentials({
    serviceAccountJson: env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON,
    clientEmail: env.GCP_SERVICE_ACCOUNT_EMAIL,
    privateKey: env.GCP_PRIVATE_KEY,
  });

  if (project) {
    return {
      mode: 'vertex',
      model,
      project,
      location,
      credentials,
    };
  }

  const apiKey = env.GEMINI_API_KEY?.trim() || env.GOOGLE_API_KEY?.trim();
  if (apiKey) {
    return {
      mode: 'api-key',
      model,
      apiKey,
    };
  }

  return { mode: 'none', model };
}

export function deriveMascotEmotion(aqi: number | null | undefined): O2AgentEmotion {
  if (typeof aqi !== 'number' || !Number.isFinite(aqi)) return 'idle';
  if (aqi > 200) return 'warning';
  if (aqi <= 100) return 'happy';
  return 'idle';
}

export function summarizeTrendDirection(points?: readonly O2AgentTrendPoint[]): string {
  if (!points || points.length < 2) return 'insufficient trend history';
  const valid = points.filter(
    (p): p is { aqi: number; bucketAt: string } =>
      typeof p.aqi === 'number' && Number.isFinite(p.aqi)
  );
  if (valid.length < 2) return 'insufficient trend history';
  const first = valid[0]!.aqi;
  const last = valid[valid.length - 1]!.aqi;
  const diff = last - first;
  if (Math.abs(diff) <= 8) return `steady around ${last} AQI over recent hours`;
  return diff > 0
    ? `worsening (+${diff} AQI from ${first} to ${last} over recent hours)`
    : `improving (${diff} AQI from ${first} to ${last} over recent hours)`;
}

export function sanitizeO2AgentHistory(history: unknown): ChatHistoryTurn[] {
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
      text: item.text.trim().slice(0, MAX_QUESTION_CHARS),
    }));
}

export function buildO2AgentSystemInstruction(): string {
  return [
    'You are O2 Agent, a friendly, calm, intelligent air-quality expert inside O2CITY.',
    'Language: Understand Hindi, English, and Hinglish seamlessly. Always reply in the same language/style the user used (clear everyday Hinglish if they write Hinglish, Hindi if Hindi, English if English).',
    'Voice-friendly style: Keep replies concise (2 to 4 short sentences), warm, natural to listen to, and free of markdown symbols like *, #, or bullet lists.',
    'Grounding rules:',
    '1. Use ONLY the provided real-time O2CITY station AQI, PM2.5, PM10, weather/temperature, and trend summary. NEVER invent AQI numbers, pollutant values, or forecasts.',
    '2. If AQI is null/unavailable or isDelayed is true, clearly tell the user that live station data is currently delayed or unavailable.',
    '3. Give practical advice tailored to children, elderly/seniors, and general users, and explain briefly why an outdoor activity (like running or kids playing) is or is not advisable.',
    '4. You are NOT a medical diagnosis tool; never claim medical certainty or guarantee safety.',
  ].join(' ');
}

export function buildO2AgentUserPrompt(params: {
  question: string;
  stationContext: O2AgentStationContext;
  userAudience?: O2AgentAudience;
}): string {
  const trendSummary = summarizeTrendDirection(params.stationContext.trendPoints);
  const contextPayload = {
    stationName: params.stationContext.stationName,
    city: params.stationContext.city,
    state: params.stationContext.state,
    aqi: params.stationContext.aqi,
    aqiCategory: params.stationContext.aqiCategory,
    pm25: params.stationContext.pollutants.pm25,
    pm10: params.stationContext.pollutants.pm10,
    tempC: params.stationContext.tempC,
    weatherCondition: params.stationContext.weatherCondition ?? null,
    humidity: params.stationContext.humidity ?? null,
    isDelayed: params.stationContext.isDelayed,
    sourceTimestamp: params.stationContext.sourceTimestamp,
    trendSummary,
    audienceFocus: params.userAudience ?? 'general',
  };

  return `User question: ${params.question}\n\nReal-time O2CITY Station & Weather Context:\n${JSON.stringify(contextPayload)}`;
}

export interface O2AgentExecutionDeps {
  geminiConfig?: GeminiConfig;
  callGemini: (opts: {
    config: GeminiConfig;
    systemInstruction: string;
    history: ChatHistoryTurn[];
    prompt: string;
    timeoutMs: number;
  }) => Promise<string>;
  callGroqFallback?: (opts: {
    question: string;
    history: ChatHistoryTurn[];
    stationContext: O2AgentStationContext;
  }) => Promise<{ status: number; body: Record<string, unknown> }>;
  timeoutMs?: number;
}

export async function executeO2AgentChat(
  params: {
    question: string;
    history?: unknown;
    stationContext: O2AgentStationContext;
    userAudience?: O2AgentAudience;
  },
  deps: O2AgentExecutionDeps
): Promise<{ status: number; body: Record<string, unknown> }> {
  const question = params.question.trim().slice(0, MAX_QUESTION_CHARS);
  if (!question) {
    return {
      status: 400,
      body: { error: 'Please ask O2 Agent a question.', code: 'EMPTY_QUESTION' },
    };
  }

  const history = sanitizeO2AgentHistory(params.history);
  const systemInstruction = buildO2AgentSystemInstruction();
  const prompt = buildO2AgentUserPrompt({
    question,
    stationContext: params.stationContext,
    userAudience: params.userAudience,
  });
  const emotion = deriveMascotEmotion(params.stationContext.aqi);
  const trendSummary = summarizeTrendDirection(params.stationContext.trendPoints);
  const geminiConfig = deps.geminiConfig ?? resolveGeminiConfig();
  const timeoutMs = deps.timeoutMs ?? 8_500;

  if (geminiConfig.mode !== 'none') {
    try {
      const answer = await deps.callGemini({
        config: geminiConfig,
        systemInstruction,
        history,
        prompt,
        timeoutMs,
      });
      const trimmed = answer.trim();
      if (trimmed) {
        return {
          status: 200,
          body: {
            answer: trimmed,
            provider: geminiConfig.mode === 'vertex' ? 'gemini-vertex' : 'gemini-api',
            model: geminiConfig.model,
            emotion,
            trendSummary,
            stationContext: params.stationContext,
          },
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini call failed';
      console.warn(
        JSON.stringify({
          event: 'o2_agent_gemini_fallback',
          mode: geminiConfig.mode,
          reason: msg.slice(0, 120),
        })
      );
    }
  }

  if (deps.callGroqFallback) {
    const groqRes = await deps.callGroqFallback({
      question,
      history,
      stationContext: params.stationContext,
    });
    if (groqRes.status === 200 && typeof groqRes.body.answer === 'string') {
      return {
        status: 200,
        body: {
          ...groqRes.body,
          provider: 'groq',
          emotion,
          trendSummary,
          stationContext: params.stationContext,
        },
      };
    }
    return groqRes;
  }

  return {
    status: 503,
    body: {
      code: 'O2_AGENT_UNCONFIGURED',
      error:
        'O2 Agent AI provider is not configured on this server yet. Configure Vertex AI (GOOGLE_CLOUD_PROJECT) or GEMINI_API_KEY / GROQ_API_KEY.',
    },
  };
}
