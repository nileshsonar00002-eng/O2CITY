import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_GEMINI_MODELS,
  executeAnalyticsAI,
  executeFamilyChat,
  executeFamilyPlan,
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

function mockGeminiSuccess(text: string) {
  let capturedBody: Record<string, unknown> | null = null;
  let capturedUrl = '';
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text }] } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  return {
    fetchImpl,
    getCapturedBody: () => capturedBody,
    getCapturedUrl: () => capturedUrl,
  };
}

describe('O2 Gemini AI integration logic', () => {
  it('Scenario A: Ask O2 "Can my child play outside today?" passes real AQI & child profile', async () => {
    const mock = mockGeminiSuccess(
      'With Shivajinagar at 165 AQI (Moderate), keep outdoor play brief and prefer indoor games for your child today.'
    );
    const res = await executeFamilyChat({
      question: 'Can my child play outside today?',
      stationContext: makeStation({ aqi: 165 }),
      familyProfile: makeProfile({ ageGroup: 'Children', familyMembers: { children: 1, adults: 2, seniors: 0 } }),
      apiKey: 'test-key-never-logged',
      fetchImpl: mock.fetchImpl,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.source, 'gemini');
    assert.match(String(res.body.answer), /165 AQI/);
    const body = mock.getCapturedBody();
    const contents = body?.contents as Array<{ parts: Array<{ text: string }> }>;
    assert.match(contents[0]!.parts[0]!.text, /"aqi":165/);
    assert.match(contents[0]!.parts[0]!.text, /"children":1/);
  });

  it('Scenario B: Ask O2 "How can I improve indoor air quality?" includes conversation history', async () => {
    const mock = mockGeminiSuccess(
      'Keep windows shut during peak traffic, damp-mop dust, and use a HEPA purifier if available.'
    );
    const res = await executeFamilyChat({
      question: 'How can I improve indoor air quality?',
      history: [
        { role: 'user', text: 'Can my child play outside today?' },
        { role: 'assistant', text: 'Keep outdoor play brief today.' },
      ],
      stationContext: makeStation({ aqi: 225 }),
      familyProfile: makeProfile(),
      apiKey: 'test-key',
      fetchImpl: mock.fetchImpl,
    });

    assert.equal(res.status, 200);
    const body = mock.getCapturedBody();
    const contents = body?.contents as Array<{ role: string; parts: Array<{ text: string }> }>;
    assert.equal(contents.length, 3);
    assert.equal(contents[0]!.role, 'user');
    assert.equal(contents[1]!.role, 'model');
    assert.equal(contents[2]!.role, 'user');
  });

  it('Scenario C: My Plan connects to Gemini and returns structured 4-period daily plan', async () => {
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
    const mock = mockGeminiSuccess(planPayload);
    const res = await executeFamilyPlan({
      stationContext: makeStation({ aqi: 165, tempC: 29 }),
      familyProfile: makeProfile(),
      apiKey: 'test-key',
      fetchImpl: mock.fetchImpl,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.source, 'gemini');
    const plan = res.body.plan as Array<{ period: string }>;
    assert.equal(plan.length, 4);
    assert.deepEqual(
      plan.map((p) => p.period),
      ['MORNING', 'AFTERNOON', 'EVENING', 'AT HOME']
    );
  });

  it('Scenario D: Changing family profile updates context sent to Gemini', async () => {
    const mock = mockGeminiSuccess('Seniors should stay indoors with windows closed.');
    await executeFamilyChat({
      question: 'Is an evening walk okay?',
      stationContext: makeStation({ aqi: 240 }),
      familyProfile: makeProfile({
        ageGroup: 'Seniors',
        routine: 'At Home',
        activities: ['Walking'],
        familyMembers: { children: 0, adults: 1, seniors: 2 },
      }),
      apiKey: 'test-key',
      fetchImpl: mock.fetchImpl,
    });

    const body = mock.getCapturedBody();
    assert.ok(body);
    const promptText = (body.contents as Array<{ parts: Array<{ text: string }> }>)[0]!.parts[0]!.text;
    assert.match(promptText, /"ageGroup":"Seniors"/);
    assert.match(promptText, /"seniors":2/);
  });

  it('Scenario E: Stale AQI data marks isDelayed=true and instructs Gemini to warn user', async () => {
    const oldTimestamp = new Date(Date.now() - 8 * 60 * 60_000).toISOString();
    const staleStation = makeStation({ sourceTimestamp: oldTimestamp, isDelayed: false });
    assert.equal(staleStation.isDelayed, true);

    const mock = mockGeminiSuccess('Note: Station data is delayed. Limit outdoor exertion.');
    const res = await executeFamilyChat({
      question: 'What is the air like?',
      stationContext: staleStation,
      familyProfile: makeProfile(),
      apiKey: 'test-key',
      fetchImpl: mock.fetchImpl,
    });

    assert.equal(res.status, 200);
    const body = mock.getCapturedBody();
    assert.ok(body);
    const systemText = (body.systemInstruction as { parts: Array<{ text: string }> }).parts[0]!.text;
    assert.match(systemText, /isDelayed is true/i);
    const promptText = (body.contents as Array<{ parts: Array<{ text: string }> }>)[0]!.parts[0]!.text;
    assert.match(promptText, /"isDelayed":true/);
  });

  it('Scenario F: Missing temperature (tempC=null) is preserved as null without inventing temperature', async () => {
    const stationNoTemp = makeStation({ tempC: null });
    assert.equal(stationNoTemp.tempC, null);

    const mock = mockGeminiSuccess('Temperature is currently unavailable; AQI is 165 (Moderate).');
    const res = await executeFamilyChat({
      question: 'Should we go out?',
      stationContext: stationNoTemp,
      familyProfile: makeProfile(),
      apiKey: 'test-key',
      fetchImpl: mock.fetchImpl,
    });

    assert.equal(res.status, 200);
    const body = mock.getCapturedBody();
    assert.ok(body);
    const promptText = (body.contents as Array<{ parts: Array<{ text: string }> }>)[0]!.parts[0]!.text;
    assert.match(promptText, /"tempC":null/);
  });

  it('Scenario G: Missing GEMINI_API_KEY and 429 rate-limit return safe errors without exposing secrets', async () => {
    const missingKeyRes = await executeFamilyChat({
      question: 'Hello O2',
      stationContext: makeStation(),
      familyProfile: makeProfile(),
      apiKey: '',
    });
    assert.equal(missingKeyRes.status, 503);
    assert.equal(missingKeyRes.body.code, 'GEMINI_ENV_MISSING');
    assert.doesNotMatch(JSON.stringify(missingKeyRes.body), /AIza/);

    const rateLimitFetch = (async () =>
      new Response('quota exceeded', { status: 429 })) as typeof fetch;
    const rateRes = await executeFamilyChat({
      question: 'Hello O2',
      stationContext: makeStation(),
      familyProfile: makeProfile(),
      apiKey: 'secret-value-should-never-leak',
      fetchImpl: rateLimitFetch,
    });
    assert.equal(rateRes.status, 429);
    assert.equal(rateRes.body.code, 'GEMINI_RATE_LIMITED');
    assert.doesNotMatch(JSON.stringify(rateRes.body), /secret-value-should-never-leak/);
  });

  it('Scenario H: Analytics AI (story & ask) continues working with Gemini and deterministic fallback', async () => {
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

    const mock = mockGeminiSuccess('National AQI averages 148 (Moderate) with PM2.5 leading.');
    const geminiRes = await executeAnalyticsAI({
      context: analyticsCtx,
      apiKey: 'test-key',
      fetchImpl: mock.fetchImpl,
    });
    assert.equal(geminiRes.status, 200);
    assert.equal(geminiRes.body.source, 'gemini');

    const fallbackRes = await executeAnalyticsAI({
      question: 'Which states are highest?',
      context: analyticsCtx,
      apiKey: '',
    });
    assert.equal(fallbackRes.status, 200);
    assert.equal(fallbackRes.body.source, 'deterministic');
    assert.match(String(fallbackRes.body.answer), /Delhi \(295/);
  });

  it('Caps chat history to 6 turns for cost/context control', () => {
    const longHistory = Array.from({ length: 12 }, (_, idx) => ({
      role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      text: `Message ${idx}`,
    }));
    const sanitized = sanitizeChatHistory(longHistory);
    assert.equal(sanitized.length, 6);
    assert.equal(sanitized[0]!.text, 'Message 6');
  });

  it('Uses gemini-3.5-flash-lite primary and gemini-3.8-flash fallback on 404, skips thought parts, uses x-goog-api-key header, and omits temperature', async () => {
    assert.deepEqual([...DEFAULT_GEMINI_MODELS], [
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
    ]);

    const calledUrls: string[] = [];
    let capturedHeaders: Record<string, string> = {};
    let capturedGenConfig: Record<string, unknown> = {};

    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calledUrls.push(url);
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      const parsed = JSON.parse(String(init?.body ?? '{}')) as {
        generationConfig?: Record<string, unknown>;
      };
      capturedGenConfig = parsed.generationConfig ?? {};

      if (calledUrls.length === 1) {
        return new Response('model not found', { status: 404 });
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: 'internal reasoning...', thought: true },
                  { text: 'Outdoor play should be kept short at 165 AQI.' },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const res = await executeFamilyChat({
      question: 'Can my child play outside?',
      stationContext: makeStation({ aqi: 165 }),
      familyProfile: makeProfile(),
      apiKey: 'header-secret-key',
      fetchImpl,
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.answer, 'Outdoor play should be kept short at 165 AQI.');
    assert.deepEqual(calledUrls, [
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
    ]);
    assert.equal(capturedHeaders['x-goog-api-key'], 'header-secret-key');
    assert.equal('temperature' in capturedGenConfig, false);
  });

  it('Stops cleanly and returns 502 GEMINI_HTTP_404 when both primary and fallback models return 404', async () => {
    const calledUrls: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      calledUrls.push(String(input));
      return new Response('model not found', { status: 404 });
    }) as typeof fetch;

    const res = await executeFamilyChat({
      question: 'Can my child play outside?',
      stationContext: makeStation({ aqi: 165 }),
      familyProfile: makeProfile(),
      apiKey: 'test-key',
      fetchImpl,
    });

    assert.equal(res.status, 502);
    assert.equal(res.body.code, 'GEMINI_HTTP_404');
    assert.deepEqual(calledUrls, [
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
    ]);
  });
});
