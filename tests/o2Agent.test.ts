import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  cleanTextForSpeech,
  inferSttEncoding,
  synthesizeSpeechWithGoogle,
  transcribeSpeechWithGoogle,
} from '../api/_lib/googleCloudVoice.ts';
import {
  buildO2AgentUserPrompt,
  deriveMascotEmotion,
  executeO2AgentChat,
  resolveGeminiConfig,
  type O2AgentStationContext,
} from '../api/_lib/o2AgentLogic.ts';

function sampleStationContext(aqi: number | null = 168): O2AgentStationContext {
  return {
    stationId: 'maharashtra-pune-katraj-dairy-pune-mpcb',
    stationName: 'Katraj Dairy, Pune - MPCB',
    city: 'Pune',
    state: 'Maharashtra',
    aqi,
    aqiCategory: aqi === null ? 'Unavailable' : aqi > 200 ? 'Poor' : aqi <= 100 ? 'Satisfactory' : 'Moderate',
    tempC: 27,
    weatherCondition: 'Partly cloudy',
    humidity: 62,
    windKph: 11,
    sourceTimestamp: '2026-12-13T09:00:00.000Z',
    fetchedAt: '2026-12-13T09:05:00.000Z',
    isDelayed: false,
    trendPoints: [
      { aqi: 150, bucketAt: '2026-12-13T07:00:00.000Z' },
      { aqi: 168, bucketAt: '2026-12-13T09:00:00.000Z' },
    ],
    pollutants: {
      pm25: 68,
      pm10: 132,
      no2: 28,
      so2: 12,
      co: 0.9,
      o3: 32,
      nh3: 18,
    },
  };
}

describe('O2 Agent Gemini provider, fallback & Google Voice logic', () => {
  it('prefers Vertex AI config when GOOGLE_CLOUD_PROJECT is set and falls back to API key or none', () => {
    const vertexCfg = resolveGeminiConfig({
      GOOGLE_CLOUD_PROJECT: 'o2city-gcp',
      GOOGLE_CLOUD_LOCATION: 'asia-south1',
      GEMINI_MODEL: 'gemini-2.5-flash',
    });
    assert.equal(vertexCfg.mode, 'vertex');
    assert.equal(vertexCfg.project, 'o2city-gcp');
    assert.equal(vertexCfg.location, 'asia-south1');

    const apiKeyCfg = resolveGeminiConfig({ GEMINI_API_KEY: 'test-key' });
    assert.equal(apiKeyCfg.mode, 'api-key');

    const noneCfg = resolveGeminiConfig({});
    assert.equal(noneCfg.mode, 'none');
  });

  it('uses Gemini as primary provider and passes real-time AQI, PM2.5, PM10, weather, and trend', async () => {
    let capturedPrompt = '';
    const res = await executeO2AgentChat(
      {
        question: 'Hey O2, aaj hawa kaisi hai?',
        stationContext: sampleStationContext(168),
        userAudience: 'children',
      },
      {
        geminiConfig: { mode: 'vertex', model: 'gemini-2.5-flash', project: 'p1', location: 'us-central1' },
        callGemini: async (opts) => {
          capturedPrompt = opts.prompt;
          return 'Pune mein abhi AQI 168 (Moderate) hai, PM2.5 68 aur temp 27°C hai.';
        },
        callGroqFallback: async () => {
          throw new Error('Should not call Groq when Gemini succeeds');
        },
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.provider, 'gemini-vertex');
    assert.equal(res.body.emotion, 'idle');
    assert.match(capturedPrompt, /"aqi":168/);
    assert.match(capturedPrompt, /"pm25":68/);
    assert.match(capturedPrompt, /"pm10":132/);
    assert.match(capturedPrompt, /"audienceFocus":"children"/);
  });

  it('falls back to Groq when Gemini fails or times out', async () => {
    const res = await executeO2AgentChat(
      {
        question: 'Kya main abhi running kar sakta hoon?',
        stationContext: sampleStationContext(245),
      },
      {
        geminiConfig: { mode: 'vertex', model: 'gemini-2.5-flash', project: 'p1', location: 'us-central1' },
        callGemini: async () => {
          throw new Error('GEMINI_TIMEOUT');
        },
        callGroqFallback: async () => ({
          status: 200,
          body: { answer: 'Abhi AQI 245 (Poor) hai, heavy outdoor running avoid karein.', source: 'groq' },
        }),
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.provider, 'groq');
    assert.equal(res.body.emotion, 'warning');
  });

  it('rejects empty questions with 400 and derives mascot emotions accurately', async () => {
    assert.equal(deriveMascotEmotion(45), 'happy');
    assert.equal(deriveMascotEmotion(145), 'idle');
    assert.equal(deriveMascotEmotion(260), 'warning');
    assert.equal(deriveMascotEmotion(null), 'idle');

    const empty = await executeO2AgentChat(
      { question: '   ', stationContext: sampleStationContext() },
      { callGemini: async () => 'ok' }
    );
    assert.equal(empty.status, 400);
    assert.equal(empty.body.code, 'EMPTY_QUESTION');

    const prompt = buildO2AgentUserPrompt({
      question: 'Test',
      stationContext: sampleStationContext(80),
    });
    assert.match(prompt, /Katraj Dairy/);
  });

  it('validates Google Voice STT/TTS helpers and returns 503 when unconfigured', async () => {
    assert.equal(inferSttEncoding('audio/webm;codecs=opus').encoding, 'WEBM_OPUS');
    assert.equal(inferSttEncoding('audio/ogg').encoding, 'OGG_OPUS');
    assert.equal(cleanTextForSpeech('**Hello** #O2 `test`'), 'Hello O2 test');

    const badAudio = await transcribeSpeechWithGoogle({ audioBase64: '   ' });
    assert.equal(badAudio.status, 400);

    const emptyTts = await synthesizeSpeechWithGoogle({ text: '   ' });
    assert.equal(emptyTts.status, 400);

    const prevKey = process.env.GOOGLE_CLOUD_API_KEY;
    const prevJson = process.env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON;
    delete process.env.GOOGLE_CLOUD_API_KEY;
    delete process.env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON;
    try {
      const unconfiguredStt = await transcribeSpeechWithGoogle({ audioBase64: 'AAAA' });
      assert.equal(unconfiguredStt.status, 503);
      assert.equal(unconfiguredStt.body.code, 'GOOGLE_VOICE_NOT_CONFIGURED');

      const unconfiguredTts = await synthesizeSpeechWithGoogle({ text: 'Namaste' });
      assert.equal(unconfiguredTts.status, 503);
      assert.equal(unconfiguredTts.body.code, 'GOOGLE_VOICE_NOT_CONFIGURED');
    } finally {
      if (prevKey !== undefined) process.env.GOOGLE_CLOUD_API_KEY = prevKey;
      if (prevJson !== undefined) process.env.GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON = prevJson;
    }
  });
});
