import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  computeCategoryFromAqi,
  computeIsDelayed,
  executeAnalyticsAI,
  executeFamilyChat,
  executeFamilyPlan,
  sanitizeStationContext,
  type AirwatchRequestBody,
  type FamilyStationContext,
} from './_lib/o2AiLogic.js';
import { getSupabaseAdminClient } from './_lib/supabaseAdmin.js';
import { fetchCompactWeather } from './_lib/weather.js';

interface StationDbRow {
  station_id: string;
  station_name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
}

interface AqiLatestDbRow {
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

async function resolveAuthoritativeStationContext(
  stationId: string | undefined,
  fallbackContext?: Partial<FamilyStationContext> | null
): Promise<FamilyStationContext> {
  const sanitizedFallback = sanitizeStationContext(fallbackContext);
  const trimmedId = typeof stationId === 'string' ? stationId.trim().slice(0, 120) : '';
  if (!trimmedId) {
    return sanitizedFallback;
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return sanitizedFallback;
  }

  try {
    const [stationRes, latestRes] = await Promise.all([
      supabase
        .from('stations')
        .select('station_id, station_name, city, state, latitude, longitude')
        .eq('station_id', trimmedId)
        .maybeSingle(),
      supabase
        .from('aqi_latest')
        .select(
          'aqi, pm25, pm10, no2, so2, co, o3, nh3, source_timestamp, fetched_at, data_status'
        )
        .eq('station_id', trimmedId)
        .maybeSingle(),
    ]);

    const stationRow = stationRes.data as StationDbRow | null;
    const latestRow = latestRes.data as AqiLatestDbRow | null;
    if (!stationRow) {
      return sanitizedFallback;
    }

    let tempC: number | null = sanitizedFallback.tempC;
    if (
      tempC === null &&
      typeof stationRow.latitude === 'number' &&
      typeof stationRow.longitude === 'number' &&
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
      } catch {
        // Keep null temperature if WeatherAPI is slow/unavailable; never invent temperature.
      }
    }

    const aqi = typeof latestRow?.aqi === 'number' && Number.isFinite(latestRow.aqi)
      ? latestRow.aqi
      : null;
    const sourceTimestamp = latestRow?.source_timestamp ?? null;
    const fetchedAt = latestRow?.fetched_at ?? null;

    return {
      stationId: stationRow.station_id,
      stationName: stationRow.station_name,
      city: stationRow.city,
      state: stationRow.state,
      aqi,
      aqiCategory: computeCategoryFromAqi(aqi),
      tempC,
      sourceTimestamp,
      fetchedAt,
      isDelayed:
        latestRow?.data_status === 'delayed' ||
        computeIsDelayed(sourceTimestamp, fetchedAt),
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const configured = Boolean(process.env.GROQ_API_KEY?.trim());
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ configured, provider: 'groq' });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = (req.body ?? {}) as AirwatchRequestBody;

  if (body.mode === 'family_chat') {
    const stationContext = await resolveAuthoritativeStationContext(
      body.stationId,
      body.stationContext
    );
    const result = await executeFamilyChat({
      question: typeof body.question === 'string' ? body.question : '',
      history: body.history,
      stationContext,
      familyProfile: body.familyProfile,
    });
    res.status(result.status).json(result.body);
    return;
  }

  if (body.mode === 'family_plan') {
    const stationContext = await resolveAuthoritativeStationContext(
      body.stationId,
      body.stationContext
    );
    const result = await executeFamilyPlan({
      stationContext,
      familyProfile: body.familyProfile,
    });
    res.status(result.status).json(result.body);
    return;
  }

  const result = await executeAnalyticsAI({
    question: body.question,
    context: body.context,
  });
  res.status(result.status).json(result.body);
}
