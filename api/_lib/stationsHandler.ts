import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  fetchCPCBData,
  validateCPCBSnapshot,
  type AQICategory,
  type NormalizedAQI,
  type NormalizedStation,
} from './cpcb.js';
import { persistIngestedData } from './ingestService.js';
import { NO_STORE_CACHE_CONTROL, resolveLatestStationsState } from './stationsState.js';
import { getSupabaseAdminClient } from './supabaseAdmin.js';

interface StationRow {
  station_id: string;
  station_name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  active: boolean;
  source: string;
}

interface AqiLatestRow {
  station_id: string;
  aqi: number | null;
  aqi_category: string;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  o3: number | null;
  nh3: number | null;
  source_timestamp: string | null;
  fetched_at: string;
  data_status: 'live' | 'delayed' | 'unavailable';
}

function logSafeStationsError(
  stage: string,
  code: string,
  message: string,
  durationMs: number
): void {
  console.error(
    JSON.stringify({
      event: 'stations_latest_failed',
      stage,
      code,
      message,
      durationMs,
      timestamp: new Date().toISOString(),
    })
  );
}

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && (err as { code: unknown }).code) {
    return String((err as { code: unknown }).code);
  }
  if (err instanceof Error) {
    return err.name;
  }
  return 'UNKNOWN';
}

function mapStationRow(row: StationRow): NormalizedStation {
  return {
    stationId: row.station_id,
    stationName: row.station_name,
    city: row.city,
    state: row.state,
    latitude: row.latitude,
    longitude: row.longitude,
    active: row.active,
    source: row.source,
  };
}

function mapLatestRow(row: AqiLatestRow): NormalizedAQI {
  return {
    stationId: row.station_id,
    aqi: row.aqi,
    aqiCategory: row.aqi_category as AQICategory,
    pollutants: {
      pm25: row.pm25,
      pm10: row.pm10,
      no2: row.no2,
      so2: row.so2,
      co: row.co,
      o3: row.o3,
      nh3: row.nh3,
    },
    sourceTimestamp: row.source_timestamp,
    fetchedAt: row.fetched_at,
    dataStatus: row.data_status,
  };
}

export async function handleLatestStations(req: VercelRequest, res: VercelResponse) {
  const startedAt = Date.now();

  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    logSafeStationsError(
      'SUPABASE_INIT',
      'SUPABASE_NOT_CONFIGURED',
      'Supabase server credentials missing',
      Date.now() - startedAt
    );
    res.setHeader('Cache-Control', NO_STORE_CACHE_CONTROL);
    res.status(500).json({
      stage: 'SUPABASE_INIT',
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'Unable to initialize air-quality database connection.',
    });
    return;
  }

  let stations: NormalizedStation[] = [];
  let readingsMap = new Map<string, NormalizedAQI>();
  let latestFetchedAt: string | null = null;

  try {
    const [stationsResult, latestResult] = await Promise.all([
      supabase
        .from('stations')
        .select('station_id, station_name, city, state, latitude, longitude, active, source')
        .eq('active', true)
        .limit(2000),
      supabase
        .from('aqi_latest')
        .select(
          'station_id, aqi, aqi_category, pm25, pm10, no2, so2, co, o3, nh3, source_timestamp, fetched_at, data_status'
        )
        .limit(2000),
    ]);

    if (stationsResult.error) {
      throw stationsResult.error;
    }
    if (latestResult.error) {
      throw latestResult.error;
    }

    stations = ((stationsResult.data ?? []) as StationRow[]).map(mapStationRow);
    for (const row of (latestResult.data ?? []) as AqiLatestRow[]) {
      const reading = mapLatestRow(row);
      readingsMap.set(reading.stationId, reading);
      if (!latestFetchedAt || (reading.fetchedAt && reading.fetchedAt > latestFetchedAt)) {
        latestFetchedAt = reading.fetchedAt;
      }
    }
  } catch (err) {
    const code = extractErrorCode(err);
    logSafeStationsError('SUPABASE_READ', code, 'Supabase read failed', Date.now() - startedAt);
    res.setHeader('Cache-Control', NO_STORE_CACHE_CONTROL);
    res.status(500).json({
      stage: 'SUPABASE_READ',
      code,
      error: 'Unable to read air-quality data from database.',
    });
    return;
  }

  const resolved = await resolveLatestStationsState({
    stations,
    readingsMap,
    latestFetchedAt,
    cpcbConfigured: Boolean(process.env.CPCB_API_KEY?.trim()),
    fetchFresh: fetchCPCBData,
    validateFresh: validateCPCBSnapshot,
    persistFresh: persistIngestedData,
  });

  if (resolved.errorCode) {
    logSafeStationsError(
      resolved.errorCode === 'SUPABASE_STATIONS_WRITE_FAILED' ||
        resolved.errorCode === 'SUPABASE_LATEST_WRITE_FAILED' ||
        resolved.errorCode === 'SUPABASE_HISTORY_WRITE_FAILED'
        ? 'SUPABASE_WRITE'
        : 'CPCB_FETCH',
      resolved.errorCode,
      resolved.fallbackUsed === 'supabase_cached'
        ? 'Refresh rejected or failed; serving cached complete Supabase stations'
        : 'Refresh failed with no cached stations available',
      Date.now() - startedAt
    );
  }

  res.setHeader('Cache-Control', resolved.cacheControl);

  if (resolved.status !== 200) {
    res.status(resolved.status).json({
      stage: 'CPCB_FETCH',
      code: resolved.errorCode ?? 'NO_COMPLETE_DATASET',
      error: resolved.errorMessage ?? 'Unable to fetch complete air-quality dataset.',
    });
    return;
  }

  const combined = resolved.stations.map((station) => {
    const reading = resolved.readingsMap.get(station.stationId);
    return {
      ...station,
      aqi: reading?.aqi ?? null,
      aqiCategory: reading?.aqiCategory ?? 'Unavailable',
      pollutants: reading?.pollutants ?? {
        pm25: null,
        pm10: null,
        no2: null,
        so2: null,
        co: null,
        o3: null,
        nh3: null,
      },
      sourceTimestamp: reading?.sourceTimestamp ?? null,
      fetchedAt: reading?.fetchedAt ?? null,
      dataStatus: reading?.dataStatus ?? 'unavailable',
    };
  });

  const overallStatus =
    combined.length === 0
      ? 'unavailable'
      : combined.some((s) => s.dataStatus === 'delayed')
        ? 'delayed'
        : 'live';

  res.status(200).json({
    stations: combined,
    count: combined.length,
    lastUpdated: resolved.latestFetchedAt,
    dataStatus: overallStatus,
    meta: {
      totalStations: combined.length,
      lastUpdated: resolved.latestFetchedAt,
      dataStatus: overallStatus,
      source: 'CPCB / data.gov.in via O2CITY',
    },
  });
}
