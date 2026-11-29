import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_GROQ_MODEL,
  GROQ_CHAT_COMPLETIONS_URL,
  GROQ_MODELS_URL,
  executeAnalyticsAI,
  executeFamilyChat,
  executeFamilyPlan,
  resolveGroqModel,
  sanitizeChatHistory,
  sanitizeStationContext,
  type AnalyticsAIContext,
  type FamilyProfileContext,
  type FamilyStationContext,
} from '../api/_lib/o2AiLogic.ts';

function makeStation(overrides: Partial<FamilyStationContext> = {}): FamilyStationContext {
  return sanitizeStationContext({
    stationId: 'ST-PUNE-01',
    stationName: 'Shivajinagar',
    city: 'Pune',
    state: 'Maharashtra',
    aqi: 165,
    tempC: 29,
    sourceTimestamp: new Date().toISOString(),
    isDelayed: false,
    pollutants: {
      pm25: 78,
      pm10: 142,
      no2: 34,
      so2: 12,
      co: 0.9,
      o3: 41,
    },
    ...overrides,
  });
}

function makeProfile(overrides: Partial<FamilyProfileContext> = {}): FamilyProfileContext {
  return {
    ageGroup: 'Children',
    exactAge: '8',
    gender: 'Prefer not to say',
    routine: 'School',
    activities: ['Kids Play', 'Walking'],
    familyMembers: {
      children: 1,
      adults: 2,
      seniors: 0,
    },
    ...overrides,
  };
}

function mockGroqSuccess(content: string) {
  let capturedUrl = '';
  let capturedHeaders: Record<string, string> = {};
  let capturedBody: Record<string, unknown> | null = null;

  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
    capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        choices: [{ message: { content } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  return {
    fetchImpl,
    getCapturedUrl: () => capturedUrl,
    getCapturedHeaders: () => capturedHeaders,
    getCapturedBody: () => capturedBody,
  };
}

describe('O2 Groq AI integration logic', () => {
  it('A/C/D: Successful Groq family_chat with correct endpoint, Authorization header, and full O2 context', async () => {
    const mock = mockGroqSuccess(
      'With Shivajinagar at 165 AQI (Moderate), keep outdoor play brief and prefer indoor games for your child today.'
    );

    const res = await executeFamilyChat({
      question: 'Can my child play outside today?',
      history: [
        { role: 'user', text: 'What is the air like?' },
        { role: 'assistant', text: 'Shivajinagar is at 165 AQI.' },
      ],
      stationContext: makeStation({ aqi: 165 }),
      familyProfile: makeProfile(),
      apiKey: 'mock-groq-secret-token',
      fetchImpl: mock.fetchImpl,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.source, 'groq');
    assert.match(String(res.body.answer), /165 AQI/);

    assert.equal(mock.getCapturedUrl(), GROQ_CHAT_COMPLETIONS_URL);
    assert.equal(
      mock.getCapturedHeaders().Authorization,
      'Bearer mock-groq-secret-token'
    );
    assert.equal(mock.getCapturedHeaders()['Content-Type'], 'application/json');

    const body = mock.getCapturedBody();
    assert.ok(body);
    assert.equal(body.model, DEFAULT_GROQ_MODEL);
    const messages = body.messages as Array<{ role: string; content: string }>;
    assert.equal(messages.length, 4);
    assert.equal(messages[0]!.role, 'system');
    assert.equal(messages[1]!.role, 'user');
    assert.equal(messages[2]!.role, 'assistant');
    assert.equal(messages[3]!.role, 'user');
    assert.match(messages[3]!.content, /"aqi":165/);
    assert.match(messages[3]!.content, /"children":1/);
    assert.doesNotMatch(JSON.stringify(res.body), /mock-groq-secret-token/);
  });

  it('B: Successful Groq family_plan returns structured Morning/Afternoon/Evening/At Home JSON', async () => {
    const planPayload = JSON.stringify({
      plan: [
        {
          period: 'MORNING',
          recommendation: 'Short indoor warm-up before school commute.',
          whatToDo: 'Use a clean mask near busy roads',
          whatToAvoid: 'Avoid brisk outdoor jogging',
          why: 'Measured Shivajinagar AQI is 165 (Moderate); general caution for school commute.',
        },
        {
          period: 'AFTERNOON',
          recommendation: 'Keep children indoors for afternoon play.',
          whatToDo: 'Plan indoor games and hydrate well',
          whatToAvoid: 'Avoid prolonged playground exposure',
          why: 'Measured 165 AQI and 29°C; no hourly forecast is assumed.',
        },
        {
          period: 'EVENING',
          recommendation: 'Opt for calm indoor family time.',
          whatToDo: 'Check latest station reading before stepping out',
          whatToAvoid: 'Avoid peak-traffic roadside walks',
          why: 'Current measured AQI is 165; evening air may vary without hourly forecast.',
        },
        {
          period: 'AT HOME',
          recommendation: 'Maintain cleaner indoor air overnight.',
          whatToDo: 'Damp-wipe surfaces and keep doors sealed',
          whatToAvoid: 'Avoid indoor incense or smoke',
          why: 'Measured PM2.5 is 78 µg/m³; reducing indoor particles helps sensitive groups.',
        },
      ],
    });
    const mock = mockGroqSuccess(planPayload);

    const res = await executeFamilyPlan({
      stationContext: makeStation({ aqi: 165, tempC: 29 }),
      familyProfile: makeProfile(),
      apiKey: 'mock-groq-key',
      fetchImpl: mock.fetchImpl,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.source, 'groq');
    const body = mock.getCapturedBody();
    assert.ok(body);
    assert.deepEqual(body.response_format, { type: 'json_object' });
    const plan = res.body.plan as Array<{ period: string }>;
    assert.equal(plan.length, 4);
    assert.deepEqual(
      plan.map((p) => p.period),
      ['MORNING', 'AFTERNOON', 'EVENING', 'AT HOME']
    );
  });

  it('E: Missing GROQ_API_KEY returns 503 GROQ_ENV_MISSING', async () => {
    const res = await executeFamilyChat({
      question: 'Hello O2',
      stationContext: makeStation(),
      familyProfile: makeProfile(),
      apiKey: '',
    });
    assert.equal(res.status, 503);
    assert.equal(res.body.code, 'GROQ_ENV_MISSING');
  });

  it('F/G/H/I/L: Handles 401, 403, 429, 500/503, and 400/404 invalid model cleanly without leaking secrets', async () => {
    const secret = 'gsk_mock_never_leak_this_key_12345';

    const makeStatusFetch = (status: number) =>
      (async () => new Response(JSON.stringify({ error: { message: 'upstream error' } }), { status })) as typeof fetch;

    const r401 = await executeFamilyChat({
      question: 'Hi',
      stationContext: makeStation(),
      apiKey: secret,
      fetchImpl: makeStatusFetch(401),
    });
    assert.equal(r401.status, 502);
    assert.equal(r401.body.code, 'GROQ_UNAUTHORIZED');
    assert.doesNotMatch(JSON.stringify(r401.body), new RegExp(secret));

    const r403 = await executeFamilyChat({
      question: 'Hi',
      stationContext: makeStation(),
      apiKey: secret,
      fetchImpl: makeStatusFetch(403),
    });
    assert.equal(r403.status, 502);
    assert.equal(r403.body.code, 'GROQ_FORBIDDEN');

    const r429 = await executeFamilyChat({
      question: 'Hi',
      stationContext: makeStation(),
      apiKey: secret,
      fetchImpl: makeStatusFetch(429),
    });
    assert.equal(r429.status, 429);
    assert.equal(r429.body.code, 'GROQ_RATE_LIMITED');
    assert.doesNotMatch(JSON.stringify(r429.body), new RegExp(secret));

    const r500 = await executeFamilyChat({
      question: 'Hi',
      stationContext: makeStation(),
      apiKey: secret,
      fetchImpl: makeStatusFetch(500),
    });
    assert.equal(r500.status, 502);
    assert.equal(r500.body.code, 'GROQ_UPSTREAM_ERROR');

    const r503 = await executeFamilyChat({
      question: 'Hi',
      stationContext: makeStation(),
      apiKey: secret,
      fetchImpl: makeStatusFetch(503),
    });
    assert.equal(r503.status, 502);
    assert.equal(r503.body.code, 'GROQ_UPSTREAM_ERROR');

    const r400InvalidModel = await executeFamilyChat({
      question: 'Hi',
      stationContext: makeStation(),
      apiKey: secret,
      model: 'invalid-model-id',
      fetchImpl: makeStatusFetch(400),
    });
    assert.equal(r400InvalidModel.status, 400);
    assert.equal(r400InvalidModel.body.code, 'GROQ_BAD_REQUEST');

    const r404InvalidModel = await executeFamilyChat({
      question: 'Hi',
      stationContext: makeStation(),
      apiKey: secret,
      model: 'nonexistent-model',
      fetchImpl: makeStatusFetch(404),
    });
    assert.equal(r404InvalidModel.status, 502);
    assert.equal(r404InvalidModel.body.code, 'GROQ_NOT_FOUND');
    assert.doesNotMatch(JSON.stringify(r404InvalidModel.body), new RegExp(secret));
  });

  it('J: Caps chat history to 6 turns for cost/context control', () => {
    const longHistory = Array.from({ length: 12 }, (_, idx) => ({
      role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      text: `Message ${idx}`,
    }));
    const sanitized = sanitizeChatHistory(longHistory);
    assert.equal(sanitized.length, 6);
    assert.equal(sanitized[0]!.text, 'Message 6');
  });

  it('K: Preserves Analytics AI story/ask with Groq and deterministic fallback', async () => {
    const analyticsCtx: AnalyticsAIContext = {
      nationalAvgAqi: 148,
      nationalCategory: 'Moderate',
      activeStations: 310,
      monitoredCities: 145,
      veryPoorPlusCount: 38,
      veryPoorPlusPct: 12,
      changePct12h: -4,
      dominantPollutant: 'PM2.5',
      worstStates: [{ state: 'Delhi', averageAqi: 295, changePct: 3 }],
      cleanestStates: [{ state: 'Kerala', averageAqi: 42, changePct: -2 }],
      forecastDirection: 'stable',
    };

    const mock = mockGroqSuccess('National AQI averages 148 (Moderate) with PM2.5 leading.');
    const groqRes = await executeAnalyticsAI({
      context: analyticsCtx,
      apiKey: 'mock-groq-key',
      fetchImpl: mock.fetchImpl,
    });
    assert.equal(groqRes.status, 200);
    assert.equal(groqRes.body.source, 'groq');

    const fallbackRes = await executeAnalyticsAI({
      question: 'Which states are highest?',
      context: analyticsCtx,
      apiKey: '',
    });
    assert.equal(fallbackRes.status, 200);
    assert.equal(fallbackRes.body.source, 'deterministic');
    assert.match(String(fallbackRes.body.answer), /Delhi \(295/);
  });

  it('Resolves GROQ_MODEL override or verified default model', () => {
    assert.equal(resolveGroqModel(undefined), process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL);
    assert.equal(resolveGroqModel('llama-3.1-8b-instant'), 'llama-3.1-8b-instant');
  });

  it('Discovers active chat model via GET /openai/v1/models when configured model returns 404', async () => {
    const calls: Array<{ url: string; model?: string }> = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === GROQ_MODELS_URL) {
        calls.push({ url });
        return new Response(
          JSON.stringify({
            data: [
              { id: 'whisper-large-v3', active: true },
              { id: 'llama-3.1-8b-instant', active: true },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      calls.push({ url, model: body.model });
      if (body.model === 'bad-configured-model') {
        return new Response('model not found', { status: 404 });
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Discovered model works!' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const res = await executeFamilyChat({
      question: 'How is the air?',
      stationContext: makeStation({ aqi: 120 }),
      apiKey: 'mock-key',
      model: 'bad-configured-model',
      fetchImpl,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.answer, 'Discovered model works!');
    assert.deepEqual(calls, [
      { url: GROQ_CHAT_COMPLETIONS_URL, model: 'bad-configured-model' },
      { url: GROQ_MODELS_URL },
      { url: GROQ_CHAT_COMPLETIONS_URL, model: 'llama-3.1-8b-instant' },
    ]);
  });
});
