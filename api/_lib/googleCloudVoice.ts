import { GoogleAuth } from 'google-auth-library';

const GOOGLE_STT_URL = 'https://speech.googleapis.com/v1/speech:recognize';
const GOOGLE_TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const DEFAULT_TTS_VOICE = 'hi-IN-Neural2-B';
const MAX_AUDIO_BASE64_CHARS = 6_000_000;
const MAX_TTS_TEXT_CHARS = 1_000;

function parseServiceAccountCredentials(env: {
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
      // Ignore malformed JSON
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

export interface GoogleVoiceAuthResult {
  headers: Record<string, string>;
  querySuffix: string;
}

export function isGoogleVoiceConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  const hasServiceAccount = Boolean(
    parseServiceAccountCredentials({
      serviceAccountJson: env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON,
      clientEmail: env.GCP_SERVICE_ACCOUNT_EMAIL,
      privateKey: env.GCP_PRIVATE_KEY,
    })
  );
  const hasApiKey = Boolean(env.GOOGLE_CLOUD_API_KEY?.trim());
  return hasServiceAccount || hasApiKey;
}

async function resolveGoogleVoiceAuth(
  env: Record<string, string | undefined> = process.env
): Promise<GoogleVoiceAuthResult | null> {
  const credentials = parseServiceAccountCredentials({
    serviceAccountJson: env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON,
    clientEmail: env.GCP_SERVICE_ACCOUNT_EMAIL,
    privateKey: env.GCP_PRIVATE_KEY,
  });

  if (credentials) {
    const auth = new GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
    const client = await auth.getClient();
    const tokenResponse = await client.getAccessToken();
    const token = typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token;
    if (token) {
      return {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        querySuffix: '',
      };
    }
  }

  const apiKey = env.GOOGLE_CLOUD_API_KEY?.trim();
  if (apiKey) {
    return {
      headers: { 'Content-Type': 'application/json' },
      querySuffix: `?key=${encodeURIComponent(apiKey)}`,
    };
  }

  return null;
}

export function inferSttEncoding(mimeType?: string): {
  encoding: string;
  sampleRateHertz?: number;
} {
  const lower = (mimeType ?? '').toLowerCase();
  if (lower.includes('ogg')) return { encoding: 'OGG_OPUS', sampleRateHertz: 48000 };
  if (lower.includes('wav') || lower.includes('pcm')) return { encoding: 'LINEAR16' };
  if (lower.includes('mp3') || lower.includes('mpeg')) return { encoding: 'MP3' };
  if (lower.includes('flac')) return { encoding: 'FLAC' };
  return { encoding: 'WEBM_OPUS', sampleRateHertz: 48000 };
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/[*_`#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TTS_TEXT_CHARS);
}

export async function transcribeSpeechWithGoogle(params: {
  audioBase64: string;
  audioMimeType?: string;
  languageHint?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const cleanedBase64 = params.audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanedBase64 || cleanedBase64.length > MAX_AUDIO_BASE64_CHARS) {
    return {
      status: 400,
      body: {
        code: 'INVALID_AUDIO_PAYLOAD',
        error: 'Audio recording is empty or exceeds the size limit.',
      },
    };
  }

  const auth = await resolveGoogleVoiceAuth();
  if (!auth) {
    return {
      status: 503,
      body: {
        code: 'GOOGLE_VOICE_NOT_CONFIGURED',
        error: 'Google Cloud Speech-to-Text is not configured on this server yet.',
      },
    };
  }

  const { encoding, sampleRateHertz } = inferSttEncoding(params.audioMimeType);
  const primaryLang = params.languageHint?.trim() || 'hi-IN';
  const fetchFn = params.fetchImpl ?? fetch;

  try {
    const res = await fetchFn(`${GOOGLE_STT_URL}${auth.querySuffix}`, {
      method: 'POST',
      headers: auth.headers,
      signal: AbortSignal.timeout(8_500),
      body: JSON.stringify({
        config: {
          encoding,
          ...(sampleRateHertz ? { sampleRateHertz } : {}),
          languageCode: primaryLang,
          alternativeLanguageCodes: primaryLang === 'en-IN' ? ['hi-IN'] : ['en-IN'],
          enableAutomaticPunctuation: true,
          model: 'latest_short',
        },
        audio: { content: cleanedBase64 },
      }),
    });

    if (!res.ok) {
      return {
        status: 502,
        body: {
          code: `GOOGLE_STT_HTTP_${res.status}`,
          error: 'Speech recognition could not process the recording.',
        },
      };
    }

    const payload = (await res.json()) as {
      results?: Array<{
        alternatives?: Array<{ transcript?: string; confidence?: number }>;
      }>;
    };
    const firstAlt = payload.results?.[0]?.alternatives?.[0];
    const transcript = payload.results
      ?.map((r) => r.alternatives?.[0]?.transcript ?? '')
      .join(' ')
      .trim();

    return {
      status: 200,
      body: {
        transcript: transcript || '',
        confidence: firstAlt?.confidence ?? null,
        provider: 'google-stt',
      },
    };
  } catch {
    return {
      status: 504,
      body: {
        code: 'GOOGLE_STT_TIMEOUT',
        error: 'Speech recognition timed out. Please try again.',
      },
    };
  }
}

export async function synthesizeSpeechWithGoogle(params: {
  text: string;
  fetchImpl?: typeof fetch;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const cleanedText = cleanTextForSpeech(params.text);
  if (!cleanedText) {
    return {
      status: 400,
      body: { code: 'EMPTY_TTS_TEXT', error: 'Text is required for speech synthesis.' },
    };
  }

  const auth = await resolveGoogleVoiceAuth();
  if (!auth) {
    return {
      status: 503,
      body: {
        code: 'GOOGLE_VOICE_NOT_CONFIGURED',
        error: 'Google Cloud Text-to-Speech is not configured on this server yet.',
      },
    };
  }

  const voiceName = process.env.GOOGLE_TTS_VOICE?.trim() || DEFAULT_TTS_VOICE;
  const languageCode = voiceName.split('-').slice(0, 2).join('-') || 'hi-IN';
  const fetchFn = params.fetchImpl ?? fetch;

  try {
    const res = await fetchFn(`${GOOGLE_TTS_URL}${auth.querySuffix}`, {
      method: 'POST',
      headers: auth.headers,
      signal: AbortSignal.timeout(8_500),
      body: JSON.stringify({
        input: { text: cleanedText },
        voice: {
          languageCode,
          name: voiceName,
          ssmlGender: 'MALE',
        },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: 1.0,
        },
      }),
    });

    if (!res.ok) {
      return {
        status: 502,
        body: {
          code: `GOOGLE_TTS_HTTP_${res.status}`,
          error: 'Voice synthesis failed on the server.',
        },
      };
    }

    const payload = (await res.json()) as { audioContent?: string };
    if (!payload.audioContent) {
      return {
        status: 502,
        body: {
          code: 'GOOGLE_TTS_EMPTY',
          error: 'Voice synthesis returned empty audio.',
        },
      };
    }

    return {
      status: 200,
      body: {
        audioContent: payload.audioContent,
        mimeType: 'audio/mp3',
        voiceName,
        provider: 'google-tts',
      },
    };
  } catch {
    return {
      status: 504,
      body: {
        code: 'GOOGLE_TTS_TIMEOUT',
        error: 'Voice synthesis timed out.',
      },
    };
  }
}
