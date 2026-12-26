import type { StationWithAQI } from '../types/station';
import type { CompactWeatherData } from '../types/weather';

export type O2AgentMascotState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'warning'
  | 'happy';

export type O2AgentAudience = 'general' | 'children' | 'seniors' | 'family';
export type O2AgentViseme = 'rest' | 'open' | 'wide' | 'round';

export interface O2AgentStatusResponse {
  configured: boolean;
  providers: {
    geminiVertex: boolean;
    geminiApi: boolean;
    groq: boolean;
    googleVoice: boolean;
  };
  model: string;
  ttsVoice: string;
}

export interface O2AgentChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface O2AgentChatResponse {
  answer: string;
  provider: 'gemini-vertex' | 'gemini-api' | 'groq';
  model?: string;
  emotion: 'happy' | 'idle' | 'warning';
  trendSummary?: string;
}

export interface O2AgentSttResponse {
  transcript: string;
  confidence: number | null;
  provider: string;
}

export interface O2AgentTtsResponse {
  audioContent: string;
  mimeType: string;
  voiceName: string;
  provider: string;
}

export async function fetchO2AgentStatus(): Promise<O2AgentStatusResponse | null> {
  try {
    const res = await fetch('/api/o2-agent', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as O2AgentStatusResponse;
  } catch {
    return null;
  }
}

export async function sendO2AgentMessage(params: {
  question: string;
  history: O2AgentChatTurn[];
  station: StationWithAQI | null;
  weather: CompactWeatherData | null;
  userAudience: O2AgentAudience;
}): Promise<O2AgentChatResponse> {
  const res = await fetch('/api/o2-agent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      mode: 'chat',
      question: params.question,
      history: params.history.slice(-6),
      stationId: params.station?.stationId,
      userAudience: params.userAudience,
      stationContext: params.station
        ? {
            stationId: params.station.stationId,
            stationName: params.station.stationName,
            city: params.station.city,
            state: params.station.state,
            aqi: params.station.aqi,
            aqiCategory: params.station.aqiCategory,
            tempC: params.weather?.tempC ?? null,
            weatherCondition: params.weather?.conditionText ?? null,
            humidity: params.weather?.humidity ?? null,
            windKph: params.weather?.windKph ?? null,
            sourceTimestamp: params.station.sourceTimestamp,
            fetchedAt: params.station.fetchedAt,
            isDelayed: params.station.dataStatus !== 'live',
            pollutants: params.station.pollutants,
          }
        : undefined,
    }),
  });

  const data = (await res.json()) as Partial<O2AgentChatResponse> & { error?: string };
  if (!res.ok || !data.answer) {
    throw new Error(data.error || 'O2 Agent could not respond right now.');
  }

  return {
    answer: data.answer,
    provider: data.provider ?? 'groq',
    model: data.model,
    emotion: data.emotion ?? 'idle',
    trendSummary: data.trendSummary,
  };
}

export async function transcribeAudioWithO2Agent(params: {
  audioBase64: string;
  audioMimeType: string;
  languageHint?: string;
}): Promise<O2AgentSttResponse> {
  const res = await fetch('/api/o2-agent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      mode: 'stt',
      audioBase64: params.audioBase64,
      audioMimeType: params.audioMimeType,
      languageHint: params.languageHint ?? 'hi-IN',
    }),
  });

  const data = (await res.json()) as Partial<O2AgentSttResponse> & {
    code?: string;
    error?: string;
  };
  if (!res.ok) {
    const err = new Error(data.error || 'Speech recognition failed.') as Error & { code?: string };
    err.code = data.code;
    throw err;
  }

  return {
    transcript: data.transcript ?? '',
    confidence: data.confidence ?? null,
    provider: data.provider ?? 'google-stt',
  };
}

export async function synthesizeSpeechWithO2Agent(text: string): Promise<O2AgentTtsResponse> {
  const res = await fetch('/api/o2-agent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      mode: 'tts',
      text,
    }),
  });

  const data = (await res.json()) as Partial<O2AgentTtsResponse> & {
    code?: string;
    error?: string;
  };
  if (!res.ok || !data.audioContent) {
    const err = new Error(data.error || 'Speech synthesis failed.') as Error & { code?: string };
    err.code = data.code;
    throw err;
  }

  return {
    audioContent: data.audioContent,
    mimeType: data.mimeType ?? 'audio/mp3',
    voiceName: data.voiceName ?? 'hi-IN-Neural2-B',
    provider: data.provider ?? 'google-tts',
  };
}
