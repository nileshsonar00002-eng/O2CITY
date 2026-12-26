import { GoogleGenAI } from '@google/genai';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  isGoogleVoiceConfigured,
  synthesizeSpeechWithGoogle,
  transcribeSpeechWithGoogle,
} from './_lib/googleCloudVoice.js';
import {
  executeO2AgentChat,
  resolveGeminiConfig,
  type GeminiConfig,
  type O2AgentRequestBody,
  type O2AgentStationContext,
  type O2AgentTrendPoint,
} from './_lib/o2AgentLogic.js';
import {
  computeCategoryFromAqi,
  computeIsDelayed,
  executeFamilyChat,
  sanitizeStationContext,
} from './_lib/o2AiLogic.js';
import { getSupabaseAdminClient } from './_lib/supabaseAdmin.js';
import { fetchCompactWeather } from './_lib/weather.js';

interface StationRow {
  station_id: string;
  station_name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
}

interface LatestRow {
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  o3: number | null;
  nh3: number | null;
  source_timestamp: string | null;
  fetched_at: string | null;
  data_status: string | null;
}

interface HistoryRow {
  aqi: number | null;
  bucket_at: string;
}

async function resolveO2AgentContext(
  stationId: string | undefined,
  fallback?: Partial<O2AgentStationContext> | null
): Promise<O2AgentStationContext> {
  const base = sanitizeStationContext(fallback);
  const sanitizedFallback: O2AgentStationContext = {
    ...base,
    weatherCondition:
      typeof fallback?.weatherCondition === 'string' ? fallback.weatherCondition.slice(0, 80) : null,
    humidity:
      typeof fallback?.humidity === 'number' && Number.isFinite(fallback.humidity)
        ? fallback.humidity
        : null,
    windKph:
      typeof fallback?.windKph === 'number' && Number.isFinite(fallback.windKph)
        ? fallback.windKph
        : null,
    trendPoints: Array.isArray(fallback?.trendPoints) ? fallback.trendPoints.slice(-12) : undefined,
  };

  const trimmedId = typeof stationId === 'string' ? stationId.trim().slice(0, 120) : '';
  if (!trimmedId) return sanitizedFallback;

  const supabase = getSupabaseAdminClient();
  if (!supabase) return sanitizedFallback;

  try {
    const [stationRes, latestRes, historyRes] = await Promise.all([
      supabase
        .from('stations')
        .select('station_id, station_name, city, state, latitude, longitude')
        .eq('station_id', trimmedId)
        .maybeSingle(),
      supabase
        .from('aqi_latest')
        .select('aqi, pm25, pm10, no2, so2, co, o3, nh3, source_timestamp, fetched_at, data_status')
        .eq('station_id', trimmedId)
        .maybeSingle(),
      supabase
        .from('aqi_history')
        .select('aqi, bucket_at')
        .eq('station_id', trimmedId)
        .order('bucket_at', { ascending: false })
        .limit(8),
    ]);

    const stationRow = stationRes.data as StationRow | null;
    const latestRow = latestRes.data as LatestRow | null;
    if (!stationRow) return sanitizedFallback;

    let tempC = sanitizedFallback.tempC;
    let weatherCondition = sanitizedFallback.weatherCondition ?? null;
    let humidity = sanitizedFallback.humidity ?? null;
    let windKph = sanitizedFallback.windKph ?? null;

    if (
      tempC === null &&
      Number.isFinite(stationRow.latitude) &&
      Number.isFinite(stationRow.longitude)
    ) {
      try {
        const weather = await Promise.race([
          fetchCompactWeather(stationRow.latitude, stationRow.longitude),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('WEATHER_FAST_TIMEOUT')), 2_000)
          ),
        ]);
        tempC = weather.tempC;
        weatherCondition = weather.conditionText;
        humidity = weather.humidity;
        windKph = weather.windKph;
      } catch {
        // Keep null weather if WeatherAPI is slow/unavailable
      }
    }

    const aqi =
      typeof latestRow?.aqi === 'number' && Number.isFinite(latestRow.aqi) ? latestRow.aqi : null;
    const sourceTimestamp = latestRow?.source_timestamp ?? null;
    const fetchedAt = latestRow?.fetched_at ?? null;
    const trendPoints: O2AgentTrendPoint[] = ((historyRes.data ?? []) as HistoryRow[])
      .slice()
      .reverse()
      .map((h) => ({ aqi: h.aqi, bucketAt: h.bucket_at }));

    return {
      stationId: stationRow.station_id,
      stationName: stationRow.station_name,
      city: stationRow.city,
      state: stationRow.state,
      aqi,
      aqiCategory: computeCategoryFromAqi(aqi),
      tempC,
      weatherCondition,
      humidity,
      windKph,
      sourceTimestamp,
      fetchedAt,
      isDelayed:
        latestRow?.data_status === 'delayed' || computeIsDelayed(sourceTimestamp, fetchedAt),
      trendPoints: trendPoints.length > 0 ? trendPoints : sanitizedFallback.trendPoints,
      pollutants: {
        pm25: latestRow?.pm25 ?? null,
        pm10: latestRow?.pm10 ?? null,
        no2: latestRow?.no2 ?? null,
        so2: latestRow?.so2 ?? null,
        co: latestRow?.co ?? null,
        o3: latestRow?.o3 ?? null,
        nh3: latestRow?.nh3 ?? null,
      },
    };
  } catch {
    return sanitizedFallback;
  }
}

async function callGeminiSdk(opts: {
  config: GeminiConfig;
  systemInstruction: string;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  prompt: string;
  timeoutMs: number;
}): Promise<string> {
  const client =
    opts.config.mode === 'vertex'
      ? new GoogleGenAI({
          vertexai: true,
          project: opts.config.project!,
          location: opts.config.location!,
          ...(opts.config.credentials
            ? { googleAuthOptions: { credentials: opts.config.credentials } }
            : {}),
        })
      : new GoogleGenAI({ apiKey: opts.config.apiKey! });

  const contents = [
    ...opts.history.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    })),
    { role: 'user', parts: [{ text: opts.prompt }] },
  ];

  const response = await Promise.race([
    client.models.generateContent({
      model: opts.config.model,
      contents,
      config: {
        systemInstruction: opts.systemInstruction,
        temperature: 0.3,
        maxOutputTokens: 320,
      },
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), opts.timeoutMs)
    ),
  ]);

  return response.text ?? '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const geminiConfig = resolveGeminiConfig();
    const groqConfigured = Boolean(process.env.GROQ_API_KEY?.trim());
    const voiceConfigured = isGoogleVoiceConfigured();

    res.status(200).json({
      configured: geminiConfig.mode !== 'none' || groqConfigured,
      providers: {
        geminiVertex: geminiConfig.mode === 'vertex',
        geminiApi: geminiConfig.mode === 'api-key',
        groq: groqConfigured,
        googleVoice: voiceConfigured,
      },
      model: geminiConfig.model,
      ttsVoice: process.env.GOOGLE_TTS_VOICE?.trim() || 'hi-IN-Neural2-B',
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = (req.body ?? {}) as O2AgentRequestBody;

  if (body.mode === 'stt') {
    const stt = await transcribeSpeechWithGoogle({
      audioBase64: typeof body.audioBase64 === 'string' ? body.audioBase64 : '',
      audioMimeType: typeof body.audioMimeType === 'string' ? body.audioMimeType : undefined,
      languageHint: typeof body.languageHint === 'string' ? body.languageHint : undefined,
    });
    res.status(stt.status).json(stt.body);
    return;
  }

  if (body.mode === 'tts') {
    const tts = await synthesizeSpeechWithGoogle({
      text: typeof body.text === 'string' ? body.text : '',
    });
    res.status(tts.status).json(tts.body);
    return;
  }

  const stationContext = await resolveO2AgentContext(body.stationId, body.stationContext);
  const result = await executeO2AgentChat(
    {
      question: typeof body.question === 'string' ? body.question : '',
      history: body.history,
      stationContext,
      userAudience: body.userAudience,
    },
    {
      callGemini: callGeminiSdk,
      callGroqFallback: ({ question, history, stationContext: st }) =>
        executeFamilyChat({ question, history, stationContext: st }),
    }
  );

  res.status(result.status).json(result.body);
}
